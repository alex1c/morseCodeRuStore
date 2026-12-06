/**
 * Transmit session result summary.
 */

import { useEffect } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

import {
	ANALYTICS_EVENTS,
	accuracyBucket,
	mapAlphabet,
	sessionLengthBucket,
	trackAnalyticsEvent,
	wpmBucket,
} from '@/src/analytics'
import { Screen } from '@/src/components/Screen'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import { BannerAdSlot, useRunAfterInterstitial } from '@/src/ads'
import { getSymbolById } from '@/src/domain'
import {
	buildTransmitErrorFocusPool,
} from '@/src/features/transmit'
import type { RootStackParamList } from '@/src/navigation/types'
import { getLearningProgress } from '@/src/storage'
import { spacing, typography, useTheme } from '@/src/theme'
import { useOptionalI18n } from '@/src/i18n'
import { wallTimeMs } from '@/src/utils/clock'

type Props = NativeStackScreenProps<RootStackParamList, 'TransmitResult'>

export function TransmitResultScreen ({ navigation, route }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const runAfterAd = useRunAfterInterstitial()
	const { result, settings, symbolPool } = route.params

	// Transmit completion — rhythm as coarse bucket, never raw key timings.
	useEffect(() => {
		trackAnalyticsEvent(ANALYTICS_EVENTS.TRANSMIT_COMPLETED, {
			alphabet: mapAlphabet(settings.alphabet),
			session_length_bucket: sessionLengthBucket(settings.sessionLength),
			wpm_bucket: wpmBucket(settings.characterWpm),
			accuracy_bucket: accuracyBucket(result.accuracyPercent),
			rhythm_quality_bucket:
				result.timingSummary === 'good' ? 'good' : 'needs_practice',
		})
	}, [
		result.accuracyPercent,
		result.timingSummary,
		settings.alphabet,
		settings.characterWpm,
		settings.sessionLength,
	])

	const errors = result.errorCounts
		.map((item) => {
			const ch = getSymbolById(item.symbolId)?.character ?? '?'
			return `${ch} — ${item.count}`
		})
		.join('\n')

	const retryErrors = async () => {
		if (result.errorCounts.length === 0) {
			navigation.navigate('Transmit')
			return
		}
		const progress = await getLearningProgress()
		const focus = buildTransmitErrorFocusPool(
			result.errorCounts.map((item) => item.symbolId),
			settings.alphabet,
			progress.knownSymbolIds,
		)
		navigation.replace('TransmitSession', {
			settings: {
				...settings,
				symbolPreset: 'custom',
				customSymbolIds: focus.symbolIds,
				sessionLength: Math.min(
					20,
					Math.max(10, focus.symbolIds.length * 4),
				) as 10 | 20 | 50,
			},
			symbolPool: focus.symbolIds,
			seed: wallTimeMs() % 1_000_000,
			weights: focus.weights,
		})
	}

	return (
		<Screen footer={<BannerAdSlot placement="transmit_result" />} includeBottomSafeArea={false}>
			<Text style={[styles.title, { color: colors.textPrimary }]}>
				{t('result.transmitDone')}
			</Text>
			<SurfaceCard style={styles.card}>
				<Text style={[styles.score, { color: colors.textPrimary }]}>
					{t('result.transmitCorrect', {
						correct: result.correct,
						total: result.total,
					})}
				</Text>
				<Text style={[styles.percent, { color: colors.primary }]}>
					{result.accuracyPercent}%
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('result.rhythm', {
						value:
							result.timingSummary === 'good'
								? t('transmit.good')
								: t('transmit.practice'),
					})}
				</Text>
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('result.hints', { value: result.hintsUsed })}
				</Text>
				{errors ? (
					<Text style={[styles.meta, { color: colors.textSecondary }]}>
						{t('result.hardest')}{'\n'}
						{errors}
					</Text>
				) : null}
			</SurfaceCard>

			<View style={styles.actions}>
				<AppButton
					label={t('result.again')}
					onPress={() => {
						runAfterAd('result_retry', () => {
							navigation.replace('TransmitSession', {
								settings,
								symbolPool,
								seed: wallTimeMs() % 1_000_000,
							})
						})
					}}
				/>
				{result.errorCounts.length > 0 ? (
					<AppButton
						label={t('transmit.trainErrors')}
						variant="secondary"
						onPress={() => {
							runAfterAd('result_retry', () => {
								void retryErrors()
							})
						}}
					/>
				) : null}
				<AppButton
					label={t('receive.changeSettings')}
					variant="secondary"
					onPress={() => {
						runAfterAd('result_mode_switch', () => {
							navigation.navigate('Transmit')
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
		marginBottom: spacing.md,
	},
	card: {
		gap: spacing.xs,
	},
	score: {
		fontSize: 28,
		lineHeight: 34,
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
		marginTop: spacing.md,
		gap: spacing.sm,
	},
})
