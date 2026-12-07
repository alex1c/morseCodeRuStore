/**
 * Home — primary product surface (Phase 8 UX order).
 */

import { StyleSheet, Text, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useState } from 'react'

import {
	ANALYTICS_EVENTS,
	trackAnalyticsEvent,
} from '@/src/analytics'
import { BannerAdSlot, useAds, useRunAfterInterstitial } from '@/src/ads'
import { Screen } from '@/src/components/Screen'
import {
	AppButton,
	ModeCard,
	SecondaryLink,
	SurfaceCard,
} from '@/src/components/ui'
import type { RootStackParamList } from '@/src/navigation/types'
import {
	DAILY_STATUS_DONE_TODAY,
	DAILY_STATUS_NOT_STARTED,
	STREAK_AT_RISK_MESSAGE,
	WEEKDAY_LABELS_RU,
	addLocalDays,
	buildAdaptiveSessionPool,
	computeStreakState,
	countCompletedCourseLessons,
	getSymbolById,
	getLessonById,
	homeLearningCtaLabel,
	hasEnoughAdaptiveData,
	listWeakForDisplay,
	listMasteryForAlphabet,
	localWeekdayIndex,
	selectWeakSymbolPool,
	toLocalDateKey,
	type DailyPlan,
	type DailyState,
	type StreakState,
} from '@/src/domain'
import { buildDailyLaunch, rememberStartedDailyPlan } from '@/src/features/daily'
import { ensureCourseDefaults } from '@/src/features/learning/progress'
import {
	adaptiveLaunchCooldown,
	buildReceiveLaunch,
	type ReceiveSettings,
} from '@/src/features/receive'
import { useAppBootstrap } from '@/src/features/bootstrap/AppBootstrap'
import {
	getDailyState,
	getReceiveSettings,
	getSymbolStatsMap,
	getTransmitSettings,
} from '@/src/storage'
import { wallTimeMs } from '@/src/utils/clock'
import { spacing, typography, useTheme } from '@/src/theme'
import {
	displayedAppName,
	localizedDailyMixSummary,
	localizedLessonTitle,
	useOptionalI18n,
} from '@/src/i18n'
import type { SymbolStatsMap } from '@/src/types'

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>

