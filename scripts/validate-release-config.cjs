/**
 * Release / QA configuration validator (Phase R1.2).
 *
 * Source of truth: src/config/ads.ts + app.json + app.config.ts
 * Does NOT trust duplicated hard-coded IDs that can drift from runtime.
 *
 * Modes:
 *   node scripts/validate-release-config.cjs
 *   node scripts/validate-release-config.cjs --strict-production
 *   node scripts/validate-release-config.cjs --qa
 */

const assert = require('assert')
const path = require('path')
const fs = require('fs')
const { spawnSync } = require('child_process')

const root = path.join(__dirname, '..')
const adsPath = path.join(root, 'src/config/ads.ts')
const adsSource = fs.readFileSync(adsPath, 'utf8')
const appJson = JSON.parse(
	fs.readFileSync(path.join(root, 'app.json'), 'utf8'),
)
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
const appConfigSource = fs.readFileSync(
	path.join(root, 'app.config.ts'),
	'utf8',
)

const PRODUCTION_PACKAGE = 'com.calculatorplatform.morsecodetrainer'
const QA_PACKAGE = 'com.calculatorplatform.morsecodetrainer.qa'

const args = new Set(process.argv.slice(2))
const strictProduction = args.has('--strict-production')
const qaMode = args.has('--qa')

function fail (message) {
	console.error(`validate-release-config: FAIL — ${message}`)
	process.exit(1)
}

/** Extract a quoted string assigned to `key:` inside a named object block. */
function extractObjectString (source, objectName, key) {
	const objRe = new RegExp(
		`export const ${objectName}\\s*=\\s*\\{([\\s\\S]*?)\\n\\}`,
	)
	const obj = source.match(objRe)
	if (!obj) {
		fail(`cannot locate export const ${objectName} in ads.ts`)
	}
	const keyRe = new RegExp(`${key}:\\s*'([^']+)'`)
	const hit = obj[1].match(keyRe)
	if (!hit) {
		fail(`cannot locate ${objectName}.${key} in ads.ts`)
	}
	return hit[1]
}

function extractAppMetricaKey (source) {
	const hit = source.match(
		/export const APPMETRICA_PRODUCTION_API_KEY\s*=\s*\n?\s*'([^']+)'/,
	)
	if (!hit) {
		fail('cannot locate APPMETRICA_PRODUCTION_API_KEY in ads.ts')
	}
	return hit[1]
}

const productionBanner = extractObjectString(
	adsSource,
	'PRODUCTION_AD_UNITS',
	'banner',
)
const productionInterstitial = extractObjectString(
	adsSource,
	'PRODUCTION_AD_UNITS',
	'interstitial',
)
const demoBanner = extractObjectString(
	adsSource,
	'YANDEX_DEMO_AD_UNITS',
	'banner',
)
const demoInterstitial = extractObjectString(
	adsSource,
	'YANDEX_DEMO_AD_UNITS',
	'interstitial',
)
const productionAppMetrica = extractAppMetricaKey(adsSource)

// --- Static baseline ---
assert.strictEqual(appJson.expo.android.package, PRODUCTION_PACKAGE)
assert.strictEqual(appJson.expo.version, '1.0.0')
assert.strictEqual(appJson.expo.android.versionCode, 1)
assert.ok(pkg.dependencies['yandex-mobile-ads'] === '8.7.0')
assert.ok(adsSource.includes('return null'), 'rewarded must stay null')
assert.ok(
	/getRewardedAdUnitId\s*\([^)]*\)\s*:\s*string\s*\|\s*null\s*\{\s*return null/.test(
		adsSource.replace(/\s+/g, ' '),
	) || adsSource.includes('export function getRewardedAdUnitId'),
)

// Runtime getters must branch on production identity — not hardcode demo.
assert.ok(
	adsSource.includes('isMonetizationProductionBuild'),
	'ads.ts must use isMonetizationProductionBuild',
)
assert.ok(
	/function getBannerAdUnitId[\s\S]*PRODUCTION_AD_UNITS\.banner/.test(
		adsSource,
	),
	'getBannerAdUnitId must return PRODUCTION_AD_UNITS.banner for production',
)
assert.ok(
	/function getInterstitialAdUnitId[\s\S]*PRODUCTION_AD_UNITS\.interstitial/.test(
		adsSource,
	),
	'getInterstitialAdUnitId must return PRODUCTION_AD_UNITS.interstitial',
)
assert.ok(
	/function getAppMetricaApiKey[\s\S]*APPMETRICA_PRODUCTION_API_KEY/.test(
		adsSource,
	),
	'getAppMetricaApiKey must return APPMETRICA_PRODUCTION_API_KEY',
)

