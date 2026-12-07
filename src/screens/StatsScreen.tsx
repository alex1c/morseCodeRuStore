/**
 * Stats — today, streak, course, accuracy chart, weak, recent sessions.
 */

import { useCallback, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useFocusEffect } from '@react-navigation/native'

import { Screen } from '@/src/components/Screen'
import { AccuracyChart } from '@/src/components/stats/AccuracyChart'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import { BannerAdSlot } from '@/src/ads'
import {
	addLocalDays,
	aggregateRange,
	aggregateToday,
	computeStreakState,
	getCourseById,
	getLessonById,
	getSymbolById,
	latestSessions,
	listMasteryForAlphabet,
	listRussianLetters,
	listLatinLetters,
	listWeakForDisplay,
	localWeekdayIndex,
	toLocalDateKey,
	type SessionSummary,
	type StreakState,
	type TrainingDayAggregate,
} from '@/src/domain'
import { useAppBootstrap } from '@/src/features/bootstrap/AppBootstrap'
import { ensureCourseDefaults } from '@/src/features/learning/progress'
import type { RootStackParamList } from '@/src/navigation/types'
import {
	getDailyState,
	getSessionHistory,
	getSymbolStatsMap,
} from '@/src/storage'
import { spacing, typography, useTheme } from '@/src/theme'
import {
	localizedCourseTitle,
	localizedLessonTitle,
	useOptionalI18n,
	type AppLocale,
} from '@/src/i18n'
import type { LearningProgress, SymbolStatsMap } from '@/src/types'

type Props = NativeStackScreenProps<RootStackParamList, 'Stats'>

type RangeDays = 7 | 30
type SkillTab = 'receive' | 'transmit'

function formatMinutes (
	ms: number,
	t: (key: 'stats.zeroMinutes' | 'stats.minutes', params?: { value: number }) => string,
): string {
	if (ms <= 0) {
		return t('stats.zeroMinutes')
	}
	const minutes = Math.max(1, Math.round(ms / 60_000))
	return t('stats.minutes', { value: minutes })
}

function formatSessionWhen (
	iso: string,
	todayKey: string,
	t: (key: 'stats.todayAt' | 'stats.yesterdayAt', params?: { time: string }) => string,
): string {
	const local = toLocalDateKey(new Date(iso))
	const time = new Date(iso)
	const hh = String(time.getHours()).padStart(2, '0')
	const mm = String(time.getMinutes()).padStart(2, '0')
	const clock = `${hh}:${mm}`
	if (local === todayKey) {
		return t('stats.todayAt', { time: clock })
	}
	if (local === addLocalDays(todayKey, -1)) {
		return t('stats.yesterdayAt', { time: clock })
	}
	return `${local} ${clock}`
}

function sourceLabel (
	session: SessionSummary,
	t: ReturnType<typeof useOptionalI18n>['t'],
	locale: AppLocale,
): string {
	switch (session.source) {
		case 'lesson': {
			const lesson = session.lessonId ? getLessonById(session.lessonId) : undefined
			return lesson ? localizedLessonTitle(lesson, locale) : t('nav.lesson')
		}
		case 'daily':
			return t('nav.daily')
		case 'quick':
			return t('nav.quick')
		case 'transmit':
			return t('nav.transmit')
		case 'receive':
		default: {
			const kind = session.contentKind
			if (kind === 'word') {
				return t('stats.receiveWords')
			}
			if (kind === 'group') {
				return t('stats.receiveGroups')
			}
			if (kind === 'phrase') {
				return t('stats.receivePhrases')
			}
			if (kind === 'digits') {
				return t('stats.receiveDigits')
			}
			return t('stats.receive')
		}
	}
}

function sessionScoreLine (
	session: SessionSummary,
	t: ReturnType<typeof useOptionalI18n>['t'],
): string {
	if (session.source === 'transmit') {
		return `${session.correctItems}/${session.itemCount} · ${session.itemAccuracyPercent}%`
	}
	if (
		session.characterAccuracyPercent != null &&
		session.characterTotal != null &&
		session.characterTotal > 0
	) {
		return t('stats.byCharacters', {
			correct: session.correctItems,
			total: session.itemCount,
			accuracy: session.characterAccuracyPercent,
		})
	}
	return `${session.correctItems}/${session.itemCount} · ${session.itemAccuracyPercent}%`
}

function letterTotalForCourse (courseId: 'ru-main' | 'latin-main'): number {
	return courseId === 'ru-main'
		? listRussianLetters().length
		: listLatinLetters().length
}

