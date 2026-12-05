import React from 'react'
import {AppState, TextInput, type AppStateStatus} from 'react-native'
import {TranslatorScreen} from '@/src/screens/TranslatorScreen'
import {ReceiveSessionScreen} from '@/src/screens/ReceiveSessionScreen'
import {TransmitSessionScreen} from '@/src/screens/TransmitSessionScreen'
import {DEFAULT_RECEIVE_SETTINGS} from '@/src/features/receive'
import {DEFAULT_TRANSMIT_SETTINGS} from '@/src/features/transmit'
import {DEFAULT_TOOL_SETTINGS} from '@/src/types'
import {setMorseAudioServiceForTests} from '@/src/features/morseAudio'
import {resetSharedMorseOutputControllerForTests} from '@/src/features/morseOutput'
import {getPlaybackProtectionDepth,resetPlaybackProtectionForTests} from '@/src/ads/playbackProtection'
import * as storage from '@/src/storage'
// react-test-renderer is bundled by jest-expo; no dependency update required.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const renderer = require('react-test-renderer') as {
 create: (node: React.ReactElement) => Tree
 act: (callback: () => unknown) => Promise<void>
}
type TestNode = {type: unknown; props: Record<string, any>}
type Tree = {root: {findAll: (predicate:(node:TestNode)=>boolean)=>TestNode[];findByType:(type:unknown)=>TestNode};unmount:()=>void}
const act = renderer.act

jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}))
jest.mock('@/src/components/Screen',()=>({Screen:({children}: {children:React.ReactNode})=>children}))
jest.mock('@/src/components/ui',()=>({SurfaceCard:({children}:{children:React.ReactNode})=>children,AppButton:(p:object)=>jest.requireActual('react').createElement('Button',p)}))
jest.mock('@/src/analytics',()=>({trackAnalyticsEvent:jest.fn(),ANALYTICS_EVENTS:{},mapAlphabet:jest.fn(),sessionLengthBucket:jest.fn(),wpmBucket:jest.fn()}))
const mockAds={setTrainingActive:jest.fn(),setAudioActive:jest.fn()}
jest.mock('@/src/ads',()=>({useAds:()=>mockAds,BannerAdSlot:()=>null}))
jest.mock('@/src/features/bootstrap/AppBootstrap',()=>({useAppBootstrap:()=>({preferences:{selectedAlphabet:'BOTH'}})}))
jest.mock('@/src/theme',()=>({...jest.requireActual('@/src/theme'),useTheme:()=>({colors:{}})}))
jest.mock('@react-navigation/native',()=>({useFocusEffect:(callback:()=>void)=>jest.requireActual('react').useEffect(callback,[callback])}))
jest.mock('@/src/storage',()=>({...jest.requireActual('@/src/storage'),getToolSettings:jest.fn(),saveToolSettings:jest.fn(async()=>{}),appendSessionRecord:jest.fn(),recordSymbolAttempt:jest.fn(),recordTransmitAttempt:jest.fn()}))
const flush=async()=>{for(let i=0;i<30;i++)await Promise.resolve()}
let tree:Tree
beforeEach(()=>{resetPlaybackProtectionForTests();jest.mocked(storage.getToolSettings).mockResolvedValue({...DEFAULT_TOOL_SETTINGS,translatorAlphabet:'LATIN'});setMorseAudioServiceForTests({stop:async()=>{},stopTone:async()=>{},startTone:async()=>{},isPlaying:()=>false,playCode:()=>new Promise(()=>{}),playText:()=>new Promise(()=>{}),playTimeline:()=>new Promise(()=>{})})})
afterEach(async()=>{if(tree)await act(async()=>tree.unmount());resetSharedMorseOutputControllerForTests();setMorseAudioServiceForTests(null);jest.restoreAllMocks();resetPlaybackProtectionForTests()})
const button=(label:string)=>tree.root.findAll(n=>(n.type as unknown)==='Button'&&n.props.label===label)[0]
test('actual Translator integration: background settles pending native audio and next Start works',async()=>{
 let handler!:(state:AppStateStatus)=>void;jest.spyOn(AppState,'addEventListener').mockImplementation((_,h)=>{handler=h;return{remove:jest.fn()}})
 await act(async()=>{tree=renderer.create(React.createElement(TranslatorScreen));await flush()})
 await act(async()=>tree.root.findByType(TextInput).props.onChangeText('SOS'))
 await act(async()=>{void button('Воспроизвести').props.onPress();await flush()});expect(button('Стоп')).toBeTruthy()
 await act(async()=>{handler('background');await flush()});expect(button('Воспроизвести')).toBeTruthy();expect(getPlaybackProtectionDepth()).toBe(0)
 await act(async()=>{handler('active');void button('Воспроизвести').props.onPress();await flush()});expect(button('Стоп')).toBeTruthy()
 await act(async()=>{void button('Стоп').props.onPress();await flush()});expect(button('Воспроизвести')).toBeTruthy();expect(getPlaybackProtectionDepth()).toBe(0)
})
test.each(['weak','pair','receive','daily','quick'])('actual ReceiveSession %s empty beforeRemove dispatches once, no history/ad result',async source=>{
 let before!:(event:any)=>void;const action={type:'GO_BACK'};let removed=0;let depth=0;const dispatch=jest.fn((a)=>{if(++depth>8)throw Error('recursive beforeRemove');let prevented=false;before({data:{action:a},preventDefault:()=>{prevented=true}});if(!prevented)removed++});const nav={setOptions:jest.fn(),addListener:jest.fn((name,fn)=>{if(name==='beforeRemove')before=fn;return()=>{}}),dispatch,goBack:()=>dispatch({type:'GO_BACK'}),canGoBack:()=>true,navigate:jest.fn(),replace:jest.fn()}
 await act(async()=>{tree=renderer.create(React.createElement(ReceiveSessionScreen,{navigation:nav,route:{params:{settings:DEFAULT_RECEIVE_SETTINGS,symbolPool:['ru-a','ru-t'],seed:1,sessionSource:source}}} as never));await flush()})
 await act(async()=>{before({data:{action},preventDefault:jest.fn()});await flush()})
 expect(dispatch).toHaveBeenCalledTimes(1);expect(removed).toBe(1);expect(storage.appendSessionRecord).not.toHaveBeenCalled();expect(nav.replace).not.toHaveBeenCalled();expect(getPlaybackProtectionDepth()).toBe(0)
})
test('actual TransmitSession empty beforeRemove dispatches once',async()=>{
 let before!:(event:any)=>void;let count=0;const nav={setOptions:jest.fn(),addListener:jest.fn((_,fn)=>{before=fn;return()=>{}}),dispatch:jest.fn((action)=>{if(++count>2)throw Error('recursive removal');before({data:{action},preventDefault:jest.fn()})}),goBack:()=>nav.dispatch({type:'GO_BACK'}),canGoBack:()=>true,navigate:jest.fn(),replace:jest.fn()}
 await act(async()=>{tree=renderer.create(React.createElement(TransmitSessionScreen,{navigation:nav,route:{params:{settings:DEFAULT_TRANSMIT_SETTINGS,symbolPool:['ru-a'],seed:1}}} as never));await flush()})
 await act(async()=>{before({data:{action:{type:'GO_BACK'}},preventDefault:jest.fn()});await flush()});expect(count).toBe(1);expect(storage.appendSessionRecord).not.toHaveBeenCalled();expect(getPlaybackProtectionDepth()).toBe(0)
})
