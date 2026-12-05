/**
 * MorseOutputController — one active mode at a time (audio / vibration / flashlight).
 * All modes share canonical domain timelines.
 *
 * Ownership rules:
 * - Each play() owns one cancellable operation from invocation until settle.
 * - Stop / background / superseding play cancel that operation before native cleanup.
 * - Stale completion must not rewrite a newer operation's UI or release its torch.
 * - Every AppState departure cancels its owner, including permission dialogs.
 *   Grant returns to idle for an explicit retry without a process restart.
 */

import { AppState, type AppStateStatus } from 'react-native'

import {
	buildTimelineForCode,
	buildTimelineForText,
	createTimingModel,
	type MorseTimeline,
} from '@/src/domain/morse'
import { createSymbolPlaybackController } from '@/src/features/playback'
import {
	timelineToBinaryPulses,
	timelineToVibrationPattern,
} from './pattern'
import { getTorchDriver } from './torchDriver'
import { getVibrationActuator } from './vibrationActuator'
import { acquirePlaybackProtection } from '@/src/ads/playbackProtection'

import {
	FLASHLIGHT_MAX_WPM,
	TOOL_PLAYBACK_MAX_CHARS,
	type MorseOutputMode,
	type MorseOutputRequest,
	type MorseOutputResult,
} from './types'

function truncateForPlayback (text: string): {
	text: string
	truncated: boolean
} {
	const compact = text.replace(/\s+/g, ' ').trim()
	if (compact.length <= TOOL_PLAYBACK_MAX_CHARS) {
		return { text: compact, truncated: false }
	}
	return {
		text: compact.slice(0, TOOL_PLAYBACK_MAX_CHARS),
		truncated: true,
	}
}

function resolveTimeline (request: MorseOutputRequest): {
	timeline: MorseTimeline
	playText: string | null
	warning?: string
} {
	const timing = createTimingModel({
		characterWpm: request.timing.characterWpm,
		farnsworthMultiplier: request.timing.farnsworthMultiplier,
	})
	if (request.code) {
		return {
			timeline: buildTimelineForCode(request.code, timing),
			playText: null,
		}
	}
	if (!request.text || !request.alphabet) {
		throw new Error('MorseOutputRequest requires text+alphabet or code')
	}
	const { text, truncated } = truncateForPlayback(request.text)
	return {
		timeline: buildTimelineForText(text, {
			alphabet: request.alphabet,
			characterWpm: request.timing.characterWpm,
			farnsworthMultiplier: request.timing.farnsworthMultiplier,
		}),
		playText: text,
		warning: truncated
			? `Воспроизведение ограничено ${TOOL_PLAYBACK_MAX_CHARS} символами.`
			: undefined,
	}
}

export type MorseOutputController = {
	play: (request: MorseOutputRequest) => Promise<MorseOutputResult>
	stop: () => Promise<void>
	isPlaying: () => boolean
	activeMode: () => MorseOutputMode | null
	dispose: () => void
}

type OutputOperation = {

 request: MorseOutputRequest

 abort: AbortController

 cancelled: Promise<void>

 cancel: () => void

 cleanup: Promise<void>

 timers: Set<ReturnType<typeof setTimeout>>

 release: () => void

}



