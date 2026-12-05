import { createAudioGate } from '@/src/features/learning/audioGate'
import { createExpoAudioMorseAudioService } from '@/src/features/morseAudio'
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio'
const flush=async()=>{for(let i=0;i<25;i++)await Promise.resolve()}
function deferred<T>(){let resolve!:(v:T)=>void;const promise=new Promise<T>(r=>resolve=r);return{promise,resolve}}
test('real audio gate cannot start a cancelled pending preparation',async()=>{
 const d=deferred<void>();const gate=createAudioGate({stop:jest.fn().mockImplementationOnce(()=>d.promise).mockResolvedValue(undefined)});const play=jest.fn(async()=>{});const p=gate.playReplacing(play);await gate.stop();d.resolve();await p;expect(play).not.toHaveBeenCalled()
})
test('real audio engine claims ownership before asynchronous initial cleanup',async()=>{
 const audio=createExpoAudioMorseAudioService();const play=audio.playCode(['dot'],{characterWpm:20,frequencyHz:600});await audio.stop();await play;expect(createAudioPlayer).not.toHaveBeenCalled()
})
test('late native mode preparation after stop cannot start sound',async()=>{
 const d=deferred<void>();jest.mocked(setAudioModeAsync).mockImplementationOnce(()=>d.promise);const audio=createExpoAudioMorseAudioService();const play=audio.playCode(['dot'],{characterWpm:20,frequencyHz:600});await flush();await audio.stop();d.resolve();await play;expect(createAudioPlayer).not.toHaveBeenCalled()
})