export function HomeScreen ({ navigation }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const { preferences } = useAppBootstrap()
	const { markMainReached } = useAds()
	const runAfterAd = useRunAfterInterstitial()

	useFocusEffect(
		useCallback(() => {
			void markMainReached()
		}, [markMainReached]),
	)

	const goCalm = useCallback(
		(route: keyof RootStackParamList) => {
			runAfterAd('launch_threshold', () => {
				navigation.navigate(route as never)
			})
		},
		[navigation, runAfterAd],
	)
	const [lessonTitle, setLessonTitle] = useState(t('home.lessonFallback'))
	const [knownCount, setKnownCount] = useState(0)
	const [hasStarted, setHasStarted] = useState(false)
	const [hasLessonResume, setHasLessonResume] = useState(false)
	const [receiveSubtitle, setReceiveSubtitle] = useState(
		t('home.receiveSubtitle', { length: '20', wpm: 12 }),
	)
	const [transmitSubtitle, setTransmitSubtitle] = useState(
		t('home.transmitFallback'),
	)
	const [weakPreview, setWeakPreview] = useState<string[]>([])
	const [canTrainWeak, setCanTrainWeak] = useState(false)
	const [homeAlphabet, setHomeAlphabet] = useState<'RU' | 'LATIN'>('RU')
	const [statsMap, setStatsMap] = useState<SymbolStatsMap>({})
	const [knownIds, setKnownIds] = useState<string[]>([])
	const [receiveBase, setReceiveBase] = useState<Partial<ReceiveSettings>>({})
	const [dailyState, setDailyState] = useState<DailyState | null>(null)
	const [streak, setStreak] = useState<StreakState | null>(null)
	const [dailyPlan, setDailyPlan] = useState<DailyPlan | null>(null)
	const [completedLessonCount, setCompletedLessonCount] = useState(0)
	const [startedDailyPlan, setStartedDailyPlan] = useState<DailyPlan | null>(
		null,
	)

	useFocusEffect(
		useCallback(() => {
			let active = true
			void (async () => {
				const [progress, receive, stats, transmit, daily] =
					await Promise.all([
						ensureCourseDefaults(preferences.selectedAlphabet),
						getReceiveSettings(),
						getSymbolStatsMap(),
						getTransmitSettings(),
						getDailyState(),
					])
				const lesson = getLessonById(progress.currentLessonId)
				if (!active) {
					return
				}
				const alphabet =
					preferences.selectedAlphabet === 'LATIN'
						? 'LATIN'
						: preferences.selectedAlphabet === 'RU'
							? 'RU'
							: receive.alphabet
				setLessonTitle(
					lesson
						? localizedLessonTitle(lesson, locale)
						: t('home.lessonFallback'),
				)
				setKnownCount(progress.knownSymbolIds.length)
				setHasStarted(progress.completedLessonIds.length > 0)
				setHasLessonResume(Boolean(progress.lessonResume?.lessonId))
				setKnownIds(progress.knownSymbolIds)
				setStatsMap(stats)
				setHomeAlphabet(alphabet)
				setReceiveBase(receive)
				setDailyState(daily)
				const nextStreak = computeStreakState(daily.completedDates)
				setStreak(nextStreak)
				const nextCompletedCount = countCompletedCourseLessons(
					progress.currentCourseId,
					progress.completedLessonIds,
				)
				setCompletedLessonCount(nextCompletedCount)
				setStartedDailyPlan(daily.startedPlan ?? null)
				const launchPreview = buildDailyLaunch({
					alphabet,
					knownSymbolIds: progress.knownSymbolIds,
					statsMap: stats,
					receiveBase: receive,
					completedLessonCount: nextCompletedCount,
					startedPlan: daily.startedPlan,
				})
				setDailyPlan(launchPreview.plan)
				const lengthLabel =
					receive.sessionLength === 'infinite'
						? '∞'
						: String(receive.sessionLength)
				setReceiveSubtitle(
					t('home.receiveSubtitle', {
						length: lengthLabel,
						wpm: receive.characterWpm,
					}),
				)
				setTransmitSubtitle(
					t('home.transmitSubtitle', {
						count: transmit.sessionLength,
						wpm: transmit.characterWpm,
					}),
				)
				const enough = hasEnoughAdaptiveData(stats, alphabet)
				setCanTrainWeak(enough)
				if (enough) {
					const mastery = listMasteryForAlphabet(stats, alphabet)
					const weak = listWeakForDisplay(mastery, 3)
					setWeakPreview(
						weak
							.map((item) => getSymbolById(item.symbolId)?.character)
							.filter((ch): ch is string => Boolean(ch)),
					)
				} else {
					setWeakPreview([])
				}
			})()
			return () => {
				active = false
			}
		}, [preferences.selectedAlphabet]),
	)

	const startWeakHome = () => {
		const pool = selectWeakSymbolPool({
			statsMap,
			alphabet: homeAlphabet,
			knownSymbolIds: knownIds,
		})
		if (!pool.hasEnoughData) {
			navigation.navigate('Errors')
			return
		}
		const plan = buildAdaptiveSessionPool({
			statsMap,
			alphabet: homeAlphabet,
			knownSymbolIds: knownIds,
		})
		const launch = buildReceiveLaunch({
			alphabet: homeAlphabet,
			symbolPool:
				pool.symbolIds.length > 0 ? pool.symbolIds : plan.symbolIds,
			weights: plan.weights,
			sessionLength: 20,
			baseSettings: { ...receiveBase, symbolPreset: 'weak' },
			cooldownN: adaptiveLaunchCooldown(),
		})
		// Privacy-safe: no weak symbol list in the payload.
		trackAnalyticsEvent(ANALYTICS_EVENTS.WEAK_TRAINING_STARTED)
		navigation.navigate('ReceiveSession', {
			...launch,
			sessionSource: 'receive',
			sessionStartedAtMs: wallTimeMs(),
		})
	}

	const startDaily = () => {
		void (async () => {
			const launch = buildDailyLaunch({
				alphabet: homeAlphabet,
				knownSymbolIds: knownIds,
				statsMap,
				receiveBase,
				completedLessonCount,
				startedPlan: startedDailyPlan,
			})
			// Persist the first plan of the day before the session opens.
			await rememberStartedDailyPlan(launch.plan)
			setStartedDailyPlan(launch.plan)
			trackAnalyticsEvent(ANALYTICS_EVENTS.DAILY_STARTED)
			navigation.navigate('ReceiveSession', {
				settings: launch.settings,
				symbolPool: launch.symbolPool,
				seed: launch.seed,
				weights: launch.weights,
				prebuiltQuestions: launch.prebuiltQuestions,
				sessionSource: 'daily',
				sessionStartedAtMs: launch.sessionStartedAtMs,
				planMeta: launch.planMeta,
			})
		})()
	}

	const completedToday = streak?.completedToday === true
	const last = dailyState?.lastCompletion
	const todayKey = toLocalDateKey()
	const weekStart = addLocalDays(todayKey, -localWeekdayIndex(todayKey))
	const completedSet = new Set(dailyState?.completedDates ?? [])
	const weekdayKeys = [
		'weekday.mon',
		'weekday.tue',
		'weekday.wed',
		'weekday.thu',
		'weekday.fri',
		'weekday.sat',
		'weekday.sun',
	] as const
	const weekStrip = weekdayKeys.map((weekdayKey, index) => {
		const label = t(weekdayKey)
		const key = addLocalDays(weekStart, index)
		const isFuture = key > todayKey
		const done = completedSet.has(key)
		return {
			label,
			key,
			mark: isFuture ? '—' : done ? '✓' : '○',
			isToday: key === todayKey,
		}
	})
	const streakLabel = t('home.streak', { count: streak?.current ?? 0 })
	const dailyItemCount = dailyPlan?.totalItems ?? 0
	const dailyEstimate =
		dailyPlan?.estimateLabel === '≈ 2 минуты'
			? t('daily.estimate2')
			: dailyPlan?.estimateLabel === '≈ 3 минуты'
				? t('daily.estimate3')
				: t('daily.estimate5')
	const dailyStatus = completedToday
		? t('daily.doneToday')
		: t('daily.notStarted')
	const streakRiskMessage =
		streak?.status === 'at-risk' ? t('daily.streakRisk') : null
	const learningCta =
		homeLearningCtaLabel({
			completedLessonCount: hasStarted ? 1 : 0,
			hasLessonResume,
		}) === 'Продолжить обучение'
			? t('home.learning.continue')
			: t('home.learning.start')

	return (
		<Screen
			contentStyle={styles.content}
			footer={<BannerAdSlot placement="home" />}
			includeBottomSafeArea={false}
		>
			<View style={styles.hero}>
				<Text style={[styles.appName, { color: colors.textPrimary }]}>
					{displayedAppName(locale)}
				</Text>
				<Text
					style={[styles.tagline, { color: colors.textSecondary }]}
				>
					{t('home.tagline')}
				</Text>
			</View>

			{/* 1. Continue learning */}
			<SurfaceCard style={styles.continueCard}>
				<Text
					style={[styles.continueEyebrow, { color: colors.accent }]}
				>
					{learningCta}
				</Text>
				<Text
					style={[styles.continueTitle, { color: colors.textPrimary }]}
				>
					{lessonTitle}
				</Text>
				<Text
					style={[
						styles.continueSubtitle,
						{ color: colors.textSecondary },
					]}
				>
					{t('home.knownLine', { count: knownCount })}
				</Text>
				<AppButton
					label={learningCta}
					onPress={() => navigation.navigate('Lesson')}
					style={styles.continueButton}
					accessibilityLabel={learningCta}
				/>
			</SurfaceCard>

			{/* 2. Daily card */}
			<SurfaceCard style={styles.continueCard}>
				{completedToday && last ? (
					<>
						<Text
							style={[styles.continueEyebrow, { color: colors.accent }]}
						>
							{t('home.doneToday')}
						</Text>
						<Text
							style={[styles.continueTitle, { color: colors.textPrimary }]}
						>
							{last.itemsCorrect} / {last.itemsTotal}
						</Text>
						<Text
							style={[
								styles.continueSubtitle,
								{ color: colors.textSecondary },
							]}
						>
							{t('home.tasks', { count: dailyItemCount, estimate: dailyEstimate })} · {dailyStatus}
						</Text>
						<Text
							style={[
								styles.continueSubtitle,
								{ color: colors.textSecondary },
							]}
						>
							{last.characterAccuracyPercent == null
								? `${Math.round(
									(last.itemsCorrect /
										Math.max(last.itemsTotal, 1)) *
										100,
								)}%`
								: `${last.characterAccuracyPercent}%`}
							{' · '}
							{localizedDailyMixSummary(dailyPlan, locale)}
						</Text>
						<Text
							style={[styles.streakLine, { color: colors.primary }]}
							accessibilityLabel={streakLabel}
						>
							{streakLabel}
						</Text>
						<View style={styles.weekRow}>
							{weekStrip.map((day) => (
								<View key={day.key} style={styles.weekCell}>
									<Text
										style={[
											styles.weekLabel,
											{
												color: day.isToday
													? colors.primary
													: colors.textTertiary,
											},
										]}
									>
										{day.label}
										{day.mark}
									</Text>
								</View>
							))}
						</View>
						<AppButton
							label={t('common.retry')}
							onPress={startDaily}
							style={styles.continueButton}
						/>
					</>
				) : (
					<>
						<Text
							style={[styles.continueEyebrow, { color: colors.accent }]}
						>
							{t('home.daily')}
						</Text>
						<Text
							style={[styles.continueTitle, { color: colors.textPrimary }]}
						>
							{t('home.tasks', { count: dailyItemCount, estimate: dailyEstimate })}
						</Text>
						<Text
							style={[
								styles.continueSubtitle,
								{ color: colors.textSecondary },
							]}
						>
							{dailyStatus}
							{' · '}
							{localizedDailyMixSummary(dailyPlan, locale)}
						</Text>
						{streakRiskMessage ? (
							<Text
								style={[
									styles.continueSubtitle,
									{ color: colors.textPrimary },
								]}
							>
								{streakRiskMessage}
							</Text>
						) : null}
						<Text
							style={[styles.streakLine, { color: colors.primary }]}
							accessibilityLabel={streakLabel}
						>
							{streakLabel}
						</Text>
						<View style={styles.weekRow}>
							{weekStrip.map((day) => (
								<View key={day.key} style={styles.weekCell}>
									<Text
										style={[
											styles.weekLabel,
											{
												color: day.isToday
													? colors.primary
													: colors.textTertiary,
											},
										]}
									>
										{day.label}
										{day.mark}
									</Text>
								</View>
							))}
						</View>
						<AppButton
							label={t('common.start')}
							onPress={startDaily}
							style={styles.continueButton}
						/>
					</>
				)}
			</SurfaceCard>

			{/* 3. Quick Practice (promoted) */}
			<SurfaceCard style={styles.continueCard}>
				<Text
					style={[styles.continueEyebrow, { color: colors.accent }]}
				>
					{t('quick.title')}
				</Text>
				<Text
					style={[
						styles.continueSubtitle,
						{ color: colors.textSecondary },
					]}
				>
					{t('home.quickHint')}
				</Text>
				<AppButton
					label={t('common.start')}
					variant="secondary"
					onPress={() => navigation.navigate('QuickPractice')}
					style={styles.continueButton}
				/>
			</SurfaceCard>

			{/* 4. Receive / Transmit */}
			<Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
				{t('home.modes')}
			</Text>
			<View style={styles.modeGrid}>
				<ModeCard
					title={t('nav.receive')}
					subtitle={receiveSubtitle}
					onPress={() => navigation.navigate('Receive')}
				/>
				<ModeCard
					title={t('nav.transmit')}
					subtitle={transmitSubtitle}
					onPress={() => navigation.navigate('Transmit')}
				/>
			</View>

			{/* 5. Need to repeat (weak) */}
			{canTrainWeak && weakPreview.length > 0 ? (
				<SurfaceCard style={[styles.continueCard, styles.weakCard]}>
					<Text
						style={[styles.continueEyebrow, { color: colors.accent }]}
					>
						{t('home.needRepeat')}
					</Text>
					<Text
						style={[styles.continueTitle, { color: colors.textPrimary }]}
					>
						{weakPreview.join(' · ')}
					</Text>
					<AppButton
						label={t('errors.train')}
						onPress={startWeakHome}
						style={styles.continueButton}
					/>
				</SurfaceCard>
			) : null}

			{/* 6. Secondary nav */}
			<Text
				style={[
					styles.sectionLabel,
					styles.secondarySection,
					{ color: colors.textSecondary },
				]}
			>
				{t('home.more')}
			</Text>
			<SurfaceCard style={styles.secondaryCard}>
				<SecondaryLink
					label={t('nav.koch')}
					onPress={() => goCalm('Koch')}
				/>
				<SecondaryLink
					label={t('nav.errors')}
					onPress={() => goCalm('Errors')}
				/>
				<SecondaryLink
					label={t('nav.course')}
					onPress={() => goCalm('Course')}
				/>
				<SecondaryLink
					label={t('nav.stats')}
					onPress={() => goCalm('Stats')}
				/>
				<SecondaryLink
					label={t('nav.translator')}
					onPress={() => goCalm('Translator')}
				/>
				<SecondaryLink
					label={t('nav.reference')}
					onPress={() => goCalm('Reference')}
				/>
				<SecondaryLink
					label={t('nav.learning')}
					onPress={() => goCalm('Learning')}
				/>
				<SecondaryLink
					label={t('nav.settings')}
					onPress={() => goCalm('Settings')}
				/>
			</SurfaceCard>
		</Screen>
	)
}

