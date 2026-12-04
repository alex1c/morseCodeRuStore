import { presentReadyInterstitial, injectReadyInterstitialForTests, resetInterstitialStoreForTests, disposeInterstitialStore, reopenInterstitialStore, preloadInterstitialAd, setInterstitialAppActive, isInterstitialShowUnsafe } from '@/src/ads/interstitialReadyStore'
import { runAfterInterstitial, resetInterstitialNavigationLockForTests, isInterstitialNavigationLockedForTests } from '@/src/ads/runAfterInterstitial'
import { tryShowInterstitial } from '@/src/ads/interstitialController'
import { createAdsSessionState } from '@/src/ads/adsSessionPolicy'
import { setAnalyticsReporterForTests } from '@/src/analytics'
import { applyOptionalSdkPermissionsSync } from '@/src/privacy/optional-sdk-sync'
import {createAdOpportunity,cancelAdOpportunity} from '@/src/ads/adOpportunity'
import * as storage from '@/src/storage'
import type { InterstitialAdLike } from '@/src/ads/interstitialLifecycle'

const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve() }
function pendingAd () { return { show: jest.fn(() => new Promise<void>(() => {})) } as InterstitialAdLike & { show: jest.Mock } }
beforeEach(() => {
 jest.useFakeTimers(); resetInterstitialStoreForTests(); resetInterstitialNavigationLockForTests()
 applyOptionalSdkPermissionsSync({adsAllowed:true, analyticsAllowed:true, yandexUserConsent:false})
 jest.spyOn(storage, 'getSessionHistory').mockResolvedValue({sessions:[{source:'lesson'},{source:'receive'}]} as never)
})
afterEach(() => { resetInterstitialStoreForTests(); jest.restoreAllMocks(); jest.useRealTimers() })
test.each(['dismissed','failed'] as const)('pending Android show + %s releases real controller/navigation', async kind => {
 const ad=pendingAd(); injectReadyInterstitialForTests(ad); const navigate=jest.fn()
 let settled=false
 const run=runAfterInterstitial(async(trigger, options)=> (await tryShowInterstitial(createAdsSessionState(),trigger,{sdkReady:true,...options})).result,'result_next_lesson',navigate).then(()=>{settled=true})
 await flush(); if(kind==='dismissed') ad.onAdDismissed?.(); else ad.onAdFailedToShow?.(new Error('fail'))
 await flush(); expect(settled).toBe(true); expect(navigate).toHaveBeenCalledTimes(1); expect(isInterstitialNavigationLockedForTests()).toBe(false); await run
})
test('watchdog runs even when show Promise stays pending', async()=>{
 const ad=pendingAd(); injectReadyInterstitialForTests(ad); let result: unknown
 void presentReadyInterstitial({isOpportunityLive:()=>true,terminalTimeoutMs:50}).then(r=>{result=r})
 await jest.advanceTimersByTimeAsync(51); expect(result).toMatchObject({kind:'fullscreen_unknown'}); expect(isInterstitialShowUnsafe()).toBe(true)
 ad.onAdDismissed?.(); expect(isInterstitialShowUnsafe()).toBe(false)
})
test('active fullscreen survives dispose/reopen and cannot be replaced',async()=>{
 const ad=pendingAd(); injectReadyInterstitialForTests(ad); void presentReadyInterstitial({isOpportunityLive:()=>true}); await flush()
 disposeInterstitialStore(); reopenInterstitialStore(); preloadInterstitialAd({force:true})
 const second=pendingAd(); injectReadyInterstitialForTests(second)
 const result=await presentReadyInterstitial({isOpportunityLive:()=>true})
 expect(result).toMatchObject({continuation:'unsafe'}); expect(second.show).not.toHaveBeenCalled(); ad.onAdDismissed?.()
})
test('terminal wins late rejection and duplicate/stale callbacks emit nothing',async()=>{
 let reject!: (e: Error)=>void; const ad:InterstitialAdLike={show:()=>new Promise((_,r)=>{reject=r})}; injectReadyInterstitialForTests(ad)
 const events=jest.fn(); setAnalyticsReporterForTests({reportEvent:events}); let result:unknown
 void presentReadyInterstitial({isOpportunityLive:()=>true}).then(r=>{result=r}); ad.onAdImpression?.(); ad.onAdImpression?.(); ad.onAdDismissed?.(); await flush()
 expect(result).toMatchObject({kind:'completed',impressed:true}); const count=events.mock.calls.length
 reject(new Error('late')); ad.onAdDismissed?.(); ad.onAdShown?.(); ad.onAdImpression?.(); await flush(); expect(events).toHaveBeenCalledTimes(count)
})
test('synchronous show throw is safe and settles once',async()=>{
 injectReadyInterstitialForTests({show:()=>{throw new Error('sync')}})
 await expect(presentReadyInterstitial({isOpportunityLive:()=>true})).resolves.toMatchObject({kind:'not_shown',continuation:'safe'})
})

