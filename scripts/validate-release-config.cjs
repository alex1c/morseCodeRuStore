/** Release gate: execute actual config and runtime getters, compare to owner-approved identities. */
const assert = require('assert/strict')
const fs = require('fs')
const path = require('path')
const { resolveRuntimeIdentity } = require('./resolve-runtime-ads-identity.cjs')
const root = path.join(__dirname, '..')
const args = new Set(process.argv.slice(2))
const production = args.has('--strict-production')
const qa = args.has('--qa')
try {
 const variant = (process.env.APP_VARIANT || '').trim().toLowerCase()
 if (!production && !qa) {
  assert.notEqual(variant, 'production', 'production requires --strict-production')
  console.log('validate-release-config: OK (baseline)')
 } else {
  assert.ok(!(production && qa), 'choose one validation mode')
  assert.equal(variant, production ? 'production' : 'qa', 'APP_VARIANT missing/incorrect')
  assert.equal(process.env.APP_STORE, 'rustore', 'APP_STORE must explicitly be rustore')
  if (production) {
   for (const key of Object.keys(process.env)) {
    if (key.startsWith('EXPO_PUBLIC_QA_') && process.env[key]) throw new Error('QA override in production: ' + key)
   }
   assert.ok(!process.env.EXPO_PUBLIC_APP_VARIANT || process.env.EXPO_PUBLIC_APP_VARIANT === 'production', 'public variant override')
  }
  const r = resolveRuntimeIdentity()
  assert.equal(r.variant, variant)
  assert.equal(r.store, 'rustore')
  assert.equal(r.package, 'com.calculatorplatform.morsecodetrainer')
  assert.equal(r.applicationId, production ? r.package : r.package + '.qa')
  assert.equal(r.version, '1.1.0')
  assert.equal(r.versionCode, 2)
  assert.equal(r.banner, production ? 'R-M-20020170-1' : 'demo-banner-yandex')
  assert.equal(r.interstitial, production ? 'R-M-20020170-4' : 'demo-interstitial-yandex')
  assert.equal(r.rewarded, null)
  assert.equal(r.appMetrica, production ? '11f43b9e-488c-48a7-83a1-3f210ae5e826' : '00000000-0000-0000-0000-000000000000')
  assert.equal(r.demo, !production)
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))
  assert.equal(pkg.dependencies['yandex-mobile-ads'], '8.7.0')
  console.log('validate-release-config: ' + (production ? 'STRICT PRODUCTION OK' : 'QA OK'), JSON.stringify({ ...r, appMetrica: '[verified]' }))
 }
} catch (error) {
 console.error('validate-release-config: FAIL - ' + error.message)
 process.exitCode = 1
}
