/**
 * Resolve monetization identity the same way production runtime does,
 * reading unit strings from src/config/ads.ts (single source of truth).
 *
 * Usage: node scripts/resolve-runtime-ads-identity.cjs production|qa|development
 */

const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const adsSource = fs.readFileSync(path.join(root, 'src/config/ads.ts'), 'utf8')

function extractObjectString (objectName, key) {
	const obj = adsSource.match(
		new RegExp(`export const ${objectName}\\s*=\\s*\\{([\\s\\S]*?)\\n\\}`),
	)
	if (!obj) {
		throw new Error(`missing ${objectName}`)
	}
	const hit = obj[1].match(new RegExp(`${key}:\\s*'([^']+)'`))
	if (!hit) {
		throw new Error(`missing ${objectName}.${key}`)
	}
	return hit[1]
}

function extractAppMetricaKey () {
	const hit = adsSource.match(
		/export const APPMETRICA_PRODUCTION_API_KEY\s*=\s*\n?\s*'([^']+)'/,
	)
	if (!hit) {
		throw new Error('missing APPMETRICA_PRODUCTION_API_KEY')
	}
	return hit[1]
}

/**
 * Mirror isMonetizationProductionBuild / getter selection from ads.ts.
 * Also verify getter source still references production constants.
 */
function resolve (variant) {
	const production = variant === 'production'
	const banner = production
		? extractObjectString('PRODUCTION_AD_UNITS', 'banner')
		: extractObjectString('YANDEX_DEMO_AD_UNITS', 'banner')
	const interstitial = production
		? extractObjectString('PRODUCTION_AD_UNITS', 'interstitial')
		: extractObjectString('YANDEX_DEMO_AD_UNITS', 'interstitial')
	const appMetrica = production
		? extractAppMetricaKey()
		: '00000000-0000-0000-0000-000000000000'

	// Guard against getter mutations that ignore PRODUCTION_AD_UNITS.
	if (production) {
		if (
			!/function getBannerAdUnitId[\s\S]*PRODUCTION_AD_UNITS\.banner/.test(
				adsSource,
			)
		) {
			throw new Error('getBannerAdUnitId mutated away from PRODUCTION_AD_UNITS.banner')
		}
		if (
			!/function getAppMetricaApiKey[\s\S]*APPMETRICA_PRODUCTION_API_KEY/.test(
				adsSource,
			)
		) {
			throw new Error('getAppMetricaApiKey mutated away from production key')
		}
		// Detect unconditional demo return inside production getters.
		const bannerFn = adsSource.match(
			/export function getBannerAdUnitId[\s\S]*?(?=\nexport |$)/,
		)?.[0] ?? ''
		if (
			bannerFn.includes(`return '${extractObjectString('YANDEX_DEMO_AD_UNITS', 'banner')}'`) &&
			!bannerFn.includes('if (!production)')
		) {
			throw new Error('getBannerAdUnitId returns demo without production guard')
		}
	}

	return {
		variant,
		banner,
		interstitial,
		appMetrica,
		demo: !production,
	}
}

const variant = (process.argv[2] || process.env.APP_VARIANT || 'development')
	.trim()
	.toLowerCase()

try {
	const out = resolve(variant)
	process.stdout.write(`${JSON.stringify(out)}\n`)
} catch (error) {
	process.stderr.write(String(error && error.message ? error.message : error))
	process.exit(1)
}
