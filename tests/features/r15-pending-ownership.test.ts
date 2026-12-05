import { AppState, type AppStateStatus } from 'react-native'
import { createMorseOutputController, createMockTorchDriver, registerTorchDriver } from '@/src/features/morseOutput'
import { getPlaybackProtectionDepth, resetPlaybackProtectionForTests } from '@/src/ads/playbackProtection'

const mockAudio = { stop: jest.fn(async () => {}), playCode: jest.fn(async () => ({ok:true})), playText: jest.fn(async () => ({ok:true})), isPlaying: () => false }
jest.mock('@/src/features/playback', () => ({ createSymbolPlaybackController: () => mockAudio }))
function deferred<T>() { let resolve!: (v:T)=>void; const promise=new Promise<T>(r=>{resolve=r}); return {promise,resolve} }
async function flush() { for(let i=0;i<30;i++) await Promise.resolve() }
const timing={characterWpm:20,farnsworthMultiplier:1,frequencyHz:600}
const request={mode:'flashlight' as const,code:['dash' as const],timing}
let app: (s:AppStateStatus)=>void
beforeEach(()=>{resetPlaybackProtectionForTests();mockAudio.stop.mockReset().mockResolvedValue(undefined);jest.spyOn(AppState,'addEventListener').mockImplementation((_,h)=>{app=h;return {remove:jest.fn()}})})
afterEach(()=>{registerTorchDriver(null);jest.restoreAllMocks();resetPlaybackProtectionForTests()})

test('background during torch prepare cancels pending operation before late native completion',async()=>{
 const gate=deferred<{ok:true}>(); const driver=createMockTorchDriver({prepare:()=>gate.promise});registerTorchDriver(driver)
 const c=createMorseOutputController();let settled=false;const p=c.play(request).then(()=>{settled=true});await flush();app('background');await flush()
 expect(settled).toBe(true);expect(getPlaybackProtectionDepth()).toBe(0)
 gate.resolve({ok:true});await p;await flush();expect(driver.log.some(x=>x.on)).toBe(false);c.dispose()
})
test('late old prepare must not release a new flashlight owner',async()=>{
 const gate=deferred<{ok:true}>();let count=0;const release=jest.fn(async()=>{});const driver=createMockTorchDriver({prepare:()=>++count===1?gate.promise:Promise.resolve({ok:true}),release});registerTorchDriver(driver)
 const c=createMorseOutputController();const a=c.play(request);await flush();const b=c.play(request);await flush();expect(c.activeMode()).toBe('flashlight');const calls=release.mock.calls.length
 gate.resolve({ok:true});await flush();expect(release).toHaveBeenCalledTimes(calls);expect(c.activeMode()).toBe('flashlight');await c.stop();await Promise.all([a,b]);c.dispose()
})
test('old asynchronous stop cannot release a newer torch or clear its active mode',async()=>{
 const gate=deferred<void>();registerTorchDriver(createMockTorchDriver());const c=createMorseOutputController();const a=c.play(request);await flush()
 mockAudio.stop.mockImplementationOnce(()=>gate.promise);const stop=c.stop();const b=c.play(request);await flush();gate.resolve();await stop;await flush()
 expect(c.activeMode()).toBe('flashlight');await c.stop();await Promise.all([a,b]);c.dispose()
})
test('native pulse rejection is a failed operation and always attempts release',async()=>{
 const release=jest.fn(async()=>{});registerTorchDriver(createMockTorchDriver({setTorch:async(on)=>{if(on)throw Error('native toggle failed')},release}));const c=createMorseOutputController();const p=c.play(request);await flush();await new Promise(r=>setTimeout(r,240));const result=await p;expect(result.ok).toBe(false);expect(release).toHaveBeenCalled();expect(getPlaybackProtectionDepth()).toBe(0);c.dispose()
})
