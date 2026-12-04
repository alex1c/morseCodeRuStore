/**
 * Release / QA configuration validator (Phase R1.1).
 *
 * Modes:
 *   node scripts/validate-release-config.cjs
 *     → static source + package.json sanity (dev-safe)
 *
 *   node scripts/validate-release-config.cjs --strict-production
 *     → fail-closed production gate on resolved identity + ad units
 *
 *   node scripts/validate-release-config.cjs --qa
 *     → QA identity expects demo ads + .qa applicationId
 */

const assert = require('assert')
const path = require('path')
const fs = require('fs')

const root = path.join(__dirname, '..')
const adsSource = fs.readFileSync(path.join(root, 'src/config/ads.ts'), 'utf8')
const appJson = JSON.parse(
	fs.readFileSync(path.join(root, 'app.json'), 'utf8'),
)
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const appConfigSource = fs.readFileSync(
	path.join(root, 'app.config.ts'),
	'utf8',
)

const PRODUCTION_PACKAGE = 'com.calculatorplatform.morsecodetrainer'
const PRODUCTION_BANNER = 'R-M-20020170-1'
const PRODUCTION_INTERSTITIAL = 'R-M-20020170-4'
const PRODUCTION_APPMETRICA = '11f43b9e-488c-48a7-83a1-3f210ae5e826'
const DEMO_BANNER = 'demo-banner-yandex'
const DEMO_INTERSTITIAL = 'demo-interstitial-yandex'
const QA_PACKAGE = 'com.calculatorplatform.morsecodetrainer.qa'

const args = new Set(process.argv.slice(2))
const strictProduction = args.has('--strict-production')
const qaMode = args.has('--qa')

function fail (message) {
	console.error(`validate-release-config: FAIL — ${message}`)
	process.exit(1)
}

// --- Static baseline (always) ---
assert.strictEqual(appJson.expo.android.package, PRODUCTION_PACKAGE)
assert.strictEqual(appJson.expo.version, '1.0.0')
assert.strictEqual(appJson.expo.android.versionCode, 1)

assert.ok(adsSource.includes(`banner: '${PRODUCTION_BANNER}'`))
assert.ok(adsSource.includes(`interstitial: '${PRODUCTION_INTERSTITIAL}'`))
assert.ok(adsSource.includes("rewarded: 'R-M-20020170-5'"))
assert.ok(adsSource.includes('return null'))
assert.ok(adsSource.includes(PRODUCTION_APPMETRICA))
assert.ok(pkg.dependencies['yandex-mobile-ads'] === '8.7.0')

const plugins = [
	'plugins/withYandexAdsManualInit.js',
	'plugins/withYandexAdsMavenRepo.js',
	'plugins/withQaApplicationId.js',
	'app.config.ts',
]
for (const rel of plugins) {
	assert.ok(fs.existsSync(path.join(root, rel)), `missing ${rel}`)
}

assert.ok(
	appConfigSource.includes("variantRaw === 'production'"),
	'app.config must recognize production variant',
)

/**
 * Resolve the same identity rules used at runtime without importing TS.
 * Mirrors app.config.ts + ads.ts selection for release gates.
 */
function resolveVariant (raw) {
	const trimmed = (raw ?? '').trim().toLowerCase()
	if (trimmed === 'production' || trimmed === 'qa' || trimmed === 'development') {
		return trimmed
	}
	if (!trimmed) {
		return null
	}
	return 'unknown'
}

function resolveStore (raw, requireExplicit) {
	const trimmed = (raw ?? '').trim().toLowerCase()
	if (trimmed === 'rustore' || trimmed === 'googleplay') {
		return trimmed
	}
	if (requireExplicit) {
		return null
	}
	if (!trimmed) {
		return 'rustore'
	}
	return null
}

function resolveAdUnits (variant) {
	if (variant === 'production') {
		return {
			banner: PRODUCTION_BANNER,
			interstitial: PRODUCTION_INTERSTITIAL,
			appMetrica: PRODUCTION_APPMETRICA,
			demo: false,
		}
	}
	return {
		banner: DEMO_BANNER,
		interstitial: DEMO_INTERSTITIAL,
		appMetrica: '00000000-0000-0000-0000-000000000000',
		demo: true,
	}
}

if (strictProduction) {
	const variant = resolveVariant(process.env.APP_VARIANT)
	if (variant == null) {
		fail('APP_VARIANT missing — production release must set APP_VARIANT=production')
	}
	if (variant === 'unknown') {
		fail(`APP_VARIANT unknown/typo: ${JSON.stringify(process.env.APP_VARIANT)}`)
	}
	if (variant !== 'production') {
		fail(
			`strict production gate rejected non-production variant: ${variant}`,
		)
	}
	const store = resolveStore(process.env.APP_STORE, true)
	if (!store) {
		fail('APP_STORE missing or invalid for production')
	}
	if (store !== 'rustore') {
		fail(`unexpected production store for current RuStore gate: ${store}`)
	}
	const units = resolveAdUnits(variant)
	if (units.demo) {
		fail('production resolved demo ad identity')
	}
	if (units.banner !== PRODUCTION_BANNER) {
		fail(`banner id mismatch: ${units.banner}`)
	}
	if (units.interstitial !== PRODUCTION_INTERSTITIAL) {
		fail(`interstitial id mismatch: ${units.interstitial}`)
	}
	if (units.appMetrica !== PRODUCTION_APPMETRICA) {
		fail('AppMetrica production key mismatch')
	}
	if (appJson.expo.android.package !== PRODUCTION_PACKAGE) {
		fail('android.package mismatch')
	}
	// Reject QA override leakage into production env.
	if (process.env.EXPO_PUBLIC_QA_INTERSTITIAL_COOLDOWN_MS) {
		fail('QA interstitial cooldown override present in production env')
	}
	console.log(
		'validate-release-config: STRICT PRODUCTION OK',
		JSON.stringify({
			variant,
			store,
			package: PRODUCTION_PACKAGE,
			banner: units.banner,
			interstitial: units.interstitial,
		}),
	)
	process.exit(0)
}

if (qaMode) {
	const variant = resolveVariant(process.env.APP_VARIANT || 'qa')
	if (variant !== 'qa') {
		fail(`QA gate expects APP_VARIANT=qa (got ${variant})`)
	}
	const store = resolveStore(process.env.APP_STORE || 'rustore', true)
	if (store !== 'rustore') {
		fail(`QA gate expects APP_STORE=rustore (got ${store})`)
	}
	const units = resolveAdUnits(variant)
	if (!units.demo) {
		fail('QA must resolve demo ad units')
	}
	if (units.appMetrica === PRODUCTION_APPMETRICA) {
		fail('QA must not embed production AppMetrica key')
	}
	console.log(
		'validate-release-config: QA OK',
		JSON.stringify({
			variant,
			store,
			qaPackage: QA_PACKAGE,
			banner: units.banner,
			interstitial: units.interstitial,
		}),
	)
	process.exit(0)
}

console.log('validate-release-config: OK (baseline)')
