import React from 'react'
import { resetBannerPlacementRetriesForTests } from '@/src/ads/bannerRetryScheduler'
import { BannerAdSlot } from '@/src/ads/BannerAdSlot'
import { setAnalyticsReporterForTests } from '@/src/analytics'

// The repository already includes react-test-renderer through jest-expo.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const renderer = require('react-test-renderer') as {
 act: (fn: () => void | Promise<void>) => Promise<void>
 create: (node: React.ReactElement) => Tree
}
type Native = {props: {onAdLoaded:()=>void; onAdFailedToLoad:(e:unknown)=>void; onAdImpression:()=>void}}
type Tree = {root:{findAllByType:(type:string)=>Native[]}; update:(node:React.ReactElement)=>void; unmount:()=>void}
let mockFocus=true
const mockFocusContext=React.createContext<boolean | null>(null)
const mockKeyboard: Record<string,()=>void>={}
jest.mock('@react-navigation/native',()=>({
 useIsFocused:()=>{
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const r=require('react') as typeof React
  return r.useContext(mockFocusContext) ?? mockFocus
 },
 useFocusEffect:(cb:()=>void|(()=>void))=>{
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ReactModule=require('react') as typeof React
  const focused=ReactModule.useContext(mockFocusContext) ?? mockFocus
  ReactModule.useEffect(()=>focused?cb():undefined,[cb,focused])
 },
}))
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({bottom:0})}))
jest.mock('@/src/ads/AdsProvider',()=>({useAds:()=>({ready:true,sdkAvailable:true})}))
jest.mock('@/src/theme',()=>({spacing:{sm:8,md:16}}))
jest.mock('react-native',()=>Object.defineProperties({}, {
 ...Object.getOwnPropertyDescriptors(jest.requireActual('react-native')),
 ...Object.getOwnPropertyDescriptors({
 View:'View', StyleSheet:{create:(v:unknown)=>v}, Dimensions:{get:()=>({width:360})},
 AppState:{currentState:'active',addEventListener:()=>({remove(){}})},
 Keyboard:{addListener:(name:string,fn:()=>void)=>{mockKeyboard[name]=fn;return {remove(){}}}},
 }),
}))
jest.mock('@/src/ads/yandexAdsNative',()=>({loadYandexAds:()=>({BannerView:'Banner',BannerAdSize:{stickySize:async()=>({width:360,height:50})}})}))
jest.mock('@/src/config/ads',()=>({resolveBannerUnitId:()=> 'demo-banner-yandex'}))
jest.mock('@/src/config/active-store',()=>({areStoreAdsChannelEnabled:()=>true,getActiveStoreId:()=> 'rustore'}))
jest.mock('@/src/privacy/optional-sdk-sync',()=>({getOptionalSdkPermissions:()=>({adsAllowed:true})}))
let tree:Tree
const node=()=>React.createElement(BannerAdSlot,{placement:'home' as const})
const banners=()=>tree.root.findAllByType('Banner')
beforeEach(async()=>{jest.useFakeTimers();resetBannerPlacementRetriesForTests();mockFocus=true; await renderer.act(async()=>{tree=renderer.create(node())})})
afterEach(async()=>{await renderer.act(async()=>tree.unmount());jest.useRealTimers()})
test.each(['onAdFailedToLoad','onAdLoaded','onAdImpression'] as const)('old %s cannot mutate refocused banner',async callback=>{
 const old=banners()[0].props; await renderer.act(async()=>old.onAdLoaded());
 mockFocus=false; await renderer.act(async()=>tree.update(node()));mockFocus=true;await renderer.act(async()=>tree.update(node()));
 const current=banners()[0].props;await renderer.act(async()=>current.onAdLoaded());const events=jest.fn();setAnalyticsReporterForTests({reportEvent:events});
 await renderer.act(async()=>old[callback]({}));expect(banners()).toHaveLength(1);expect(events).not.toHaveBeenCalled()
})
test('keyboard native replacement rejects old callbacks and refresh keeps two impressions',async()=>{
 const old=banners()[0].props;await renderer.act(async()=>old.onAdLoaded());
 await renderer.act(async()=>mockKeyboard.keyboardDidShow());expect(banners()).toHaveLength(0)
 await renderer.act(async()=>mockKeyboard.keyboardDidHide());const current=banners()[0].props
 const events=jest.fn();setAnalyticsReporterForTests({reportEvent:events});await renderer.act(async()=>old.onAdFailedToLoad({}));expect(banners()).toHaveLength(1);expect(events).not.toHaveBeenCalled()
 await renderer.act(async()=>{current.onAdLoaded();current.onAdImpression();current.onAdImpression();current.onAdLoaded();current.onAdImpression()})
 expect(events.mock.calls.filter(c=>c[0]==='banner_impression')).toHaveLength(2)
})
test('exhaustion survives full component remount',async()=>{
 for(let i=0;i<4;i++){
  await renderer.act(async()=>banners()[0].props.onAdFailedToLoad({}))
  if(i<3)await renderer.act(async()=>{await jest.advanceTimersByTimeAsync([30000,60000,120000][i])})
 }
 expect(banners()).toHaveLength(0);await renderer.act(async()=>tree.unmount());await renderer.act(async()=>{tree=renderer.create(node())});expect(banners()).toHaveLength(0)
})

test('two mounted stack surfaces own only one native banner during focus swap',async()=>{
 const stack=(first:boolean)=>React.createElement(React.Fragment,null,
  React.createElement(mockFocusContext.Provider,{value:first},React.createElement(BannerAdSlot,{placement:'home'})),
  React.createElement(mockFocusContext.Provider,{value:!first},React.createElement(BannerAdSlot,{placement:'course'})))
 await renderer.act(async()=>tree.update(stack(true)));expect(banners()).toHaveLength(1)
 await renderer.act(async()=>tree.update(stack(false)));expect(banners()).toHaveLength(1)
 await renderer.act(async()=>tree.update(stack(true)));expect(banners()).toHaveLength(1)
})