test('watchdog is installed before native invocation; terminal wins later resolve',async()=>{
 let resolve!:()=>void
 const ad:InterstitialAdLike={show:()=>{expect(jest.getTimerCount()).toBeGreaterThan(0);return new Promise(r=>{resolve=r})}}
 injectReadyInterstitialForTests(ad);const task=presentReadyInterstitial({isOpportunityLive:()=>true});ad.onAdDismissed?.();await expect(task).resolves.toMatchObject({kind:'completed',impressed:false});resolve();await flush()
})
test.each(['remount','consent','background'] as const)('%s does not release fullscreen ownership',async action=>{
 const ad=pendingAd();injectReadyInterstitialForTests(ad);const task=presentReadyInterstitial({isOpportunityLive:()=>true})
 if(action==='background'){setInterstitialAppActive(false);setInterstitialAppActive(true)}
 else {if(action==='consent')applyOptionalSdkPermissionsSync({adsAllowed:false,analyticsAllowed:false,yandexUserConsent:false});disposeInterstitialStore();reopenInterstitialStore()}
 expect((await presentReadyInterstitial({isOpportunityLive:()=>true})).continuation).toBe('unsafe');ad.onAdDismissed?.();await expect(task).resolves.toMatchObject({kind:'completed'})
})
test('late terminal after cancelled timeout recovers but never navigates; old callbacks cannot affect next show',async()=>{
 const ad=pendingAd();injectReadyInterstitialForTests(ad);const op=createAdOpportunity({trigger:'result_home',routeKey:'result'})
 const navigate=jest.fn();const run=runAfterInterstitial(()=>presentReadyInterstitial({isOpportunityLive:()=>true,terminalTimeoutMs:10}),'result_home',navigate,{opportunity:op})
 cancelAdOpportunity(op,'route_blur');await jest.advanceTimersByTimeAsync(11);await run;disposeInterstitialStore();reopenInterstitialStore();expect(isInterstitialShowUnsafe()).toBe(true)
 ad.onAdDismissed?.();expect(navigate).not.toHaveBeenCalled();const next=pendingAd();injectReadyInterstitialForTests(next);const nextTask=presentReadyInterstitial({isOpportunityLive:()=>true});const events=jest.fn();setAnalyticsReporterForTests({reportEvent:events});ad.onAdShown?.();ad.onAdImpression?.();ad.onAdDismissed?.();expect(events).not.toHaveBeenCalled();expect(isInterstitialShowUnsafe()).toBe(true);next.onAdDismissed?.();await nextTask
})

test('stale shown/impression after completed native-resolved show emit nothing',async()=>{
 const ad:InterstitialAdLike={show:async()=>{}};injectReadyInterstitialForTests(ad);const events=jest.fn();setAnalyticsReporterForTests({reportEvent:events})
 const task=presentReadyInterstitial({isOpportunityLive:()=>true});ad.onAdDismissed?.();await task;const count=events.mock.calls.length
 ad.onAdShown?.();ad.onAdImpression?.();expect(events).toHaveBeenCalledTimes(count)
})
