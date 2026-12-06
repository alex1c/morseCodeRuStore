/** Execute real TypeScript runtime getters against resolved Expo config. No selection model. */
const fs = require('fs')
const path = require('path')
const ts = require('typescript')
const { getConfig } = require('@expo/config')
const root = path.join(__dirname, '..')

function resolveRuntimeIdentity () {
 const config = getConfig(root, { skipSDKVersionRequirement: true }).exp
 const cache = new Map()
 function execute (filename) {
  filename = path.resolve(filename)
  if (cache.has(filename)) return cache.get(filename).exports
  const mod = { exports: {} }
  cache.set(filename, mod)
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
   compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
   fileName: filename,
  }).outputText
  const localRequire = id => {
   if (id === 'expo-constants') return { expoConfig: config }
   if (id.startsWith('@/')) return execute(path.join(root, id.slice(2) + '.ts'))
   if (id.startsWith('.')) return execute(path.resolve(path.dirname(filename), id + '.ts'))
   throw new Error('unexpected runtime dependency: ' + id)
  }
  new Function('require', 'module', 'exports', code)(localRequire, mod, mod.exports)
  return mod.exports
 }
 const ads = execute(path.join(root, 'src/config/ads.ts'))
 const identity = execute(path.join(root, 'src/config/app-identity.ts'))
 const store = execute(path.join(root, 'src/config/active-store.ts'))
 const storeConfig = execute(path.join(root, 'src/config/store.ts'))
 // Exercise the actual QA Gradle plugin, without prebuild or writing native files.
 const pluginModule = { exports: {} }
 const template = `android { defaultConfig { applicationId "${config.android.package}" } }`
 new Function('require', 'module', 'exports', fs.readFileSync(path.join(root, 'plugins/withQaApplicationId.js'), 'utf8'))(
  id => {
   if (id !== '@expo/config-plugins') throw new Error(id)
   return { createRunOncePlugin: fn => fn, withAppBuildGradle: (c, fn) => fn({ ...c, modResults: { contents: template } }) }
  }, pluginModule, pluginModule.exports,
 )
 const gradle = pluginModule.exports(config).modResults?.contents || template
 const applicationId = gradle.match(/applicationId\s+['"]([^'"]+)['"]/)?.[1]
 return {
  variant: identity.resolveAuthoritativeAppVariant(), store: store.getActiveStoreId(),
  package: config.android.package, applicationId, version: config.version, versionCode: config.android.versionCode,
  banner: ads.resolveBannerUnitId('home'), interstitial: ads.resolveInterstitialUnitId(),
  rewarded: ads.getRewardedAdUnitId(), appMetrica: ads.getAppMetricaApiKey(), demo: ads.isAdsTestMode(),
  googlePlayProductionIdentityConfigured: ads.googlePlayProductionIdentityConfigured(),
  missingGooglePlayProductionParameters: ads.missingGooglePlayProductionParameters(),
  googlePlayFinalProductionBuildAllowed: ads.GOOGLE_PLAY_FINAL_PRODUCTION_BUILD_ALLOWED,
  storeConfig: storeConfig.getStoreConfig(store.getActiveStoreId()),
 }
}
module.exports = { resolveRuntimeIdentity }
if (require.main === module) {
 try { process.stdout.write(JSON.stringify(resolveRuntimeIdentity()) + '\n') }
 catch (error) { console.error(error.message); process.exitCode = 1 }
}
