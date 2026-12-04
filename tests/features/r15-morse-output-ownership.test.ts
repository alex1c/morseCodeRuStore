/**
 * QA-02 / QA-03 regression — production MorseOutputController ownership.
 * Uses the real coordinator path (mocked native audio / torch / vibration).
 */

import { AppState } from 'react-native'

import {
	getPlaybackProtectionDepth,
	resetPlaybackProtectionForTests,
} from '@/src/ads/playbackProtection'
import {
	createMorseOutputController,
	createMockTorchDriver,
	registerTorchDriver,
	resetSharedMorseOutputControllerForTests,
	setVibrationActuatorForTests,
} from '@/src/features/morseOutput'

jest.mock('@/src/features/playback', () => {
	let playing = false

	return {
		createSymbolPlaybackController: () => ({
			async playCode () {
				playing = true
				await new Promise((r) => setTimeout(r, 30))
				playing = false
				return { ok: true as const }
			},
			async playText () {
				playing = true
				await new Promise((r) => setTimeout(r, 30))
				playing = false
				return { ok: true as const }
			},
			async playSymbol () {
				return { ok: true as const }
			},
			async stop () {
				playing = false
			},
			isPlaying: () => playing,
		}),
		scheduleHighlightsFromTimeline: jest.fn(),
		scheduleCharacterHighlightsFromText: jest.fn(),
	}
})

type AppStateHandler = (state: string) => void

async function waitFor (
	predicate: () => boolean,
	label: string,
	timeoutMs = 1000,
): Promise<void> {
	const started = Date.now()
	while (!predicate()) {
		if (Date.now() - started > timeoutMs) {
			throw new Error(`timeout waiting for ${label}`)
		}
		await new Promise((r) => setTimeout(r, 5))
	}
}