const styles = StyleSheet.create({
	content: {
		paddingBottom: spacing.xxl,
	},
	hero: {
		marginBottom: spacing.lg,
	},
	appName: {
		...typography.display,
		marginBottom: spacing.xs,
	},
	tagline: {
		...typography.body,
	},
	continueCard: {
		marginBottom: spacing.lg,
	},
	weakCard: {
		marginTop: spacing.lg,
	},
	continueEyebrow: {
		...typography.label,
		textTransform: 'uppercase',
		letterSpacing: 0.6,
		marginBottom: spacing.xs,
	},
	continueTitle: {
		...typography.title,
		marginBottom: spacing.xs,
	},
	continueSubtitle: {
		...typography.caption,
		marginBottom: spacing.sm,
	},
	streakLine: {
		...typography.bodyStrong,
		marginBottom: spacing.sm,
	},
	continueButton: {
		alignSelf: 'stretch',
		marginTop: spacing.sm,
	},
	weekRow: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		marginBottom: spacing.xs,
	},
	weekCell: {
		alignItems: 'center',
	},
	weekLabel: {
		...typography.label,
	},
	sectionLabel: {
		...typography.label,
		textTransform: 'uppercase',
		letterSpacing: 0.5,
		marginBottom: spacing.sm,
	},
	modeGrid: {
		flexDirection: 'row',
		gap: spacing.sm,
	},
	secondarySection: {
		marginTop: spacing.xl,
	},
	secondaryCard: {
		paddingVertical: spacing.xs,
		paddingHorizontal: spacing.sm,
	},
})
