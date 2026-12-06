import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

import {
	ANALYTICS_EVENTS,
	accuracyBucket,
	buildLessonFunnelProps,
	trackAnalyticsEvent,
} from '@/src/analytics'
import { BannerAdSlot, useRunAfterInterstitial } from '@/src/ads'
import { Screen } from '@/src/components/Screen'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import {
	buildLessonResultCopy,
	getLessonById,
	getSymbolById,
	LESSON_PASS_THRESHOLD_PERCENT,
} from '@/src/domain'
import type { RootStackParamList } from '@/src/navigation/types'
import { spacing, typography, useTheme } from '@/src/theme'
import {
	localizeLessonResultCopy,
	localizedLessonTitle,
	useOptionalI18n,
} from '@/src/i18n'

type Props = NativeStackScreenProps<RootStackParamList, 'LessonResult'>

export function LessonResultScreen ({ navigation, route }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const runAfterAd = useRunAfterInterstitial()
	const lesson = getLessonById(route.params.lessonId)
	const rawResultCopy = buildLessonResultCopy({
		lessonId: route.params.lessonId,
		passed: route.params.passed,
		correct: route.params.correct,
		total: route.params.total,
	})
	const resultCopy = localizeLessonResultCopy(rawResultCopy, t, {
		correct: route.params.correct,
		total: route.params.total,
	})
	const weakChars = route.params.weakSymbolIds
		.map((id) => getSymbolById(id)?.character ?? '?')
		.join(' ')

	// Privacy-safe lesson completion — buckets only, no answers.
	useEffect(() => {
		trackAnalyticsEvent(ANALYTICS_EVENTS.LESSON_COMPLETED, {
			...buildLessonFunnelProps({
				courseId: lesson?.courseId ?? route.params.courseId,
				lessonId: route.params.lessonId,
				answeredCount: route.params.total,
				result: route.params.passed ? 'passed' : 'failed',
			}),
			score_bucket: accuracyBucket(route.params.accuracyPercent),
		})
	}, [
		lesson?.courseId,
		route.params.accuracyPercent,
		route.params.courseId,
		route.params.lessonId,
		route.params.passed,
		route.params.total,
	])

	return (
		<Screen
			footer={<BannerAdSlot placement="lesson_result" />}
			includeBottomSafeArea={false}
		>
			<Text style={[styles.title, { color: colors.textPrimary }]}>
				{resultCopy.title}
			</Text>
			<Text style={[styles.subtitle, { color: colors.textSecondary }]}>
				{lesson ? localizedLessonTitle(lesson, locale) : t('nav.lesson')}
			</Text>

			<SurfaceCard style={styles.card}>
				<Text style={[styles.score, { color: colors.textPrimary }]}>
					{route.params.correct} / {route.params.total}
				</Text>
				<Text style={[styles.percent, { color: colors.primary }]}>
					{route.params.accuracyPercent}%
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('lesson.passThreshold', {
						value: LESSON_PASS_THRESHOLD_PERCENT,
					})}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{resultCopy.message}
				</Text>
				{weakChars ? (
					<Text style={[styles.meta, { color: colors.textSecondary }]}>
						{t('lesson.weakest', { symbols: weakChars })}
					</Text>
				) : null}
			</SurfaceCard>

			<View style={styles.actions}>
				<AppButton
					label={t('lesson.retryWeak')}
					variant="secondary"
					onPress={() => {
						runAfterAd('result_retry', () => {
							navigation.replace('Lesson')
						})
					}}
				/>
				<AppButton
					label={t('lesson.next')}
					onPress={() => {
						runAfterAd('result_next_lesson', () => {
							navigation.replace('Lesson')
						})
					}}
				/>
				<AppButton
					label={t('common.home')}
					variant="secondary"
					onPress={() => {
						runAfterAd('result_home', () => {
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
	},
	subtitle: {
		...typography.body,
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
	percent: {
		fontSize: 24,
		lineHeight: 30,
		fontWeight: '700',
	},
	meta: {
		...typography.caption,
	},
	actions: {
		marginTop: spacing.lg,
		gap: spacing.sm,
	},
})