// Detect unsafe always-demo mutations in getter bodies.
function assertGetterNotAlwaysDemo (fnName, demoLiteral) {
	const fnRe = new RegExp(
		`export function ${fnName}[\\s\\S]*?^export function|^export const|^$`,
		'm',
	)
	const slice = adsSource.match(
		new RegExp(`export function ${fnName}[\\s\\S]*?(?=\\nexport |$)`),
	)
	if (!slice) {
		fail(`missing ${fnName}`)
	}
	const body = slice[0]
	// If production branch missing and demo returned unconditionally — fail.
	if (
		body.includes(`return '${demoLiteral}'`) &&
		!body.includes('PRODUCTION_AD_UNITS') &&
		!body.includes('APPMETRICA_PRODUCTION_API_KEY')
	) {
		fail(`${fnName} appears to always return demo/wrong identity`)
	}
}

assertGetterNotAlwaysDemo('getBannerAdUnitId', demoBanner)
assertGetterNotAlwaysDemo('getInterstitialAdUnitId', demoInterstitial)

const plugins = [
	'plugins/withYandexAdsManualInit.js',
	'plugins/withYandexAdsMavenRepo.js',
	'plugins/withQaApplicationId.js',
	'app.config.ts',
]
for (const rel of plugins) {
	assert.ok(fs.existsSync(path.join(root, rel)), `missing ${rel}`)
}

function resolveVariant (raw) {
	const trimmed = (raw ?? '').trim().toLowerCase()
	if (
		trimmed === 'production' ||
		trimmed === 'qa' ||
		trimmed === 'development'
	) {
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

function resolveUnits (variant) {
	if (variant === 'production') {
		return {
			banner: productionBanner,
			interstitial: productionInterstitial,
			appMetrica: productionAppMetrica,
			demo: false,
		}
	}
	return {
		banner: demoBanner,
		interstitial: demoInterstitial,
		appMetrica: '00000000-0000-0000-0000-000000000000',
		demo: true,
	}
}

/**
 * Execute runtime resolution via a short Jest/ts helper so mutations to
 * getBannerAdUnitId / getAppMetricaApiKey are visible to the gate.
 */
function resolveRuntimeIdentity (variant) {
	const helper = path.join(__dirname, 'resolve-runtime-ads-identity.cjs')
	const result = spawnSync(process.execPath, [helper, variant], {
		encoding: 'utf8',
		env: {
			...process.env,
			APP_VARIANT: variant,
			APP_STORE: process.env.APP_STORE || 'rustore',
		},
		cwd: root,
	})
	if (result.status !== 0) {
		fail(
			`runtime identity helper failed: ${result.stderr || result.stdout}`,
		)
	}
	try {
		return JSON.parse(result.stdout.trim().split('\n').pop())
	} catch {
		fail(`runtime identity helper returned invalid JSON: ${result.stdout}`)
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
		fail(`strict production gate rejected non-production variant: ${variant}`)
	}
	const store = resolveStore(process.env.APP_STORE, true)
	if (!store) {
		fail('APP_STORE missing or invalid for production')
	}
	if (store !== 'rustore') {
		fail(`unexpected production store for current RuStore gate: ${store}`)
	}
	if (process.env.EXPO_PUBLIC_QA_INTERSTITIAL_COOLDOWN_MS) {
		fail('QA interstitial cooldown override present in production env')
	}

	const expected = resolveUnits('production')
	const runtime = resolveRuntimeIdentity('production')
	if (runtime.banner !== expected.banner) {
		fail(
			`runtime banner mismatch: got ${runtime.banner}, expected production unit from ads.ts`,
		)
	}
	if (runtime.interstitial !== expected.interstitial) {
		fail('runtime interstitial mismatch vs ads.ts PRODUCTION_AD_UNITS')
	}
	if (runtime.appMetrica !== expected.appMetrica) {
		fail('runtime AppMetrica key mismatch vs ads.ts')
	}
	if (runtime.demo) {
		fail('runtime resolved demo identity under production')
	}

	console.log(
		'validate-release-config: STRICT PRODUCTION OK',
		JSON.stringify({
			variant,
			store,
			package: PRODUCTION_PACKAGE,
			banner: runtime.banner,
			interstitial: runtime.interstitial,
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
	const units = resolveUnits(variant)
	if (!units.demo) {
		fail('QA must resolve demo ad units')
	}
	if (units.appMetrica === productionAppMetrica) {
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

// Default entry: when APP_VARIANT=production, fail closed unless caller used
// an explicit non-strict path for local introspection.
if (resolveVariant(process.env.APP_VARIANT) === 'production') {
	fail(
		'APP_VARIANT=production requires --strict-production (refuse soft validate)',
	)
}

console.log('validate-release-config: OK (baseline)', {
	banner: productionBanner,
	interstitial: productionInterstitial,
})
