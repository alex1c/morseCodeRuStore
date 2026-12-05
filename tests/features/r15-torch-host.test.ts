import React from 'react'
import {TorchHost} from '@/src/features/morseOutput/TorchHost'
import {getTorchDriver,registerTorchDriver} from '@/src/features/morseOutput/torchDriver'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const renderer=require('react-test-renderer') as {create:(node:React.ReactElement)=>Tree;act:(fn:()=>unknown)=>Promise<void>}
type Tree={update:(node:React.ReactElement)=>void;unmount:()=>void;root:{findAllByType:(type:string)=>{props:Record<string,any>}[]}}
const mockPermission={granted:true,canAskAgain:true}
const mockRequest=jest.fn()
jest.mock('expo-camera',()=>({CameraView:(props:object)=>jest.requireActual('react').createElement('NativeCamera',props),useCameraPermissions:()=>[mockPermission,mockRequest]}))
let tree:Tree
const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve()}
beforeEach(async()=>{jest.useFakeTimers();mockPermission.granted=true;mockPermission.canAskAgain=true;mockRequest.mockReset();await renderer.act(async()=>{tree=renderer.create(React.createElement(TorchHost))})})
afterEach(async()=>{await renderer.act(async()=>tree.unmount());registerTorchDriver(null);jest.useRealTimers()})
test('real TorchHost requires native readiness, not just permission or a timer',async()=>{
 let result;await renderer.act(async()=>{const p=getTorchDriver()!.prepare();await flush();await jest.advanceTimersByTimeAsync(2501);result=await p});expect(result).toMatchObject({ok:false})
})
test('grant after cancellation does not activate camera; retry uses same driver and native ready',async()=>{
 mockPermission.granted=false;await renderer.act(async()=>tree.update(React.createElement(TorchHost)));let grant!:(v:object)=>void;mockRequest.mockImplementationOnce(()=>new Promise(r=>grant=r));const driver=getTorchDriver()!;const abort=new AbortController();let first:ReturnType<typeof driver.prepare>
 await renderer.act(async()=>{first=driver.prepare(abort.signal);await flush();abort.abort();mockPermission.granted=true;grant({...mockPermission});tree.update(React.createElement(TorchHost));await flush();await first});expect(tree.root.findAllByType('NativeCamera')).toHaveLength(0);expect(getTorchDriver()).toBe(driver)
 let retry:ReturnType<typeof driver.prepare>;await renderer.act(async()=>{retry=driver.prepare();await flush()});await renderer.act(async()=>{tree.root.findAllByType('NativeCamera')[0].props.onCameraReady();await flush();expect(await retry).toMatchObject({ok:true})});await renderer.act(async()=>driver.setTorch(true));expect(tree.root.findAllByType('NativeCamera')[0].props.enableTorch).toBe(true);await renderer.act(async()=>driver.release());expect(tree.root.findAllByType('NativeCamera')).toHaveLength(0)
})
test.each([false,true])('permission denied/blocked reports error without opening camera (blocked=%s)',async blocked=>{
 mockPermission.granted=false;mockPermission.canAskAgain=!blocked;mockRequest.mockResolvedValue({...mockPermission});await renderer.act(async()=>tree.update(React.createElement(TorchHost)));let result;await renderer.act(async()=>{result=await getTorchDriver()!.prepare()});expect(result).toMatchObject({ok:false,status:blocked?'blocked':'denied'});expect(tree.root.findAllByType('NativeCamera')).toHaveLength(0)
})