export function createMorseOutputController (): MorseOutputController {

 const audio = createSymbolPlaybackController()

 let current: OutputOperation | null = null

 let disposed = false

 // Native teardown is ordered before the next native start. A stale async

 // release must never switch off a newer torch/audio owner.

 let cleanupTail = Promise.resolve()

 const owns = (op: OutputOperation) => current === op && !op.abort.signal.aborted

 const cleanup = () => {

  const torch = getTorchDriver()

  try { getVibrationActuator().cancel() } catch { /* Continue independent cleanup. */ }

  cleanupTail = cleanupTail.then(async () => {

   try { await audio.stop() } catch { /* Still release the torch. */ }

   if (torch) {

    try { await torch.setTorch(false) } catch { /* release is independent */ }

    try { await torch.release() } catch { /* cleanup is best effort */ }

   }

  })

  return cleanupTail

 }

 const cancel = (op: OutputOperation | null, barrier: Promise<void>) => {

  if (!op) return

  op.cleanup = barrier

  op.timers.forEach(clearTimeout)

  op.timers.clear()

  op.abort.abort()

  op.cancel()

  op.request.onProgress?.({playing:false, mode:op.request.mode})

 }

 const stop = () => {

  const old = current

  current = null

  const barrier = cleanup()

  cancel(old, barrier)

  return barrier

 }

 const appSub = AppState.addEventListener('change', (state: AppStateStatus) => {

  // Permission dialogs may cancel the first attempt. The UI becomes ready

  // for an explicit retry after grant; real background is never suppressed.

  if (state !== 'active') void stop()

 })

 const wait = (op: OutputOperation, ms: number) => new Promise<void>(resolve => {

  const id = setTimeout(() => { op.timers.delete(id); resolve() }, ms)

  op.timers.add(id)

 })

 const run = async (op: OutputOperation): Promise<MorseOutputResult> => {

  const request = op.request

  await Promise.race([op.cleanup, op.cancelled])

  if (!owns(op)) return {ok:true}

  if (request.mode === 'audio') {

   request.onProgress?.({playing:true,mode:'audio'})

   const work = request.code

    ? audio.playCode(request.code, request.timing)

    : request.text && request.alphabet

     ? audio.playText(truncateForPlayback(request.text).text, request.alphabet, request.timing,

       index => { if (owns(op)) request.onActiveCharacterIndex?.(index) })

     : Promise.resolve({ok:false as const,error:'Нет данных для воспроизведения.'})

   return await Promise.race([work, op.cancelled.then(() => ({ok:true as const}))])

  }

  const adjusted = request.mode === 'flashlight'

   ? {...request,timing:{...request.timing,characterWpm:Math.min(request.timing.characterWpm,FLASHLIGHT_MAX_WPM)}}

   : request

  const {timeline} = resolveTimeline(adjusted)

  if (request.mode === 'vibration') {

   const pattern = timelineToVibrationPattern(timeline)

   if (pattern.length < 2) return {ok:false,error:'Пустой сигнал.'}

   request.onProgress?.({playing:true,mode:'vibration'})

   getVibrationActuator().vibrate(pattern)

   await Promise.race([wait(op,timeline.totalDurationMs),op.cancelled])

   return {ok:true}

  }

  const torch = getTorchDriver()

  if (!torch) return {ok:false,error:'Фонарик недоступен на этом устройстве. Нужна камера с вспышкой.'}

  const prepared = await Promise.race([

   torch.prepare(op.abort.signal),

   op.cancelled.then(() => null),

  ])

  if (!owns(op) || !prepared) return {ok:true}

  if (!prepared.ok) return {ok:false,error:prepared.error}

  request.onProgress?.({playing:true,mode:'flashlight'})

  let fail!: (error: Error) => void

  const failed = new Promise<never>((_,reject) => { fail=reject })

  for (const pulse of timelineToBinaryPulses(timeline)) {

   const id = setTimeout(() => {

    op.timers.delete(id)

    if (!owns(op)) return

    void torch.setTorch(pulse.on).catch(fail)

   },pulse.atMs)

   op.timers.add(id)

  }

  await Promise.race([wait(op,timeline.totalDurationMs+20),op.cancelled,failed])

  return {ok:true}

 }

 return {

  async play(request) {

   // Ownership and protection exist synchronously, before native preparation.

   const release=acquirePlaybackProtection()

   const old=current

   current=null

   const barrier=cleanup()

   cancel(old,barrier)

   let resolveCancel!: () => void

   const cancelled=new Promise<void>(resolve => { resolveCancel=resolve })

   const op: OutputOperation={request,release,cleanup:barrier,cancelled,cancel:resolveCancel,abort:new AbortController(),timers:new Set()}

   current=op

   try {

    if (disposed) { await stop(); return {ok:true} }

    return await run(op)

   } catch {

    return owns(op) ? {ok:false,error:'Не удалось воспроизвести сигнал.'} : {ok:true}

   } finally {

    if (owns(op)) {

     current=null

     op.cleanup=cleanup()

     op.abort.abort()

     op.timers.forEach(clearTimeout)

     op.timers.clear()

     request.onProgress?.({playing:false,mode:request.mode})

    }

    // Cancelled JS operations settle without waiting for late prepare/play

    // promises, but protection remains until ordered native teardown finishes.

    await op.cleanup

    release()

   }

  },

  stop,

  isPlaying: () => current !== null,

  activeMode: () => current?.request.mode ?? null,

  dispose() { disposed=true; void stop(); appSub.remove() },

 }

}



/** Shared singleton for Translator / Reference tools. */

let shared: MorseOutputController | null = null



export function getSharedMorseOutputController (): MorseOutputController {

	if (!shared) {

		shared = createMorseOutputController()

	}

	return shared

}



export function resetSharedMorseOutputControllerForTests (): void {

	shared?.dispose()

	shared = null

}
