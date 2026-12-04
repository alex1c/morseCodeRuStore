/**
 * Release / QA configuration validator (Phase R1).
 * Fails on demo IDs in production maps and rewarded activation.
 */

const assert = require('assert')
const path = require('path')

// Register ts-jest style path alias roughly via require of compiled-free JS snapshots:
// We validate the source of truth constants by reading ads.ts as text + JSON.

const fs = require('fs')
const root = path.join(__dirname, '..')
const adsSource = fs.readFileSync(path.join(root, 'src/config/ads.ts'), 'utf8')
const appJson = JSON.parse(
	fs.readFileSync(path.join(root, 'app.json'), 'utf8'),
)
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))

assert.strictEqual(
	appJson.expo.android.package,
	'com.calculatorplatform.morsecodetrainer',
)
assert.strictEqual(appJson.expo.version, '1.0.0')
assert.strictEqual(appJson.expo.android.versionCode, 1)

assert.ok(adsSource.includes("banner: 'R-M-20020170-1'"))
assert.ok(adsSource.includes("interstitial: 'R-M-20020170-4'"))
assert.ok(adsSource.includes("rewarded: 'R-M-20020170-5'"))
assert.ok(adsSource.includes('return null'))
assert.ok(!adsSource.includes("getRewardedAdUnitId (): string {\n\treturn PRODUCTION"))

assert.ok(pkg.dependencies['yandex-mobile-ads'] === '8.7.0')

const plugins = [
	'plugins/withYandexAdsManualInit.js',
	'plugins/withYandexAdsMavenRepo.js',
	'plugins/withQaApplicationId.js',
	'app.config.ts',
]
for (const rel of plugins) {
	assert.ok(
		fs.existsSync(path.join(root, rel)),
		`missing ${rel}`,
	)
}

console.log('validate-release-config: OK')
