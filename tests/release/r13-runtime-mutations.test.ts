import fs from 'fs'
import os from 'os'
import path from 'path'
import {spawnSync} from 'child_process'
const root=path.resolve(__dirname,'../..')
let fixture:string
beforeEach(()=>{
 fixture=fs.mkdtempSync(path.join(os.tmpdir(),'morse-r13-identity-'))
 for(const dir of ['scripts','src/config','src/ads','plugins'])fs.mkdirSync(path.join(fixture,dir),{recursive:true})
 for(const f of ['app.json','app.config.ts','package.json','scripts/validate-release-config.cjs','scripts/resolve-runtime-ads-identity.cjs','src/config/ads.ts','src/config/app-identity.ts','src/config/active-store.ts','src/config/store.ts','src/ads/adsMonetizationParams.ts','plugins/withYandexAdsManualInit.js','plugins/withYandexAdsMavenRepo.js','plugins/withQaApplicationId.js','plugins/withProductionSigning.js'])fs.copyFileSync(path.join(root,f),path.join(fixture,f))
})
afterEach(()=>{
 // Only delete the exact mkdtemp child we created, never the source project.
 if(path.dirname(path.resolve(fixture))!==path.resolve(os.tmpdir()) || !path.basename(fixture).startsWith('morse-r13-identity-'))throw new Error('unsafe fixture cleanup')
 fs.rmSync(fixture,{recursive:true,force:true})
})
function run(variant='production',store='rustore',extra:Record<string,string>={}){
 return spawnSync(process.execPath,[path.join(fixture,'scripts/validate-release-config.cjs'),variant==='qa'?'--qa':'--strict-production'],{encoding:'utf8',env:{...process.env,NODE_PATH:path.join(root,'node_modules'),APP_VARIANT:variant,APP_STORE:store,EXPO_PUBLIC_QA_INTERSTITIAL_COOLDOWN_MS:'',...extra}})
}
test.each(['production','qa'])('valid %s runtime passes',variant=>{const r=run(variant);expect(r.stderr).toBe('');expect(r.status).toBe(0)})
test.each([
 ['production demo banner','return PRODUCTION_AD_UNITS.banner','return YANDEX_DEMO_AD_UNITS.banner','production'],
 ['wrong AppMetrica','return APPMETRICA_PRODUCTION_API_KEY',"return 'ffffffff-ffff-ffff-ffff-ffffffffffff'",'production'],
 ['QA production banner','return YANDEX_DEMO_AD_UNITS.banner','return PRODUCTION_AD_UNITS.banner','qa'],
])('%s rejected',(_name,from,to,variant)=>{
 const p=path.join(fixture,'src/config/ads.ts');fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace(from,to));expect(run(variant).status).not.toBe(0)
})
test.each([['incomplete googleplay production','production','googleplay',{}],['wrong variant','development','rustore',{}],['QA override','production','rustore',{EXPO_PUBLIC_QA_LAUNCH_THRESHOLD:'1'}]] as const)('%s rejected',(_n,v,s,e)=>expect(run(v,s,e).status).not.toBe(0))
test('googleplay QA runtime stays on demo identity',()=>{const r=run('qa','googleplay');expect(r.status).toBe(0)})
test('wrong package rejected',()=>{const p=path.join(fixture,'app.json');const app=JSON.parse(fs.readFileSync(p,'utf8'));app.expo.android.package='bad.package';fs.writeFileSync(p,JSON.stringify(app));expect(run().status).not.toBe(0)})
