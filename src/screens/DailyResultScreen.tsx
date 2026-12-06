/**
 * Daily training result — educational tone (Phase 8 §27).
 */

import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

import {
	ANALYTICS_EVENTS,
	accuracyBucket,
	mapAlphabet,
	trackAnalyticsEvent,
} from '@/src/analytics'
import { Screen } from '@/src/components/Screen'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import {
	buildAdaptiveSessionPool,
	countCompletedCourseLessons,
	getSymbolById,
	selectWeakSymbolPool,
} from '@/src/domain'
import { BannerAdSlot, useRunAfterInterstitial } from '@/src/ads'
import { buildDailyLaunch, rememberStartedDailyPlan } from '@/src/features/daily'
import {
	adaptiveLaunchCooldown,
	buildReceiveLaunch,
} from '@/src/features/receive'
import { useAppBootstrap } from '@/src/features/bootstrap/AppBootstrap'
import type { RootStackParamList } from '@/src/navigation/types'
import {
	getDailyState,
	getLearningProgress,
	getReceiveSettings,
	getSymbolStatsMap,
} from '@/src/storage'
import { wallTimeMs } from '@/src/utils/clock'
import { spacing, typography, useTheme } from '@/src/theme'
import { useOptionalI18n } from '@/src/i18n'

type Props = NativeStackScreenProps<RootStackParamList, 'DailyResult'>

function formatDuration (
	ms: number,
	t: (key: 'stats.minutes', params?: { value: number }) => string,
): string {
	const minutes = Math.max(1, Math.round(ms / 60_000))
	return t('stats.minutes', { value: minutes })
}

