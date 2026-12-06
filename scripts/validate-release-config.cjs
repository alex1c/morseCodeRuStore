/** Release gate: execute actual config and runtime getters, compare to owner-approved identities. */
const assert = require('assert/strict')
const fs = require('fs')
const path = require('path')
const { resolveRuntimeIdentity } = require('./resolve-runtime-ads-identity.cjs')
const root = path.join(__dirname, '..')
const args = process.argv.slice(2)
const production = args.includes('--strict-production')
const qa = args.includes('--qa')

/** Reads --store= from argv. Returns empty string when the flag is absent. */
function readStoreArg () {
	const match = args.find((item) => item.startsWith('--store='))
	return match ? match.slice('--store='.length).trim().toLowerCase() : ''
}

/**
 * Production and QA validation require an explicit store.
 * When both --store and APP_STORE are present they must match.
 */
function resolveRequestedStore () {
	const fromArg = readStoreArg()
	const fromEnv = (process.env.APP_STORE || '').trim().toLowerCase()
	const raw = fromArg || fromEnv
	assert.ok(
		raw === 'rustore' || raw === 'googleplay',
		'APP_STORE / --store must explicitly be rustore or googleplay',
	)
	if (fromArg && fromEnv) {
		assert.equal(fromArg, fromEnv, 'APP_STORE does not match --store')
	}
	return raw
}

try {
	const variant = (process.env.APP_VARIANT || '').trim().toLowerCase()
	if (!production && !qa) {
		assert.notEqual(variant, 'production', 'production requires --strict-production')
		console.log('validate-release-config: OK (baseline)')
	} else {
		assert.ok(!(production && qa), 'choose one validation mode')
		assert.equal(variant, production ? 'production' : 'qa', 'APP_VARIANT missing/incorrect')
		const store = resolveRequestedStore()
		if (production) {
			for (const key of Object.keys(process.env)) {
				if (key.startsWith('EXPO_PUBLIC_QA_') && process.env[key]) {
					throw new Error('QA override in production: ' + key)
				}
			}
			assert.ok(
				!process.env.EXPO_PUBLIC_APP_VARIANT ||
					process.env.EXPO_PUBLIC_APP_VARIANT === 'production',
				'public variant override',
			)
		}
		const r = resolveRuntimeIdentity()
		assert.equal(r.variant, variant)
		assert.equal(r.store, store)
		assert.equal(r.package, 'com.calculatorplatform.morsecodetrainer')
		assert.equal(r.applicationId, production ? r.package : r.package + '.qa')
		assert.equal(r.version, '1.1.0')
		assert.equal(r.versionCode, 2)
		assert.equal(r.rewarded, null)
		assert.equal(r.demo, !production)
		const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
		assert.equal(pkg.dependencies['yandex-mobile-ads'], '8.7.0')

		if (store === 'rustore') {
			assert.equal(r.banner, production ? 'R-M-20020170-1' : 'demo-banner-yandex')
			assert.equal(
				r.interstitial,
				production ? 'R-M-20020170-4' : 'demo-interstitial-yandex',
			)
			assert.equal(
				r.appMetrica,
				production
					? '11f43b9e-488c-48a7-83a1-3f210ae5e826'
					: '00000000-0000-0000-0000-000000000000',
			)
		} else if (qa) {
			// Play QA stays on demo ads and the isolated QA analytics key.
			assert.equal(r.banner, 'demo-banner-yandex')
			assert.equal(r.interstitial, 'demo-interstitial-yandex')
			assert.equal(r.appMetrica, '00000000-0000-0000-0000-000000000000')
		} else {
			assert.equal(
				r.googlePlayProductionIdentityConfigured,
				true,
				'Google Play production identity is incomplete: ' +
					(r.missingGooglePlayProductionParameters || []).join(', '),
			)
			assert.equal(r.banner, 'R-M-20020170-6')
			assert.equal(r.interstitial, 'R-M-20020170-7')
			assert.equal(r.appMetrica, '038ce816-faec-4d9f-aa2f-d7c68645cf9c')
			assert.notEqual(r.banner, 'R-M-20020170-1', 'Play banner must not reuse RuStore unit')
			assert.notEqual(
				r.interstitial,
				'R-M-20020170-4',
				'Play interstitial must not reuse RuStore unit',
			)
			assert.notEqual(
				r.appMetrica,
				'11f43b9e-488c-48a7-83a1-3f210ae5e826',
				'Play AppMetrica must not silently reuse the RuStore key',
			)
			for (const forbidden of [
				'demo-banner-yandex',
				'demo-interstitial-yandex',
				'R-M-20020170-2',
				'R-M-20020170-3',
				'R-M-20020170-5',
				'00000000-0000-0000-0000-000000000000',
			]) {
				assert.notEqual(r.banner, forbidden)
				assert.notEqual(r.interstitial, forbidden)
				assert.notEqual(r.appMetrica, forbidden)
			}
			assert.equal(
				r.googlePlayFinalProductionBuildAllowed,
				false,
				'Google Play final production build gate drifted open',
			)
			throw new Error(
				'Google Play final production build is blocked until legal consent and signing are agreed.',
			)
		}

		console.log(
			'validate-release-config: ' +
				(production ? 'STRICT PRODUCTION OK' : 'QA OK') +
				' store=' +
				store,
			JSON.stringify({ ...r, appMetrica: '[verified]' }),
		)
	}
} catch (error) {
	console.error('validate-release-config: FAIL - ' + error.message)
	process.exitCode = 1
}
