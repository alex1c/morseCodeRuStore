/**
 * Lesson flow — uses shared playback orchestration from Phase 4.
 * Starter lessons add a short dots/dashes intro and can resume mid-way.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useFocusEffect } from '@react-navigation/native'
import * as Haptics from 'expo-haptics'

import { Screen } from '@/src/components/Screen'
import { VisualMnemonicCard } from '@/src/components/mnemonic/VisualMnemonicCard'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import {
	ANALYTICS_EVENTS,
	buildLessonFunnelProps,
	trackAnalyticsEvent,
} from '@/src/analytics'
import {
	buildLessonAnswerFeedback,
	generateLessonSession,
	getCourseById,
	getLessonById,
	getSymbolById,
	isStarterLesson,
	lessonQuestionTotal,
	lessonSessionSeed,
	nextUnansweredQuestionIndex,
	resumeMatchesLesson,
	starterToneSymbolIds,
	type LessonQuestionResult,
} from '@/src/domain'
import { useAds } from '@/src/ads'
import { createSymbolPlaybackController } from '@/src/features/playback'
import { completeLessonAttempt } from '@/src/features/learning/completeLesson'
import {
	clearLessonResume,
	getLessonResume,
	saveLessonResume,
} from '@/src/features/learning/resume'
import type { RootStackParamList } from '@/src/navigation/types'
import {
	getLearningProgress,
	getUserPreferences,
	recordSymbolAttempt,
} from '@/src/storage'
import { spacing, typography, useTheme } from '@/src/theme'
import { localizedLessonTitle, useOptionalI18n } from '@/src/i18n'
import type { LessonResumeStage } from '@/src/types'
import { wallTimeMs } from '@/src/utils/clock'

type Props = NativeStackScreenProps<RootStackParamList, 'Lesson'>

type Stage = LessonResumeStage

export function LessonScreen ({ navigation }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const { setTrainingActive, setAudioActive } = useAds()
	const [loading, setLoading] = useState(true)
	const [stage, setStage] = useState<Stage>('intro')
	const [introIndex, setIntroIndex] = useState(0)
	const [activeElementIndex, setActiveElementIndex] = useState(-1)
	const [courseId, setCourseId] = useState<'ru-main' | 'latin-main'>('ru-main')
	const [lessonId, setLessonId] = useState('ru-lesson-1')
	const [questionIndex, setQuestionIndex] = useState(0)
	const [busy, setBusy] = useState(false)
	const [feedback, setFeedback] = useState<{
		selected: string | null
		correct: string
		isCorrect: boolean
	} | null>(null)
	const [results, setResults] = useState<LessonQuestionResult[]>([])
	const resultsRef = useRef<LessonQuestionResult[]>([])
	const prefsRef = useRef({
		targetWpm: 15,
		farnsworthMultiplier: 1.5,
		toneFrequencyHz: 600,
	})
	const playbackRef = useRef(createSymbolPlaybackController())
	const lessonStartedAtRef = useRef(wallTimeMs())
	const historyWrittenRef = useRef(false)
	const lessonFinishedRef = useRef(false)
	const quizStartedTrackedRef = useRef(false)
	const lessonMetaRef = useRef({
		lessonId: 'ru-lesson-1',
		courseId: 'ru-main' as 'ru-main' | 'latin-main',
	})

	useEffect(() => {
		resultsRef.current = results
	}, [results])

	const persistResume = async (next: {
		lessonId: string
		courseId: 'ru-main' | 'latin-main'
		stage: Stage
		introIndex: number
		questionIndex: number
		results: LessonQuestionResult[]
	}) => {
		await saveLessonResume({
			...next,
			startedAtMs: lessonStartedAtRef.current,
		})
	}

	useFocusEffect(
		useCallback(() => {
			let active = true
			// Block interstitial while a lesson is on screen.
			setTrainingActive(true)
			void (async () => {
				setLoading(true)
				const [progress, prefs, resume] = await Promise.all([
					getLearningProgress(),
					getUserPreferences(),
					getLessonResume(),
				])
				if (!active) {
					return
				}
				prefsRef.current = {
					targetWpm: prefs.targetWpm,
					farnsworthMultiplier: prefs.farnsworthMultiplier,
					toneFrequencyHz: prefs.toneFrequencyHz,
				}
				const nextCourseId = progress.currentCourseId as
					| 'ru-main'
					| 'latin-main'
				const nextLessonId = progress.currentLessonId
				const starter = isStarterLesson(nextLessonId)
				const canResume = resumeMatchesLesson(resume, nextLessonId)
				setCourseId(nextCourseId)
				setLessonId(nextLessonId)
				lessonMetaRef.current = {
					lessonId: nextLessonId,
					courseId: nextCourseId,
				}
				setFeedback(null)
				historyWrittenRef.current = false
				lessonFinishedRef.current = false
				quizStartedTrackedRef.current = false

				if (canResume && resume) {
					// Restore the unfinished lesson instead of restarting from the intro.
					const restoredLesson = getLessonById(nextLessonId)
					const totalQuestions = restoredLesson
						? lessonQuestionTotal(restoredLesson)
						: resume.questionIndex
					const restoredQuestionIndex = resume.stage === 'quiz'
						? nextUnansweredQuestionIndex(resume.results, totalQuestions)
						: resume.questionIndex
					setStage(resume.stage)
					setIntroIndex(resume.introIndex)
					setQuestionIndex(
						Math.min(
							restoredQuestionIndex,
							Math.max(totalQuestions - 1, 0),
						),
					)
					setResults(resume.results)
					resultsRef.current = resume.results
					lessonStartedAtRef.current = resume.startedAtMs || wallTimeMs()
					if (
						resume.stage === 'quiz' &&
						restoredQuestionIndex >= totalQuestions &&
						restoredLesson
					) {
						trackAnalyticsEvent(
							ANALYTICS_EVENTS.LESSON_RESUMED,
							buildLessonFunnelProps({
								courseId: nextCourseId,
								lessonId: nextLessonId,
								answeredCount: resume.results.length,
							}),
						)
						const { result } = await completeLessonAttempt({
							lessonId: restoredLesson.id,
							courseId: restoredLesson.courseId,
							results: resume.results,
							startedAtMs: resume.startedAtMs || wallTimeMs(),
							historyAlreadyWritten: historyWrittenRef.current,
						})
						historyWrittenRef.current = true
						lessonFinishedRef.current = true
						if (!active) {
							return
						}
						navigation.replace('LessonResult', {
							lessonId: result.lessonId,
							courseId: result.courseId,
							correct: result.correct,
							total: result.total,
							accuracyPercent: result.accuracyPercent,
							weakSymbolIds: result.weakSymbolIds,
							passed: result.passed,
						})
						return
					}
				} else {
					const initialStage: Stage = starter ? 'basics' : 'intro'
					setIntroIndex(0)
					setQuestionIndex(0)
					setResults([])
					resultsRef.current = []
					setStage(initialStage)
					lessonStartedAtRef.current = wallTimeMs()
					if (resume && resume.lessonId !== nextLessonId) {
						await clearLessonResume()
					}
					await saveLessonResume({
						lessonId: nextLessonId,
						courseId: nextCourseId,
						stage: initialStage,
						introIndex: 0,
						questionIndex: 0,
						results: [],
						startedAtMs: lessonStartedAtRef.current,
					})
				}

				setLoading(false)
				const funnelProps = buildLessonFunnelProps({
					courseId: nextCourseId,
					lessonId: nextLessonId,
					answeredCount: canResume && resume ? resume.results.length : 0,
				})
				if (canResume && resume) {
					trackAnalyticsEvent(ANALYTICS_EVENTS.LESSON_RESUMED, funnelProps)
					if (resume.stage === 'quiz') {
						quizStartedTrackedRef.current = true
						trackAnalyticsEvent(
							ANALYTICS_EVENTS.LESSON_QUIZ_STARTED,
							funnelProps,
						)
					}
				} else {
					// Existing event name stays stable for a newly started lesson.
					trackAnalyticsEvent(ANALYTICS_EVENTS.LESSON_STARTED, funnelProps)
				}
			})()
			return () => {
				active = false
				setTrainingActive(false)
				setAudioActive(false)
				void playbackRef.current.stop()
				if (!lessonFinishedRef.current) {
					trackAnalyticsEvent(
						ANALYTICS_EVENTS.LESSON_EXITED,
						buildLessonFunnelProps({
							courseId: lessonMetaRef.current.courseId,
							lessonId: lessonMetaRef.current.lessonId,
							answeredCount: resultsRef.current.length,
							result: 'incomplete',
						}),
					)
				}
			}
		}, [setAudioActive, setTrainingActive]),
	)

	const lesson = getLessonById(lessonId)
	const course = getCourseById(courseId)
	const session = useMemo(() => {
		if (!lesson) {
			return null
		}
		return generateLessonSession(
			lesson,
			lesson.reviewSymbolIds,
			lessonSessionSeed(lesson.id),
		)
	}, [lesson])

	const introSymbolId = lesson?.newSymbolIds[introIndex] ?? null
	const question = session?.questions[questionIndex]
	const starter = isStarterLesson(lessonId)

	const runSymbolPlayback = async (symbolId: string) => {
		const base = prefsRef.current
		await playbackRef.current.playSymbol(
			symbolId,
			{
				characterWpm: base.targetWpm,
				farnsworthMultiplier: base.farnsworthMultiplier,
				frequencyHz: base.toneFrequencyHz,
			},
			setActiveElementIndex,
		)
	}

	const finishLesson = async () => {
		if (!lesson || lessonFinishedRef.current) {
			return
		}
		const { result } = await completeLessonAttempt({
			lessonId: lesson.id,
			courseId: lesson.courseId,
			results: resultsRef.current,
			startedAtMs: lessonStartedAtRef.current,
			historyAlreadyWritten: historyWrittenRef.current,
		})
		historyWrittenRef.current = true
		lessonFinishedRef.current = true
		navigation.replace('LessonResult', {
			lessonId: result.lessonId,
			courseId: result.courseId,
			correct: result.correct,
			total: result.total,
			accuracyPercent: result.accuracyPercent,
			weakSymbolIds: result.weakSymbolIds,
			passed: result.passed,
		})
	}

	const submitAnswer = async (selectedSymbolId: string) => {
		if (!question || busy || feedback) {
			return
		}
		await playbackRef.current.stop()
		const isCorrect = selectedSymbolId === question.symbolId
		if (isCorrect) {
			void Haptics.selectionAsync()
		} else {
			void Haptics.notificationAsync(
				Haptics.NotificationFeedbackType.Warning,
			)
		}
		setFeedback({
			selected: selectedSymbolId,
			correct: question.symbolId,
			isCorrect,
		})
		const record = {
			questionId: question.id,
			expectedSymbolId: question.symbolId,
			selectedSymbolId,
			correct: isCorrect,
		}
		const nextResults = [...resultsRef.current, record]
		resultsRef.current = nextResults
		setResults(nextResults)
		await persistResume({
			lessonId,
			courseId,
			stage: 'quiz',
			introIndex,
			questionIndex,
			results: nextResults,
		})
		// One confirmed answer = one SymbolStats attempt (replay never reaches here).
		await recordSymbolAttempt({
			expectedSymbolId: question.symbolId,
			isCorrect,
			responseTimeMs: null,
			answerSymbolId: isCorrect ? undefined : selectedSymbolId,
		})
	}

	const goNextQuestion = async () => {
		setFeedback(null)
		setActiveElementIndex(-1)
		if (!session || !lesson) {
			return
		}
		const next = nextUnansweredQuestionIndex(
			resultsRef.current,
			session.questions.length,
		)
		if (next >= session.questions.length) {
			await finishLesson()
			return
		}
		setQuestionIndex(next)
		await persistResume({
			lessonId,
			courseId,
			stage: 'quiz',
			introIndex,
			questionIndex: next,
			results: resultsRef.current,
		})
	}

	if (loading || !course || !lesson || !session) {
		return (
			<Screen>
				<Text style={{ color: colors.textSecondary }}>
					{t('common.loadingLesson')}
				</Text>
			</Screen>
		)
	}

	if (stage === 'basics') {
		const tones = starterToneSymbolIds(courseId)
		return (
			<Screen>
				<Text style={[styles.stage, { color: colors.accent }]}>
					{t('lesson.startHere')}
				</Text>
				<Text style={[styles.title, { color: colors.textPrimary }]}>
					{t('lesson.dotDash')}
				</Text>
				<SurfaceCard style={styles.quizCard}>
					<Text style={[styles.body, { color: colors.textPrimary }]}>
						{t('lesson.introBody')}
					</Text>
					<Text style={[styles.body, { color: colors.textSecondary }]}>
						{t('lesson.introRhythm')}
					</Text>
					<Text style={[styles.body, { color: colors.textSecondary }]}>
						{t('lesson.introNext')}
					</Text>
				</SurfaceCard>
				<View style={styles.row}>
					<AppButton
						label={busy ? t('common.playing') : t('lesson.listenDot')}
						onPress={async () => {
							if (busy) {
								return
							}
							setBusy(true)
							try {
								await runSymbolPlayback(tones.dotSymbolId)
							} finally {
								setBusy(false)
							}
						}}
						disabled={busy}
						style={styles.flex}
					/>
					<AppButton
						label={busy ? t('common.playing') : t('lesson.listenDash')}
						variant="secondary"
						onPress={async () => {
							if (busy) {
								return
							}
							setBusy(true)
							try {
								await runSymbolPlayback(tones.dashSymbolId)
							} finally {
								setBusy(false)
							}
						}}
						disabled={busy}
						style={styles.flex}
					/>
				</View>
				<AppButton
					label={t('lesson.firstLetters')}
					onPress={() => {
						setStage('intro')
						trackAnalyticsEvent(
							ANALYTICS_EVENTS.LESSON_BASICS_COMPLETED,
							buildLessonFunnelProps({
								courseId,
								lessonId,
								answeredCount: 0,
							}),
						)
						void persistResume({
							lessonId,
							courseId,
							stage: 'intro',
							introIndex: 0,
							questionIndex: 0,
							results: [],
						})
					}}
					style={styles.primaryAction}
				/>
			</Screen>
		)
	}

	if (stage === 'intro' && introSymbolId) {
		const symbol = getSymbolById(introSymbolId)
		return (
			<Screen>
				<Text style={[styles.stage, { color: colors.accent }]}>
					{t('lesson.introStage')}
				</Text>
				<Text style={[styles.title, { color: colors.textPrimary }]}>
					{localizedLessonTitle(lesson, locale)}
				</Text>
				<Text style={[styles.body, { color: colors.textSecondary }]}>
					{starter
						? t('lesson.firstLetter', {
							index: introIndex + 1,
							total: lesson.newSymbolIds.length,
						})
						: t('lesson.newSymbol', {
							index: introIndex + 1,
							total: lesson.newSymbolIds.length,
						})}
				</Text>
				{symbol ? (
					<VisualMnemonicCard
						symbolId={symbol.id}
						activeElementIndex={activeElementIndex}
					/>
				) : null}
				<View style={styles.row}>
					<AppButton
						label={busy ? t('common.playing') : t('common.play')}
						onPress={async () => {
							if (busy || !symbol) {
								return
							}
							setBusy(true)
							try {
								await runSymbolPlayback(symbol.id)
							} finally {
								setBusy(false)
							}
						}}
						disabled={busy || !symbol}
						style={styles.flex}
						accessibilityLabel={t('lesson.listenSymbol')}
					/>
					<AppButton
						label={t('common.nextQuestion')}
						variant="secondary"
						onPress={() => {
							if (introIndex + 1 < lesson.newSymbolIds.length) {
								const nextIntro = introIndex + 1
								setIntroIndex(nextIntro)
								void persistResume({
									lessonId,
									courseId,
									stage: 'intro',
									introIndex: nextIntro,
									questionIndex: 0,
									results: [],
								})
							} else {
								setStage('quiz')
								if (!quizStartedTrackedRef.current) {
									quizStartedTrackedRef.current = true
									trackAnalyticsEvent(
										ANALYTICS_EVENTS.LESSON_QUIZ_STARTED,
										buildLessonFunnelProps({
											courseId,
											lessonId,
											answeredCount: resultsRef.current.length,
										}),
									)
								}
								void persistResume({
									lessonId,
									courseId,
									stage: 'quiz',
									introIndex,
									questionIndex: 0,
									results: resultsRef.current,
								})
							}
						}}
						style={styles.flex}
					/>
				</View>
			</Screen>
		)
	}

	const expected = question ? getSymbolById(question.symbolId) : null
	const answerCopy = feedback && expected
		? buildLessonAnswerFeedback({
			lessonId,
			isCorrect: feedback.isCorrect,
			expectedSymbolId: expected.id,
		})
		: null
	return (
		<Screen>
			<Text style={[styles.stage, { color: colors.accent }]}>
				{starter
					? t('nav.training')
					: question?.stage === 'recognition'
						? t('lesson.identify')
						: question?.stage === 'review'
							? t('lesson.consolidate')
							: t('lesson.check')}
			</Text>
			<Text style={[styles.title, { color: colors.textPrimary }]}>
				{t('lesson.questionOf', {
					index: questionIndex + 1,
					total: session.questions.length,
				})}
			</Text>
			<SurfaceCard style={styles.quizCard}>
				<Text style={[styles.body, { color: colors.textSecondary }]}>
					{t('lesson.chooseAfterListen')}
				</Text>
				<AppButton
					label={busy ? t('common.playing') : t('lesson.playButton')}
					onPress={async () => {
						if (!question || busy) {
							return
						}
						setBusy(true)
						try {
							await runSymbolPlayback(question.symbolId)
						} finally {
							setBusy(false)
						}
					}}
					disabled={busy}
					accessibilityLabel={t('lesson.listenQuestion')}
				/>
			</SurfaceCard>

			<View style={styles.options}>
				{question?.optionSymbolIds.map((optionId) => {
					const symbol = getSymbolById(optionId)
					if (!symbol) {
						return null
					}
					const isSelected = feedback?.selected === optionId
					const isCorrect = feedback?.correct === optionId
					return (
						<AppButton
							key={optionId}
							label={`${symbol.character}${isCorrect ? ' ✓' : ''}${isSelected && !isCorrect ? ' ✕' : ''}`}
							variant={isCorrect ? 'primary' : 'secondary'}
							onPress={() => {
								void submitAnswer(optionId)
							}}
							disabled={feedback != null}
							accessibilityLabel={t('lesson.answer', {
								symbol: symbol.character,
							})}
							style={styles.option}
						/>
					)
				})}
			</View>

			{feedback && expected && answerCopy ? (
				<SurfaceCard>
					<Text style={[styles.body, { color: colors.textPrimary }]}>
						{feedback.isCorrect
							? starter
								? t('lesson.starterCorrect', {
									symbol: expected.character,
								})
								: t('lesson.correct')
							: t('lesson.almost', { symbol: expected.character })}
					</Text>
					{answerCopy.detail ? (
						<Text style={[styles.body, { color: colors.textSecondary }]}>
							{feedback.isCorrect
								? t('lesson.rhythm', {
									rhythm: expected
										? expected.code
											.map((el) =>
												el === 'dot' ? t('dot.word') : t('dash.word'),
											)
											.join(' ')
										: '',
								})
								: answerCopy.detail?.startsWith('Слушай ритм')
									? t('lesson.listenRhythm', {
										rhythm: expected
											? expected.code
												.map((el) =>
													el === 'dot' ? t('dot.word') : t('dash.word'),
												)
												.join(' ')
											: '',
									})
									: t('lesson.listenCompare')}
						</Text>
					) : null}
					{!feedback.isCorrect ? (
						<VisualMnemonicCard symbolId={expected.id} />
					) : null}
					<View style={styles.row}>
						<AppButton
							label={t('lesson.listenAgain')}
							variant="secondary"
							onPress={() => {
								void runSymbolPlayback(expected.id)
							}}
							style={styles.flex}
						/>
						<AppButton
							label={t('lesson.nextQuestion')}
							onPress={() => {
								void goNextQuestion()
							}}
							style={styles.flex}
						/>
					</View>
				</SurfaceCard>
			) : null}
		</Screen>
	)
}

const styles = StyleSheet.create({
	stage: {
		...typography.label,
		marginBottom: spacing.xs,
	},
	title: {
		...typography.title,
		marginBottom: spacing.xs,
	},
	body: {
		...typography.body,
	},
	row: {
		flexDirection: 'row',
		gap: spacing.sm,
		marginTop: spacing.md,
	},
	flex: {
		flex: 1,
	},
	quizCard: {
		gap: spacing.sm,
		marginBottom: spacing.md,
	},
	options: {
		gap: spacing.sm,
		marginBottom: spacing.md,
	},
	option: {
		alignSelf: 'stretch',
	},
	primaryAction: {
		alignSelf: 'stretch',
		marginTop: spacing.md,
	},
})
