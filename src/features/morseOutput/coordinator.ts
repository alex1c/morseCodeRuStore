/**
 * MorseOutputController — one active mode at a time (audio / vibration / flashlight).
 * All modes share canonical domain timelines.
 *
 * Ownership rules:
 * - Each play() owns a monotonic generation from the first await until settle.
 * - Stop / background / superseding play bump generation and cancel only that work.
 * - Stale completion must not rewrite a newer operation's UI or release its torch.
 * - AppState inactive during an in-flight camera permission prompt does not cancel
 *   the owning flashlight prepare (permission dialog looks like background).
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

type OwnedWaiter = {
	gen: number
	settle: () => void
}

/**
 * Create a shared output coordinator (one instance for tools UI).
 */
export function createMorseOutputController (): MorseOutputController {
	const audio = createSymbolPlaybackController()
	let generation = 0
	let active: MorseOutputMode | null = null
	const flashTimers: number[] = []
	let appSub: { remove: () => void } | null = null
	/** Per-generation waiter — stop settles only matching ops. */
	let activeWaiter: OwnedWaiter | null = null
	/**
	 * Nested count: flashlight prepare may open the system permission dialog,
	 * which flips AppState to inactive without a user-intended cancel.
	 */
	let suppressAppStateStopDepth = 0
	/** Generation currently allowed to emit onProgress to the UI. */
	let progressOwnerGen = 0

	const clearFlashTimers = () => {
		flashTimers.forEach((id) => clearTimeout(id))
		flashTimers.length = 0
	}

	const settleWaiterIf = (gen?: number) => {
		const waiter = activeWaiter
		if (!waiter) {
			return
		}
		if (gen !== undefined && waiter.gen !== gen) {
			return
		}
		activeWaiter = null
		waiter.settle()
	}

	const emitProgress = (
		request: MorseOutputRequest,
		gen: number,
		playing: boolean,
		mode: MorseOutputMode,
	) => {
		// Only the latest owning generation may drive UI progress.
		if (playing) {
			progressOwnerGen = gen
			request.onProgress?.({ playing: true, mode })
			return
		}
		if (progressOwnerGen === gen) {
			request.onProgress?.({ playing: false, mode })
		}
	}

	const releaseTorchQuietly = async () => {
		const torch = getTorchDriver()
		if (!torch) {
			return
		}
		try {
			await torch.setTorch(false)
		} catch {
			// Still attempt release below.
		}
		try {
			await torch.release()
		} catch {
			// Swallow driver errors on forced cleanup.
		}
	}

	const stopInternal = async () => {
		generation += 1
		clearFlashTimers()
		settleWaiterIf()
		getVibrationActuator().cancel()
		await audio.stop()
		await releaseTorchQuietly()
		active = null
	}

	const ensureAppGuard = () => {
		if (appSub) {
			return
		}
		appSub = AppState.addEventListener(
			'change',
			(state: AppStateStatus) => {
				if (state !== 'active') {
					if (suppressAppStateStopDepth > 0) {
						return
					}
					void stopInternal()
				}
			},
		)
	}

	const playAudio = async (
		request: MorseOutputRequest,
		gen: number,
	): Promise<MorseOutputResult> => {
		active = 'audio'
		emitProgress(request, gen, true, 'audio')
		let result: MorseOutputResult
		try {
			if (request.code) {
				result = await audio.playCode(
					request.code,
					request.timing,
				)
			} else if (request.text && request.alphabet) {
				const { text } = truncateForPlayback(request.text)
				result = await audio.playText(
					text,
					request.alphabet,
					request.timing,
					request.onActiveCharacterIndex,
				)
			} else {
				result = { ok: false, error: 'Нет данных для воспроизведения.' }
			}
		} finally {
			if (generation === gen) {
				active = null
			}
			emitProgress(request, gen, false, 'audio')
		}
		if (generation !== gen) {
			return { ok: true }
		}
		return result
	}

	const playVibration = async (
		request: MorseOutputRequest,
		gen: number,
	): Promise<MorseOutputResult> => {
		const { timeline } = resolveTimeline(request)
		const pattern = timelineToVibrationPattern(timeline)
		if (pattern.length < 2) {
			return { ok: false, error: 'Пустой сигнал.' }
		}
		active = 'vibration'
		emitProgress(request, gen, true, 'vibration')
		getVibrationActuator().vibrate(pattern)
		const total = timeline.totalDurationMs
		await new Promise<void>((resolve) => {
			activeWaiter = { gen, settle: resolve }
			const id = setTimeout(() => {
				if (activeWaiter?.settle === resolve) {
					activeWaiter = null
				}
				resolve()
			}, total) as unknown as number
			flashTimers.push(id)
		})
		if (generation === gen) {
			getVibrationActuator().cancel()
			active = null
		}
		emitProgress(request, gen, false, 'vibration')
		return { ok: true }
	}

	const playFlashlight = async (
		request: MorseOutputRequest,
		gen: number,
	): Promise<MorseOutputResult> => {
		const wpm = Math.min(
			request.timing.characterWpm,
			FLASHLIGHT_MAX_WPM,
		)
		const adjusted: MorseOutputRequest = {
			...request,
			timing: { ...request.timing, characterWpm: wpm },
		}
		const { timeline } = resolveTimeline(adjusted)
		const torch = getTorchDriver()
		if (!torch) {
			return {
				ok: false,
				error:
					'Фонарик недоступен на этом устройстве. Нужна камера с вспышкой.',
			}
		}

		// Permission dialog backgrounds the app; do not treat that as cancel.
		suppressAppStateStopDepth += 1
		let prepared: Awaited<ReturnType<typeof torch.prepare>>
		try {
			prepared = await torch.prepare()
		} finally {
			suppressAppStateStopDepth -= 1
		}

		if (generation !== gen) {
			await releaseTorchQuietly()
			emitProgress(request, gen, false, 'flashlight')
			return { ok: true }
		}
		if (!prepared.ok) {
			emitProgress(request, gen, false, 'flashlight')
			return { ok: false, error: prepared.error }
		}

		active = 'flashlight'
		emitProgress(request, gen, true, 'flashlight')
		const pulses = timelineToBinaryPulses(timeline)
		await new Promise<void>((resolve) => {
			activeWaiter = { gen, settle: resolve }
			for (const pulse of pulses) {
				const id = setTimeout(() => {
					if (generation !== gen) {
						return
					}
					void torch.setTorch(pulse.on).catch(() => {
						// Rejected native torch toggles must not crash playback.
					})
				}, pulse.atMs) as unknown as number
				flashTimers.push(id)
			}
			const doneId = setTimeout(() => {
				if (activeWaiter?.settle === resolve) {
					activeWaiter = null
				}
				resolve()
			}, timeline.totalDurationMs + 20) as unknown as number
			flashTimers.push(doneId)
		})

		if (generation !== gen) {
			emitProgress(request, gen, false, 'flashlight')
			return { ok: true }
		}

		try {
			await torch.setTorch(false)
		} catch {
			// Still release below.
		}
		try {
			await torch.release()
		} catch {
			// ignore
		}
		active = null
		emitProgress(request, gen, false, 'flashlight')
		return { ok: true }
	}

	ensureAppGuard()

	return {
		async play (request) {
			// Protect even the asynchronous stop/prepare phase of this operation.
			const release = acquirePlaybackProtection()
			// Claim ownership before the first await so concurrent stop cannot
			// observe a window without a generation owner.
			const gen = ++generation
			progressOwnerGen = gen
			try {
				// Cancel prior work without bumping past this operation's gen.
				clearFlashTimers()
				settleWaiterIf()
				getVibrationActuator().cancel()
				await audio.stop()
				await releaseTorchQuietly()
				active = null

				if (generation !== gen) {
					emitProgress(request, gen, false, request.mode)
					return { ok: true }
				}

				let result: MorseOutputResult
				if (request.mode === 'audio') {
					result = await playAudio(request, gen)
				} else if (request.mode === 'vibration') {
					result = await playVibration(request, gen)
				} else {
					result = await playFlashlight(request, gen)
				}
				return result
			} catch {
				// Only tear down if this operation still owns the controller.
				if (generation === gen) {
					await stopInternal()
					emitProgress(request, gen, false, request.mode)
					return {
						ok: false,
						error: 'Не удалось воспроизвести сигнал.',
					}
				}
				// Superseded mid-flight: do not surface as a user-visible failure.
				return { ok: true }
			} finally {
				release()
			}
		},
		async stop () {
			await stopInternal()
		},
		isPlaying: () => active != null || audio.isPlaying(),
		activeMode: () => active,
		dispose () {
			void stopInternal()
			appSub?.remove()
			appSub = null
		},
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