function knownLettersForCourse (
	knownSymbolIds: string[],
	courseId: 'ru-main' | 'latin-main',
): number {
	const family = courseId === 'ru-main' ? 'RU' : 'LATIN'
	return knownSymbolIds.filter((id) => {
		const symbol = getSymbolById(id)
		return symbol?.family === family && symbol.category === 'letter'
	}).length
}

export function StatsScreen ({ navigation }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const { preferences } = useAppBootstrap()
	const [sessions, setSessions] = useState<SessionSummary[]>([])
	const [streak, setStreak] = useState<StreakState | null>(null)
	const [progress, setProgress] = useState<LearningProgress | null>(null)
	const [statsMap, setStatsMap] = useState<SymbolStatsMap>({})
	const [dailyDates, setDailyDates] = useState<string[]>([])
	const [rangeDays, setRangeDays] = useState<RangeDays>(7)
	const [skill, setSkill] = useState<SkillTab>('receive')
	const [loaded, setLoaded] = useState(false)

	useFocusEffect(
		useCallback(() => {
			let active = true
			void (async () => {
				const [history, daily, prog, stats] = await Promise.all([
					getSessionHistory(),
					getDailyState(),
					ensureCourseDefaults(preferences.selectedAlphabet),
					getSymbolStatsMap(),
				])
				if (!active) {
					return
				}
				setSessions(history.sessions)
				setDailyDates(daily.completedDates)
				setStreak(computeStreakState(daily.completedDates))
				setProgress(prog)
				setStatsMap(stats)
				setLoaded(true)
			})()
			return () => {
				active = false
			}
		}, [preferences.selectedAlphabet]),
	)

	const todayKey = toLocalDateKey()
	const today = useMemo(
		() => aggregateToday(sessions, todayKey),
		[sessions, todayKey],
	)
	const range = useMemo(
		() => aggregateRange(sessions, rangeDays, todayKey),
		[sessions, rangeDays, todayKey],
	)
	const recent = useMemo(() => latestSessions(sessions, 5), [sessions])

	const alphabet: 'RU' | 'LATIN' =
		preferences.selectedAlphabet === 'LATIN'
			? 'LATIN'
			: preferences.selectedAlphabet === 'RU'
				? 'RU'
				: progress?.currentCourseId === 'latin-main'
					? 'LATIN'
					: 'RU'

	const mastery = useMemo(
		() => listMasteryForAlphabet(statsMap, alphabet),
		[statsMap, alphabet],
	)
	const weak = useMemo(() => listWeakForDisplay(mastery, 5), [mastery])
	const masterySummary = useMemo(() => {
		let mastered = 0
		let learning = 0
		let needsReview = 0
		for (const item of mastery) {
			if (item.insufficientData) {
				continue
			}
			if (item.tier === 'strong' || item.tier === 'stable') {
				mastered += 1
			} else if (item.tier === 'weak') {
				needsReview += 1
			} else if (item.tier === 'learning') {
				learning += 1
			}
		}
		return { mastered, learning, needsReview }
	}, [mastery])

	const chartPoints = useMemo(() => {
		return range.days.map((day: TrainingDayAggregate) => ({
			dateKey: day.dateKey,
			percent:
				skill === 'receive'
					? day.receiveCharacterAccuracyPercent
					: day.transmitAccuracyPercent,
		}))
	}, [range.days, skill])

	const chartSummary = useMemo(() => {
		const withData = chartPoints.filter((p) => p.percent != null)
		if (withData.length === 0) {
			return t('stats.accuracyNone', {
				skill: skill === 'receive' ? t('stats.skillReceive') : t('stats.skillTransmit'),
				days: rangeDays,
			})
		}
		const avg = Math.round(
			withData.reduce((sum, p) => sum + (p.percent ?? 0), 0) /
				withData.length,
		)
		const label = skill === 'receive' ? t('stats.skillReceive') : t('stats.skillTransmit')
		return t('stats.accuracySummary', {
			skill: label,
			days: rangeDays,
			avg,
			count: withData.length,
		})
	}, [chartPoints, rangeDays, skill, t])

	const weekStrip = useMemo(() => {
		const start = addLocalDays(todayKey, -localWeekdayIndex(todayKey))
		const completed = new Set(dailyDates)
		const weekdayKeys = [
			'weekday.monShort',
			'weekday.tueShort',
			'weekday.wedShort',
			'weekday.thuShort',
			'weekday.friShort',
			'weekday.satShort',
			'weekday.sunShort',
		] as const
		return weekdayKeys.map((weekdayKey, index) => {
			const label = t(weekdayKey)
			const key = addLocalDays(start, index)
			const done = completed.has(key)
			const isFuture = key > todayKey
			return {
				label,
				key,
				mark: isFuture ? '—' : done ? '✓' : '○',
				isToday: key === todayKey,
			}
		})
	}, [dailyDates, todayKey, t])

	const skillAccuracy =
		skill === 'receive' ? range.receive : range.transmit

	const isEmpty =
		loaded &&
		sessions.length === 0 &&
		(streak?.current ?? 0) === 0 &&
		(progress?.completedLessonIds.length ?? 0) === 0

	if (!loaded) {
		return (
			<Screen footer={<BannerAdSlot placement="stats" />} includeBottomSafeArea={false}>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('common.loading')}
				</Text>
			</Screen>
		)
	}

	if (isEmpty) {
		return (
			<Screen
				footer={<BannerAdSlot placement="stats" />}
				includeBottomSafeArea={false}
				contentStyle={styles.content}
			>
				<SurfaceCard style={styles.card}>
					<Text style={[styles.title, { color: colors.textPrimary }]}>
						{t('stats.emptyTitle')}
					</Text>
					<Text style={[styles.meta, { color: colors.textSecondary }]}>
						{t('stats.emptyBody')}
					</Text>
					<AppButton
						label={t('result.homeShort')}
						onPress={() => navigation.navigate('Home')}
						style={styles.topGap}
					/>
				</SurfaceCard>
			</Screen>
		)
	}

	const courseId =
		(progress?.currentCourseId as 'ru-main' | 'latin-main') ?? 'ru-main'
	const course = getCourseById(courseId)
	const knownLetters = knownLettersForCourse(
		progress?.knownSymbolIds ?? [],
		courseId,
	)
	const letterTotal = letterTotalForCourse(courseId)
	const lesson = getLessonById(progress?.currentLessonId ?? '')
	const courseProgress =
		letterTotal > 0 ? knownLetters / letterTotal : 0

	const showBothCourses = preferences.selectedAlphabet === 'BOTH'

	return (
		<Screen
			footer={<BannerAdSlot placement="stats" />}
			includeBottomSafeArea={false}
			contentStyle={styles.content}
		>
			<SurfaceCard style={styles.card}>
				<Text style={[styles.section, { color: colors.accent }]}>
					{t('stats.today')}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{formatMinutes(today.durationMs, t)} · {t('stats.sessions', { count: today.sessionCount })}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('stats.receive')}:{' '}
					{today.receiveCharacterAccuracyPercent == null
						? '—'
						: `${today.receiveCharacterAccuracyPercent}%`}
					{' · '}
					{t('nav.transmit')}:{' '}
					{today.transmitAccuracyPercent == null
						? '—'
						: `${today.transmitAccuracyPercent}%`}
				</Text>
			</SurfaceCard>

			<SurfaceCard style={styles.card}>
				<Text style={[styles.section, { color: colors.accent }]}>
					{t('stats.streak')}
				</Text>
				<Text
					style={[styles.score, { color: colors.textPrimary }]}
					accessibilityLabel={t('stats.streakA11y', {
						count: streak?.current ?? 0,
					})}
				>
					🔥 {streak?.current ?? 0}{' '}
					{(streak?.current ?? 0) === 1 ? t('stats.day.one') : t('stats.day.many')} {t('stats.inARow')}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('stats.bestStreak', { count: streak?.best ?? 0 })}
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
							</Text>
							<Text
								style={[
									styles.weekMark,
									{ color: colors.textPrimary },
								]}
							>
								{day.mark}
							</Text>
						</View>
					))}
				</View>
			</SurfaceCard>

			<SurfaceCard style={styles.card}>
				<Text style={[styles.section, { color: colors.accent }]}>
					{t('stats.courseProgress')}
				</Text>
				<Text style={[styles.body, { color: colors.textPrimary }]}>
					{course ? localizedCourseTitle(course, locale) : t('nav.course')}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('stats.knownOf', { known: knownLetters, total: letterTotal })}
				</Text>
				<View
					style={[
						styles.progressTrack,
						{ backgroundColor: colors.surfaceMuted },
					]}
				>
					<View
						style={[
							styles.progressFill,
							{
								backgroundColor: colors.primary,
								width: `${Math.round(courseProgress * 100)}%`,
							},
						]}
					/>
				</View>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{lesson ? localizedLessonTitle(lesson, locale) : t('nav.lesson')} · {t('stats.lessonsDone', {
						count: progress?.completedLessonIds.length ?? 0,
					})}
				</Text>
				{showBothCourses ? (
					<Text style={[styles.meta, { color: colors.textTertiary }]}>
						{t('stats.latinKnown', {
							count: knownLettersForCourse(
								progress?.knownSymbolIds ?? [],
								'latin-main',
							),
							total: letterTotalForCourse('latin-main'),
						})}
					</Text>
				) : null}
			</SurfaceCard>

			<SurfaceCard style={styles.card}>
				<Text style={[styles.section, { color: colors.accent }]}>
					{t('result.accuracy')}
				</Text>
				<View style={styles.row}>
					<AppButton
						label={t('stats.days7')}
						variant={rangeDays === 7 ? 'primary' : 'secondary'}
						style={styles.flex}
						onPress={() => setRangeDays(7)}
					/>
					<AppButton
						label={t('stats.days30')}
						variant={rangeDays === 30 ? 'primary' : 'secondary'}
						style={styles.flex}
						onPress={() => setRangeDays(30)}
					/>
				</View>
				<View style={styles.row}>
					<AppButton
						label={t('stats.receive')}
						variant={skill === 'receive' ? 'primary' : 'secondary'}
						style={styles.flex}
						onPress={() => setSkill('receive')}
					/>
					<AppButton
						label={t('nav.transmit')}
						variant={skill === 'transmit' ? 'primary' : 'secondary'}
						style={styles.flex}
						onPress={() => setSkill('transmit')}
					/>
				</View>
				<Text style={[styles.body, { color: colors.textPrimary }]}>
					{skillAccuracy.percent == null
						? t('stats.noData')
						: `${skillAccuracy.percent}%`}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('stats.activeDays', { count: range.activeDays })} · {t('stats.sessions', {
						count: range.totalSessions,
					})} · {formatMinutes(range.practiceDurationMs, t)}
				</Text>
				<AccuracyChart
					points={chartPoints}
					accessibilitySummary={chartSummary}
				/>
			</SurfaceCard>

			<SurfaceCard style={styles.card}>
				<Text style={[styles.section, { color: colors.accent }]}>
					{t('stats.weak')}
				</Text>
				{weak.length === 0 ? (
					<Text style={[styles.meta, { color: colors.textSecondary }]}>
						{t('stats.notEnough')}
					</Text>
				) : (
					weak.map((item) => {
						const ch = getSymbolById(item.symbolId)?.character ?? '?'
						return (
							<Text
								key={item.symbolId}
								style={[styles.meta, { color: colors.textSecondary }]}
							>
								{ch} · {item.accuracyPercent}%
							</Text>
						)
					})
				)}
			</SurfaceCard>

			<SurfaceCard style={styles.card}>
				<Text style={[styles.section, { color: colors.accent }]}>
					{t('stats.mastery')}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('stats.mastered', { count: masterySummary.mastered })}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('stats.learning', { count: masterySummary.learning })}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('stats.needsReview', { count: masterySummary.needsReview })}
				</Text>
			</SurfaceCard>

			<SurfaceCard style={styles.card}>
				<Text style={[styles.section, { color: colors.accent }]}>
					{t('stats.recent')}
				</Text>
				{recent.length === 0 ? (
					<Text style={[styles.meta, { color: colors.textSecondary }]}>
						{t('stats.recentEmpty')}
					</Text>
				) : (
					recent.map((session) => (
						<View key={session.id} style={styles.sessionRow}>
							<Text
								style={[styles.meta, { color: colors.textTertiary }]}
							>
								{formatSessionWhen(session.finishedAt, todayKey, t)}
							</Text>
							<Text
								style={[styles.body, { color: colors.textPrimary }]}
							>
								{sourceLabel(session, t, locale)}
							</Text>
							<Text
								style={[styles.meta, { color: colors.textSecondary }]}
							>
								{sessionScoreLine(session, t)}
							</Text>
						</View>
					))
				)}
			</SurfaceCard>
		</Screen>
	)
}

const styles = StyleSheet.create({
	content: {
		paddingBottom: spacing.xxl,
		gap: spacing.md,
	},
	card: {
		gap: spacing.xs,
	},
	section: {
		...typography.label,
		textTransform: 'uppercase',
		letterSpacing: 0.5,
		marginBottom: spacing.xxs,
	},
	title: {
		...typography.title,
	},
	score: {
		...typography.subtitle,
	},
	body: {
		...typography.bodyStrong,
	},
	meta: {
		...typography.caption,
	},
	row: {
		flexDirection: 'row',
		gap: spacing.sm,
		marginTop: spacing.xs,
	},
	flex: {
		flex: 1,
	},
	topGap: {
		marginTop: spacing.md,
	},
	weekRow: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		marginTop: spacing.sm,
	},
	weekCell: {
		alignItems: 'center',
		gap: 2,
	},
	weekLabel: {
		...typography.label,
	},
	weekMark: {
		...typography.bodyStrong,
	},
	progressTrack: {
		height: 8,
		borderRadius: 4,
		overflow: 'hidden',
		marginVertical: spacing.xs,
	},
	progressFill: {
		height: '100%',
	},
	sessionRow: {
		marginTop: spacing.xs,
		gap: 2,
	},
})
