import {createMorseOutputController} from '@/src/features/morseOutput/coordinator'
import {setVibrationActuatorForTests} from '@/src/features/morseOutput'
import {getPlaybackProtectionDepth, resetPlaybackProtectionForTests} from '@/src/ads/playbackProtection'
test('real coordinator acquires before its first await and releases on stop',async()=>{
 jest.useFakeTimers();resetPlaybackProtectionForTests();setVibrationActuatorForTests({cancel:jest.fn(),vibrate:jest.fn()})
 const output=createMorseOutputController();const task=output.play({mode:'vibration',code:['dot'],timing:{characterWpm:20,farnsworthMultiplier:1,frequencyHz:600}})
 expect(getPlaybackProtectionDepth()).toBe(1)
 await jest.advanceTimersByTimeAsync(0);await output.stop();await task;expect(getPlaybackProtectionDepth()).toBe(0);output.dispose();jest.useRealTimers()
})
