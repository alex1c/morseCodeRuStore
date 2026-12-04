import {preloadInterstitialAd,resetInterstitialStoreForTests,disposeInterstitialStore,reopenInterstitialStore,setInterstitialAppActive,setInterstitialRuntimeReady,isInterstitialReady} from '@/src/ads/interstitialReadyStore'
import {__setYandexAdsModuleForTests,resetYandexAdsModuleCache} from '@/src/ads/yandexAdsNative'
import {applyOptionalSdkPermissionsSync} from '@/src/privacy/optional-sdk-sync'
beforeEach(()=>{jest.useFakeTimers();resetInterstitialStoreForTests();applyOptionalSdkPermissionsSync({adsAllowed:true,analyticsAllowed:false,yandexUserConsent:false})})
afterEach(()=>{resetInterstitialStoreForTests();resetYandexAdsModuleCache();jest.useRealTimers()})
test('repeated hanging load reuses loader, cancels and bounds unresolved operations',async()=>{
 const cancel=jest.fn(()=>new Promise<void>(()=>{}));const load=jest.fn(()=>new Promise<never>(()=>{}));const create=jest.fn(async()=>({loadAd:load,cancelLoading:cancel}))
 __setYandexAdsModuleForTests({InterstitialAdLoader:{create}} as never);preloadInterstitialAd()
 for(let i=0;i<8;i++)await jest.advanceTimersByTimeAsync(30001)
 expect(create).toHaveBeenCalledTimes(1);expect(cancel).toHaveBeenCalled();expect(load.mock.calls.length).toBeLessThanOrEqual(2)
 disposeInterstitialStore();reopenInterstitialStore();preloadInterstitialAd({force:true});await jest.advanceTimersByTimeAsync(0);expect(load.mock.calls.length).toBeLessThanOrEqual(2)
})
test('hanging create stays single flight across retry and reopen',async()=>{
 const create=jest.fn(()=>new Promise<never>(()=>{}));__setYandexAdsModuleForTests({InterstitialAdLoader:{create}} as never);preloadInterstitialAd()
 await jest.advanceTimersByTimeAsync(120001);disposeInterstitialStore();reopenInterstitialStore();preloadInterstitialAd({force:true});await jest.advanceTimersByTimeAsync(0);expect(create).toHaveBeenCalledTimes(1)
})

test('ordinary network rejection recovers; background starts no new native work',async()=>{
 const load=jest.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValue({show:()=>new Promise(()=>{})})
 const create=jest.fn(async()=>({loadAd:load,cancelLoading:jest.fn(async()=>{})}));__setYandexAdsModuleForTests({InterstitialAdLoader:{create}} as never)
 preloadInterstitialAd();await jest.advanceTimersByTimeAsync(0);setInterstitialAppActive(false);await jest.advanceTimersByTimeAsync(60000);expect(load).toHaveBeenCalledTimes(1)
 setInterstitialAppActive(true);await jest.advanceTimersByTimeAsync(0);expect(isInterstitialReady()).toBe(true);expect(create).toHaveBeenCalledTimes(1)
})
test('late create is reused for foreground recovery without allocating another loader',async()=>{
 let resolve!: (v:unknown)=>void;const create=jest.fn(()=>new Promise(r=>{resolve=r}));__setYandexAdsModuleForTests({InterstitialAdLoader:{create}} as never)
 preloadInterstitialAd();await jest.advanceTimersByTimeAsync(30001);resolve({loadAd:async()=>({show:async()=>{}})});await jest.advanceTimersByTimeAsync(30001);expect(isInterstitialReady()).toBe(true);expect(create).toHaveBeenCalledTimes(1)
})

test('foreground cannot request ads before SDK initialization',async()=>{
 const create=jest.fn(async()=>({loadAd:async()=>({show:async()=>{}})}));__setYandexAdsModuleForTests({InterstitialAdLoader:{create}} as never)
 setInterstitialRuntimeReady(false);setInterstitialAppActive(false);setInterstitialAppActive(true);preloadInterstitialAd({force:true});await jest.advanceTimersByTimeAsync(0);expect(create).not.toHaveBeenCalled()
 setInterstitialRuntimeReady(true);preloadInterstitialAd();await jest.advanceTimersByTimeAsync(0);expect(isInterstitialReady()).toBe(true)
})