describe('R1.5 Morse output ownership (QA-02 / QA-03)', () => {
	const vibrate = jest.fn()
	const cancel = jest.fn()
	let appHandler: AppStateHandler | null = null

	beforeEach(() => {
		vibrate.mockClear()
		cancel.mockClear()
		resetPlaybackProtectionForTests()
		setVibrationActuatorForTests({ vibrate, cancel })
		registerTorchDriver(null)
		appHandler = null
		jest.spyOn(AppState, 'addEventListener').mockImplementation(
			(_type, handler) => {
				appHandler = handler as AppStateHandler
				return { remove: jest.fn() }
			},
		)
	})

	afterEach(() => {
		setVibrationActuatorForTests(null)
		registerTorchDriver(null)
		resetSharedMorseOutputControllerForTests()
		resetPlaybackProtectionForTests()
		jest.restoreAllMocks()
	})

	const timing = {
		characterWpm: 20,
		farnsworthMultiplier: 1,
		frequencyHz: 600,
	}

	test('start → stop returns UI to idle via onProgress false', async () => {
		const controller = createMorseOutputController()
		const progress: boolean[] = []
		const task = controller.play({
			mode: 'vibration',
			code: ['dot', 'dash'],
			timing: { ...timing, characterWpm: 5 },
			onProgress: (info) => progress.push(info.playing),
		})
		await waitFor(() => progress.includes(true), 'playing true')
		await controller.stop()
		await task
		expect(progress[0]).toBe(true)
		expect(progress[progress.length - 1]).toBe(false)
		expect(controller.activeMode()).toBeNull()
		expect(getPlaybackProtectionDepth()).toBe(0)
		controller.dispose()
	})

	test('start → stop → start: stale completion does not clear new play', async () => {
		const controller = createMorseOutputController()
		const firstProgress: boolean[] = []
		const secondProgress: boolean[] = []

		const first = controller.play({
			mode: 'vibration',
			code: ['dash', 'dash'],
			timing: { ...timing, characterWpm: 5 },
			onProgress: (info) => firstProgress.push(info.playing),
		})
		await waitFor(() => firstProgress.includes(true), 'first playing')
		await controller.stop()
		await first

		const second = controller.play({
			mode: 'vibration',
			code: ['dot'],
			timing: { ...timing, characterWpm: 5 },
			onProgress: (info) => secondProgress.push(info.playing),
		})
		await waitFor(() => secondProgress.includes(true), 'second playing')
		expect(secondProgress[0]).toBe(true)
		await controller.stop()
		await second
		expect(secondProgress[secondProgress.length - 1]).toBe(false)
		expect(getPlaybackProtectionDepth()).toBe(0)
		controller.dispose()
	})

	test('rapid start/start: only latest owns progress; no leaked protection', async () => {
		const controller = createMorseOutputController()
		const a: boolean[] = []
		const b: boolean[] = []
		const first = controller.play({
			mode: 'vibration',
			code: ['dash'],
			timing: { ...timing, characterWpm: 5 },
			onProgress: (info) => a.push(info.playing),
		})
		await waitFor(() => a.includes(true), 'first progress')
		const second = controller.play({
			mode: 'vibration',
			code: ['dot'],
			timing: { ...timing, characterWpm: 5 },
			onProgress: (info) => b.push(info.playing),
		})
		await Promise.all([first, second])
		expect(b.includes(true)).toBe(true)
		expect(b[b.length - 1]).toBe(false)
		// Superseded first must not emit a late false that clears the newer owner.
		// Translator UI also gates on its own playGenerationRef.
		expect(a.filter((v, i) => v && i > 0 && a[i - 1] === false).length).toBe(0)
		expect(getPlaybackProtectionDepth()).toBe(0)
		controller.dispose()
	})

	test('background during playback cancels and emits idle for owner', async () => {
		const controller = createMorseOutputController()
		const progress: boolean[] = []
		const task = controller.play({
			mode: 'vibration',
			code: ['dash', 'dash', 'dash'],
			timing: { ...timing, characterWpm: 5 },
			onProgress: (info) => progress.push(info.playing),
		})
		await waitFor(() => progress.includes(true), 'playing before background')
		expect(appHandler).toBeTruthy()
		appHandler?.('background')
		await task
		expect(progress[0]).toBe(true)
		expect(progress[progress.length - 1]).toBe(false)
		expect(controller.activeMode()).toBeNull()
		expect(getPlaybackProtectionDepth()).toBe(0)
		controller.dispose()
	})

	test('background → foreground → start works again', async () => {
		const controller = createMorseOutputController()
		const firstProgress: boolean[] = []
		const first = controller.play({
			mode: 'vibration',
			code: ['dash'],
			timing: { ...timing, characterWpm: 5 },
			onProgress: (info) => firstProgress.push(info.playing),
		})
		await waitFor(() => firstProgress.includes(true), 'first before bg')
		appHandler?.('background')
		await first
		appHandler?.('active')
		const progress: boolean[] = []
		const second = await controller.play({
			mode: 'vibration',
			code: ['dot'],
			timing,
			onProgress: (info) => progress.push(info.playing),
		})
		expect(second.ok).toBe(true)
		expect(progress[0]).toBe(true)
		expect(progress[progress.length - 1]).toBe(false)
		expect(getPlaybackProtectionDepth()).toBe(0)
		controller.dispose()
	})

	test('flashlight: AppState inactive during permission prepare does not cancel', async () => {
		const prepareGate: {
			resolve: ((value: { ok: true }) => void) | null
		} = { resolve: null }
		const mock = createMockTorchDriver({
			async prepare () {
				return await new Promise<{ ok: true }>((resolve) => {
					prepareGate.resolve = resolve
				})
			},
		})
		registerTorchDriver(mock)
		const controller = createMorseOutputController()
		const progress: boolean[] = []
		const task = controller.play({
			mode: 'flashlight',
			code: ['dot'],
			timing,
			onProgress: (info) => progress.push(info.playing),
		})
		await waitFor(() => prepareGate.resolve != null, 'prepare started')
		// Permission dialog → inactive must not invalidate this prepare.
		appHandler?.('inactive')
		prepareGate.resolve?.({ ok: true })
		await task
		expect(progress.includes(true)).toBe(true)
		expect(progress[progress.length - 1]).toBe(false)
		expect(mock.log.some((e) => e.at === 'release')).toBe(true)
		expect(getPlaybackProtectionDepth()).toBe(0)
		controller.dispose()
	})

	test('flashlight: stop during prepare releases and returns idle', async () => {
		const prepareGate: {
			resolve: ((value: { ok: true }) => void) | null
		} = { resolve: null }
		const mock = createMockTorchDriver({
			async prepare () {
				return await new Promise<{ ok: true }>((resolve) => {
					prepareGate.resolve = resolve
				})
			},
		})
		registerTorchDriver(mock)
		const controller = createMorseOutputController()
		const task = controller.play({
			mode: 'flashlight',
			code: ['dot'],
			timing,
			onProgress: () => undefined,
		})
		await waitFor(() => prepareGate.resolve != null, 'prepare started')
		await controller.stop()
		prepareGate.resolve?.({ ok: true })
		await task
		expect(controller.activeMode()).toBeNull()
		expect(getPlaybackProtectionDepth()).toBe(0)
		controller.dispose()
	})

	test('flashlight prepare failure → retry can succeed', async () => {
		let attempts = 0
		const mock = createMockTorchDriver({
			async prepare () {
				attempts += 1
				if (attempts === 1) {
					return {
						ok: false as const,
						status: 'denied' as const,
						error: 'Нужен доступ к камере для фонарика Морзе.',
					}
				}
				return { ok: true as const }
			},
		})
		registerTorchDriver(mock)
		const controller = createMorseOutputController()
		const first = await controller.play({
			mode: 'flashlight',
			code: ['dot'],
			timing,
		})
		expect(first.ok).toBe(false)
		const second = await controller.play({
			mode: 'flashlight',
			code: ['dot'],
			timing,
		})
		expect(second.ok).toBe(true)
		expect(getPlaybackProtectionDepth()).toBe(0)
		controller.dispose()
	})

	test('old error does not stop a newer operation', async () => {
		const failGate: { reject: ((error: Error) => void) | null } = {
			reject: null,
		}
		registerTorchDriver(
			createMockTorchDriver({
				async prepare () {
					await new Promise<void>((_, reject) => {
						failGate.reject = reject
					})
					return { ok: true as const }
				},
			}),
		)
		const controller = createMorseOutputController()
		const failing = controller.play({
			mode: 'flashlight',
			code: ['dot'],
			timing,
		})
		await waitFor(() => failGate.reject != null, 'failing prepare')

		const progress: boolean[] = []
		const newer = controller.play({
			mode: 'vibration',
			code: ['dot'],
			timing,
			onProgress: (info) => progress.push(info.playing),
		})
		await waitFor(() => progress.includes(true), 'newer playing')
		failGate.reject?.(new Error('boom'))
		const [failResult, newResult] = await Promise.all([failing, newer])
		// Superseded ops settle as cancelled ok; must not kill the newer play.
		expect(failResult.ok).toBe(true)
		expect(newResult.ok).toBe(true)
		expect(progress[progress.length - 1]).toBe(false)
		expect(getPlaybackProtectionDepth()).toBe(0)
		controller.dispose()
	})

	test('setTorch rejection during pulses still cleans up', async () => {
		const mock = createMockTorchDriver({
			async setTorch () {
				throw new Error('native torch failed')
			},
		})
		registerTorchDriver(mock)
		const controller = createMorseOutputController()
		const result = await controller.play({
			mode: 'flashlight',
			code: ['dot'],
			timing,
		})
		expect(result.ok).toBe(true)
		expect(mock.log.some((e) => e.at === 'release')).toBe(true)
		expect(getPlaybackProtectionDepth()).toBe(0)
		controller.dispose()
	})

	test('natural vibration completion emits idle and releases protection', async () => {
		const controller = createMorseOutputController()
		const progress: boolean[] = []
		const result = await controller.play({
			mode: 'vibration',
			code: ['dot'],
			timing: { ...timing, characterWpm: 40 },
			onProgress: (info) => progress.push(info.playing),
		})
		expect(result.ok).toBe(true)
		expect(progress[0]).toBe(true)
		expect(progress[progress.length - 1]).toBe(false)
		expect(getPlaybackProtectionDepth()).toBe(0)
		controller.dispose()
	})
})
