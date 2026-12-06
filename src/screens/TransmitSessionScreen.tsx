/**
 * Transmit session — straight-key practice driven by state machine.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import {
	Alert,
	AppState,
	Pressable,
	StyleSheet,
	Text,
	View,
} from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useFocusEffect } from '@react-navigation/native'
import * as Haptics from 'expo-haptics'

import {
	ANALYTICS_EVENTS,
	mapAlphabet,
	sessionLengthBucket,
	trackAnalyticsEvent,
	wpmBucket,
} from '@/src/analytics'
import { Screen } from '@/src/components/Screen'
import { VisualMnemonicCard } from '@/src/components/mnemonic/VisualMnemonicCard'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import {
	classifyKeyPress,
	evaluateTransmitSequence,
	getSymbolById,
	getVisualMnemonicBySymbolId,
	sequenceToPattern,
} from '@/src/domain'
import { useAds } from '@/src/ads'
import { acquirePlaybackProtection } from '@/src/ads/playbackProtection'
import { getMorseAudioService } from '@/src/features/morseAudio'
import { createSymbolPlaybackController } from '@/src/features/playback'
import {
	TRANSMIT_AUTO_EVAL_DELAY_MS,
	buildTransmitSessionResult,
	canKey,
	createInitialTransmitContext,
	currentTransmitQuestion,
	generateTransmitQuestions,
	reduceTransmitMachine,
	type TransmitMachineContext,
	type TransmitPressRecord,
	type TransmitSettings,
} from '@/src/features/transmit'
import type { RootStackParamList } from '@/src/navigation/types'
import {
	appendSessionRecord,
	recordTransmitAttempt,
} from '@/src/storage'
import {
	buildTransmitSessionSummary,
	createSessionId,
} from '@/src/features/session-history'
import { createSessionLeaveGuard } from '@/src/features/session/sessionLeaveGuard'
import { spacing, typography, useTheme } from '@/src/theme'
import { useOptionalI18n } from '@/src/i18n'
import { wallTimeMs } from '@/src/utils/clock'

type Props = NativeStackScreenProps<RootStackParamList, 'TransmitSession'>

export function TransmitSessionScreen ({ navigation, route }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const { setTrainingActive, setAudioActive } = useAds()
	const [settings] = useState<TransmitSettings>(route.params.settings)
	const [ctx, setCtx] = useState<TransmitMachineContext>(
		createInitialTransmitContext(),
	)
	const [showHint, setShowHint] = useState(false)
	const [showMnemonic, setShowMnemonic] = useState(false)
	const [lastQuality, setLastQuality] = useState<string | null>(null)
	const ctxRef = useRef(ctx)
	const startedRef = useRef(false)
	const autoEvalRef = useRef<ReturnType<typeof setTimeout> | null>(null)
	const playbackRef = useRef(createSymbolPlaybackController())
	const evaluatingRef = useRef(false)
	const keyProtectionReleaseRef = useRef<(() => void) | null>(null)

	const releaseKeyProtection = () => {
		keyProtectionReleaseRef.current?.()
		keyProtectionReleaseRef.current = null
	}
	const sessionStartedAtRef = useRef(wallTimeMs())
	const historyWrittenRef = useRef(false)
	const finishHandledRef = useRef(false)
	/** One-shot latch so empty-session Back can re-dispatch without recursion. */
	const leaveGuardRef = useRef(createSessionLeaveGuard())

	useEffect(() => {
		ctxRef.current = ctx
	}, [ctx])

	const applyMachine = useCallback(
		(event: Parameters<typeof reduceTransmitMachine>[1]) => {
			const next = reduceTransmitMachine(ctxRef.current, event)
			ctxRef.current = next
			setCtx(next)
			return next
		},
		[],
	)

	const clearAutoEval = useCallback(() => {
		if (autoEvalRef.current != null) {
			clearTimeout(autoEvalRef.current)
			autoEvalRef.current = null
		}
	}, [])

	const stopAudio = useCallback(async () => {
		clearAutoEval()
		await getMorseAudioService().stopTone()
		await playbackRef.current.stop()
		await getMorseAudioService().stop()
	}, [clearAutoEval])

	useEffect(() => {
		if (startedRef.current) {
			return
		}
		startedRef.current = true
		const questions = generateTransmitQuestions({
			alphabet: route.params.settings.alphabet,
			symbolPool: route.params.symbolPool,
			sessionLength: route.params.settings.sessionLength,
			seed: route.params.seed,
			weights: route.params.weights,
		})
		trackAnalyticsEvent(ANALYTICS_EVENTS.TRANSMIT_STARTED, {
			alphabet: mapAlphabet(route.params.settings.alphabet),
			session_length_bucket: sessionLengthBucket(
				route.params.settings.sessionLength,
			),
			wpm_bucket: wpmBucket(route.params.settings.characterWpm),
		})
		applyMachine({ type: 'START', questions })
		return () => {
			clearAutoEval()
			void stopAudio()
		}
	}, [applyMachine, clearAutoEval, route.params, stopAudio])

	useEffect(() => {
		if (ctx.state === 'cancelled') {
			if (finishHandledRef.current) {
				return
			}
			finishHandledRef.current = true
			void stopAudio()
			if (navigation.canGoBack()) {
				navigation.goBack()
			} else {
				navigation.navigate('Home')
			}
			return
		}
		if (ctx.state !== 'finished') {
			return
		}
		if (finishHandledRef.current) {
			return
		}
		finishHandledRef.current = true
		void stopAudio()
		const result = buildTransmitSessionResult(ctx.answered)
		const durationMs = Math.min(
			Math.max(0, wallTimeMs() - sessionStartedAtRef.current),
			45 * 60 * 1000,
		)
		const timingQuality =
			ctx.answered.length === 0
				? null
				: ctx.answered.reduce(
					(sum, item) => sum + item.averageQualityScore,
					0,
				) / ctx.answered.length

		void (async () => {
			if (!historyWrittenRef.current) {
				historyWrittenRef.current = true
				await appendSessionRecord(
					buildTransmitSessionSummary({
						id: createSessionId('transmit'),
						result,
						alphabet: settings.alphabet,
						durationMs,
						timingQuality,
					}),
				)
			}
			navigation.replace('TransmitResult', {
				result,
				settings,
				symbolPool: route.params.symbolPool,
			})
		})()
	}, [
		ctx.state,
		ctx.answered,
		navigation,
		settings,
		route.params.symbolPool,
		stopAudio,
	])

	useFocusEffect(
		useCallback(() => {
			setTrainingActive(true)
			return () => {
				setTrainingActive(false)
				setAudioActive(false)
				releaseKeyProtection()
				applyMachine({ type: 'DISCARD_OPEN_PRESS' })
				void stopAudio()
			}
		}, [applyMachine, setAudioActive, setTrainingActive, stopAudio]),
	)

	useEffect(() => {
		const sub = AppState.addEventListener('change', (state) => {
			if (state !== 'active') {
				releaseKeyProtection()
				applyMachine({ type: 'DISCARD_OPEN_PRESS' })
				void getMorseAudioService().stopTone()
			}
		})
		return () => sub.remove()
	}, [applyMachine])

	const question = currentTransmitQuestion(ctx)
	const expected = question ? getSymbolById(question.symbolId) : null
	const hasMnemonic = question
		? Boolean(getVisualMnemonicBySymbolId(question.symbolId))
		: false

	const runEvaluate = useCallback(async () => {
		const snapshot = ctxRef.current
		const current = currentTransmitQuestion(snapshot)
		const symbol = current ? getSymbolById(current.symbolId) : null
		if (!current || !symbol || evaluatingRef.current) {
			return
		}
		if (
			snapshot.state !== 'collecting' &&
			snapshot.state !== 'ready' &&
			snapshot.state !== 'retrying'
		) {
			return
		}
		if (snapshot.presses.length === 0) {
			return
		}
		evaluatingRef.current = true
		clearAutoEval()
		await getMorseAudioService().stopTone()
		const evaluation = evaluateTransmitSequence(symbol.code, snapshot.presses)
		const record = {
			questionId: current.id,
			symbolId: current.symbolId,
			correct: evaluation.exactMatch,
			hintUsed: snapshot.hintUsed,
			presses: snapshot.presses,
			timingSummary: evaluation.timingSummary,
			averageQualityScore: evaluation.averageQualityScore,
		}
		applyMachine({ type: 'EVALUATE', record })
		await recordTransmitAttempt({
			symbolId: current.symbolId,
			isCorrect: evaluation.exactMatch,
			hintUsed: snapshot.hintUsed,
			averageQualityScore: evaluation.averageQualityScore,
		})
		evaluatingRef.current = false
	}, [applyMachine, clearAutoEval])

	const scheduleAutoEvalIfReady = useCallback(() => {
		clearAutoEval()
		const snapshot = ctxRef.current
		const current = currentTransmitQuestion(snapshot)
		const symbol = current ? getSymbolById(current.symbolId) : null
		if (!symbol) {
			return
		}
		if (snapshot.presses.length !== symbol.code.length) {
			return
		}
		autoEvalRef.current = setTimeout(() => {
			void runEvaluate()
		}, TRANSMIT_AUTO_EVAL_DELAY_MS)
	}, [clearAutoEval, runEvaluate])

	const onKeyDown = async () => {
		const snapshot = ctxRef.current
		if (!canKey(snapshot) || snapshot.keyDownAt != null) {
			return
		}
		clearAutoEval()
		releaseKeyProtection()
		// Protect before async tone start so interstitial cannot interrupt key hold.
		keyProtectionReleaseRef.current = acquirePlaybackProtection()
		applyMachine({ type: 'KEY_DOWN', now: wallTimeMs() })
		void Haptics.selectionAsync()
		try {
			await playbackRef.current.stop()
			await getMorseAudioService().startTone(settings.toneFrequencyHz)
		} catch {
			// Sidetone is best-effort; classification still works.
		}
	}

	const onKeyUp = async () => {
		const snapshot = ctxRef.current
		const startedAt = snapshot.keyDownAt
		await getMorseAudioService().stopTone()
		releaseKeyProtection()
		if (startedAt == null) {
			applyMachine({ type: 'KEY_UP', press: null })
			return
		}
		const durationMs = Math.max(0, wallTimeMs() - startedAt)
		const classified = classifyKeyPress(durationMs, settings.characterWpm)
		const press: TransmitPressRecord | null = classified.ignored
			? null
			: {
				element: classified.element!,
				durationMs: classified.durationMs,
				quality: classified.quality,
			}
		if (press) {
			setLastQuality(
				press.quality === 'tooShort'
					? t('transmit.short')
					: press.quality === 'tooLong'
						? t('transmit.long')
						: press.quality === 'acceptable'
							? t('transmit.ok')
							: t('transmit.good'),
			)
		}
		applyMachine({ type: 'KEY_UP', press })
		scheduleAutoEvalIfReady()
	}

	const statusLabel =
		ctx.state === 'keyDown'
			? t('transmit.holding')
			: ctx.state === 'feedbackCorrect'
				? t('receive.correct')
				: ctx.state === 'feedbackWrong'
					? t('receive.error')
					: ctx.state === 'collecting'
						? t('transmit.continueHint')
						: t('transmit.send')

	const sentPattern = sequenceToPattern(ctx.presses.map((p) => p.element))

	const onBackAttempt = useCallback(
		(removeAction?: { type: string; payload?: object; source?: string; target?: string }) => {
			if (ctxRef.current.answered.length === 0) {
				void stopAudio()
				leaveGuardRef.current.allowNextLeave()
				if (removeAction) {
					navigation.dispatch(removeAction)
				} else if (navigation.canGoBack()) {
					navigation.goBack()
				} else {
					navigation.navigate('Home')
				}
				return
			}
			Alert.alert(t('receive.finishTitle'), undefined, [
				{ text: t('common.continue'), style: 'cancel' },
				{
					text: t('lesson.finish'),
					style: 'destructive',
					onPress: () => applyMachine({ type: 'CANCEL' }),
				},
			])
		},
		[applyMachine, navigation, stopAudio],
	)

	useEffect(() => {
		navigation.setOptions({ gestureEnabled: false })
		const unsubscribe = navigation.addListener('beforeRemove', (event) => {
			if (leaveGuardRef.current.isLeaveAllowed(ctxRef.current.state)) {
				return
			}
			event.preventDefault()
			onBackAttempt(event.data.action)
		})
		return unsubscribe
	}, [navigation, onBackAttempt])

	return (
		<Screen contentStyle={styles.content}>
			<View style={styles.headerRow}>
				<Text style={[styles.progress, { color: colors.textPrimary }]}>
					{Math.min(ctx.index + 1, Math.max(ctx.questions.length, 1))} /{' '}
					{settings.sessionLength}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{settings.characterWpm} WPM
				</Text>
			</View>

			<SurfaceCard style={styles.targetCard}>
				<Text style={[styles.prompt, { color: colors.textSecondary }]}>
					{t('transmit.prompt')}
				</Text>
				<Text style={[styles.target, { color: colors.textPrimary }]}>
					{expected?.character ?? '?'}
				</Text>
				<Text style={[styles.status, { color: colors.textSecondary }]}>
					{statusLabel}
				</Text>
				{showHint && expected ? (
					<Text
						style={[styles.hintPattern, { color: colors.primary }]}
						accessibilityLabel={t('transmit.hintCode', {
							code: expected.code
								.map((el) => (el === 'dot' ? t('dot.word') : t('dash.word')))
								.join(' '),
						})}
					>
						{sequenceToPattern(expected.code)}
					</Text>
				) : null}
			</SurfaceCard>

			<SurfaceCard>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('transmit.youSent')}
				</Text>
				<Text
					style={[styles.sent, { color: colors.textPrimary }]}
					accessibilityLabel={
						ctx.presses.length === 0
							? t('transmit.nothing')
							: t('transmit.sent', {
								code: ctx.presses
									.map((p) =>
										p.element === 'dot' ? t('dot.word') : t('dash.word'),
									)
									.join(' '),
							})
					}
				>
					{sentPattern || '—'}
				</Text>
				{lastQuality ? (
					<Text style={[styles.meta, { color: colors.textTertiary }]}>
						{t('transmit.lastElement', { value: lastQuality })}
					</Text>
				) : null}
			</SurfaceCard>

			<Pressable
				accessibilityRole="button"
				accessibilityLabel={t('transmit.holdA11y')}
				disabled={
					!canKey(ctx) &&
					ctx.state !== 'keyDown'
				}
				onPressIn={() => {
					void onKeyDown()
				}}
				onPressOut={() => {
					void onKeyUp()
				}}
				style={[
					styles.key,
					{
						backgroundColor:
							ctx.state === 'keyDown'
								? colors.primary
								: colors.surfaceMuted,
						borderColor: colors.border,
					},
				]}
			>
				<Text
					style={[
						styles.keyLabel,
						{
							color:
								ctx.state === 'keyDown'
									? '#FFFFFF'
									: colors.textPrimary,
						},
					]}
				>
					{ctx.state === 'keyDown'
						? t('transmit.holdShort')
						: t('transmit.hold')}
				</Text>
			</Pressable>

			<View style={styles.row}>
				<AppButton
					label={t('transmit.reset')}
					variant="secondary"
					style={styles.flex}
					onPress={() => {
						clearAutoEval()
						setLastQuality(null)
						applyMachine({ type: 'RESET_INPUT' })
					}}
				/>
				<AppButton
					label={t('transmit.deleteLast')}
					variant="secondary"
					style={styles.flex}
					onPress={() => {
						clearAutoEval()
						applyMachine({ type: 'BACKSPACE' })
					}}
				/>
			</View>

			<View style={styles.row}>
				<AppButton
					label={t('transmit.hint')}
					variant="secondary"
					style={styles.flex}
					onPress={() => {
						applyMachine({ type: 'HINT' })
						setShowHint(true)
					}}
				/>
				<AppButton
					label={t('transmit.ready')}
					style={styles.flex}
					disabled={ctx.presses.length === 0}
					onPress={() => {
						void runEvaluate()
					}}
				/>
			</View>

			{(ctx.state === 'feedbackCorrect' || ctx.state === 'feedbackWrong') &&
			expected ? (
				<SurfaceCard style={styles.feedback}>
					<Text style={[styles.status, { color: colors.textPrimary }]}>
						{t('transmit.youSent')} {sentPattern || '—'}
					</Text>
					{ctx.state === 'feedbackCorrect' ? (
						<Text style={[styles.status, { color: colors.success }]}>
							✓ {t('receive.correct')} · {t('result.rhythm', {
								value:
									(ctx.answered[ctx.answered.length - 1]
										?.timingSummary ?? 'good') === 'good'
										? t('transmit.good')
										: t('transmit.practice'),
							})}
						</Text>
					) : (
						<>
							<Text style={[styles.status, { color: colors.danger }]}>
								{t('receive.correct')}: {sequenceToPattern(expected.code)}
							</Text>
							{hasMnemonic ? (
								<AppButton
									label={t('symbol.hint')}
									variant="secondary"
									onPress={() => setShowMnemonic((v) => !v)}
								/>
							) : null}
						</>
					)}
					<View style={styles.row}>
						<AppButton
							label={t('common.play')}
							variant="secondary"
							style={styles.flex}
							onPress={() => {
								void playbackRef.current.playSymbol(expected.id, {
									characterWpm: settings.characterWpm,
									farnsworthMultiplier: 1,
									frequencyHz: settings.toneFrequencyHz,
								})
							}}
						/>
						<AppButton
							label={t('transmit.retry')}
							variant="secondary"
							style={styles.flex}
							onPress={() => {
								setLastQuality(null)
								setShowHint(false)
								applyMachine({ type: 'RETRY' })
							}}
						/>
					</View>
					<AppButton
						label={t('common.nextQuestion')}
						onPress={() => {
							setShowHint(false)
							setShowMnemonic(false)
							setLastQuality(null)
							applyMachine({ type: 'ADVANCE' })
						}}
					/>
					{showMnemonic ? (
						<VisualMnemonicCard symbolId={expected.id} />
					) : null}
				</SurfaceCard>
			) : null}
		</Screen>
	)
}

const styles = StyleSheet.create({
	content: {
		gap: spacing.sm,
		paddingBottom: spacing.xxl,
	},
	headerRow: {
		flexDirection: 'row',
		justifyContent: 'space-between',
	},
	progress: {
		...typography.title,
	},
	meta: {
		...typography.caption,
	},
	targetCard: {
		alignItems: 'center',
		gap: spacing.xs,
	},
	prompt: {
		...typography.caption,
	},
	target: {
		fontSize: 56,
		lineHeight: 64,
		fontWeight: '700',
	},
	status: {
		...typography.bodyStrong,
	},
	hintPattern: {
		...typography.subtitle,
	},
	sent: {
		...typography.subtitle,
	},
	key: {
		minHeight: 140,
		borderRadius: 16,
		borderWidth: 2,
		alignItems: 'center',
		justifyContent: 'center',
		padding: spacing.lg,
	},
	keyLabel: {
		...typography.subtitle,
		textAlign: 'center',
	},
	row: {
		flexDirection: 'row',
		gap: spacing.sm,
	},
	flex: {
		flex: 1,
	},
	feedback: {
		gap: spacing.sm,
	},
})