export function DailyResultScreen ({ navigation, route }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const { preferences } = useAppBootstrap()
	const runAfterAd = useRunAfterInterstitial()
	const { result, settings, durationMs, streak, planMixSummary } =
		route.params

	// DailyResult only appears after a finished daily — fire completion once.
	useEffect(() => {
		trackAnalyticsEvent(ANALYTICS_EVENTS.DAILY_COMPLETED, {
			alphabet: mapAlphabet(settings.alphabet),
			accuracy_bucket: accuracyBucket(result.accuracyPercent),
		})
	}, [result.accuracyPercent, settings.alphabet])

	const strong = result.strongSymbolIds
		.map((id) => getSymbolById(id)?.character ?? '?')
		.join(', ')
	const review = result.errorCounts
		.slice(0, 5)
		.map((item) => getSymbolById(item.symbolId)?.character ?? '?')
		.join(', ')

	const restartDaily = async () => {
		const [stats, progress, receive, daily] = await Promise.all([
			getSymbolStatsMap(),
			getLearningProgress(),
			getReceiveSettings(),
			getDailyState(),
		])
		const alphabet =
			preferences.selectedAlphabet === 'LATIN'
				? 'LATIN'
				: preferences.selectedAlphabet === 'RU'
					? 'RU'
					: settings.alphabet
		const launch = buildDailyLaunch({
			alphabet,
			knownSymbolIds: progress.knownSymbolIds,
			statsMap: stats,
			receiveBase: receive,
			completedLessonCount: countCompletedCourseLessons(
				progress.currentCourseId,
				progress.completedLessonIds,
			),
			startedPlan: daily.startedPlan,
		})
		await rememberStartedDailyPlan(launch.plan)
		trackAnalyticsEvent(ANALYTICS_EVENTS.DAILY_STARTED)
		navigation.replace('ReceiveSession', {
			settings: launch.settings,
			symbolPool: launch.symbolPool,
			seed: launch.seed,
			weights: launch.weights,
			prebuiltQuestions: launch.prebuiltQuestions,
			sessionSource: 'daily',
			sessionStartedAtMs: launch.sessionStartedAtMs,
			planMeta: launch.planMeta,
		})
	}

	const trainWeak = async () => {
		const [stats, progress, receive] = await Promise.all([
			getSymbolStatsMap(),
			getLearningProgress(),
			getReceiveSettings(),
		])
		const alphabet = settings.alphabet
		const pool = selectWeakSymbolPool({
			statsMap: stats,
			alphabet,
			knownSymbolIds: progress.knownSymbolIds,
		})
		if (!pool.hasEnoughData) {
			navigation.navigate('Errors')
			return
		}
		const plan = buildAdaptiveSessionPool({
			statsMap: stats,
			alphabet,
			knownSymbolIds: progress.knownSymbolIds,
		})
		const launch = buildReceiveLaunch({
			alphabet,
			symbolPool:
				pool.symbolIds.length > 0 ? pool.symbolIds : plan.symbolIds,
			weights: plan.weights,
			sessionLength: 20,
			baseSettings: { ...receive, symbolPreset: 'weak' },
			cooldownN: adaptiveLaunchCooldown(),
		})
		trackAnalyticsEvent(ANALYTICS_EVENTS.WEAK_TRAINING_STARTED)
		navigation.replace('ReceiveSession', {
			...launch,
			sessionSource: 'receive',
			sessionStartedAtMs: wallTimeMs(),
		})
	}

	return (
		<Screen footer={<BannerAdSlot placement="daily_result" />} includeBottomSafeArea={false}>
			<Text style={[styles.title, { color: colors.textPrimary }]}>
				{t('daily.finished')}
			</Text>
			<Text style={[styles.mix, { color: colors.textSecondary }]}>
				{planMixSummary}
			</Text>

			<SurfaceCard style={styles.card}>
				<Text style={[styles.score, { color: colors.textPrimary }]}>
					{result.correct} / {result.total}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('daily.charAccuracy', {
						value: result.characterAccuracyPercent,
					})}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{formatDuration(durationMs, t)}
				</Text>
				{strong ? (
					<Text style={[styles.meta, { color: colors.textSecondary }]}>
						{t('daily.bestToday')}{'\n'}
						{strong}
					</Text>
				) : null}
				{review ? (
					<Text style={[styles.meta, { color: colors.textSecondary }]}>
						{t('daily.retryTomorrow')}{'\n'}
						{review}
					</Text>
				) : null}
				<Text
					style={[styles.streak, { color: colors.primary }]}
					accessibilityLabel={t('stats.streakA11y', { count: streak.current })}
				>
					🔥 {t('home.streak', { count: streak.current })}{' '}
					{streak.current === 1 ? t('stats.day.one') : t('stats.day.many')}
				</Text>
				{streak.best > 0 ? (
					<Text style={[styles.meta, { color: colors.textTertiary }]}>
						{t('stats.bestStreak', { count: streak.best })}
					</Text>
				) : null}
			</SurfaceCard>

			<View style={styles.actions}>
				<AppButton
					label={t('result.retryPractice')}
					onPress={() => {
						runAfterAd('daily_result_continue', () => {
							void restartDaily()
						})
					}}
				/>
				<AppButton
					label={t('errors.train')}
					variant="secondary"
					onPress={() => {
						runAfterAd('result_mode_switch', () => {
							void trainWeak()
						})
					}}
				/>
				<AppButton
					label={t('result.homeShort')}
					variant="secondary"
					onPress={() => {
						// Daily is no longer unconditionally excluded (Phase R1).
						runAfterAd('daily_result_continue', () => {
							navigation.navigate('Home')
						})
					}}
				/>
			</View>
		</Screen>
	)
}

const styles = StyleSheet.create({
	title: {
		...typography.title,
		marginBottom: spacing.xs,
	},
	mix: {
		...typography.caption,
		marginBottom: spacing.md,
	},
	card: {
		gap: spacing.xs,
	},
	score: {
		fontSize: 34,
		lineHeight: 40,
		fontWeight: '700',
	},
	meta: {
		...typography.caption,
	},
	streak: {
		...typography.subtitle,
		marginTop: spacing.sm,
	},
	actions: {
		marginTop: spacing.lg,
		gap: spacing.sm,
	},
})
