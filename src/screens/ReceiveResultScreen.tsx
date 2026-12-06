/**
 * Receive session result summary.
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
import type { RootStackParamList } from '@/src/navigation/types'
import { spacing, typography, useTheme } from '@/src/theme'
import { useOptionalI18n } from '@/src/i18n'
import { wallTimeMs } from '@/src/utils/clock'
import { getKochProgress } from '@/src/storage'
import { kochSymbolPool } from '@/src/domain'

type Props = NativeStackScreenProps<RootStackParamList, 'ReceiveResult'>

export function ReceiveResultScreen ({ navigation, route }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const runAfterAd = useRunAfterInterstitial()
	const {
		result,
		settings,
		symbolPool,
		weights,
		durationMs,
		koch,
		kochPromoted,
		kochNextCharacter,
	} = route.params

	// Coarse receive completion — never send answers or Morse text.
	useEffect(() => {
		trackAnalyticsEvent(ANALYTICS_EVENTS.RECEIVE_COMPLETED, {
			alphabet: mapAlphabet(settings.alphabet),
			content_kind: settings.contentKind,
			answer_mode: settings.answerMode,
			session_length_bucket: sessionLengthBucket(settings.sessionLength),
			wpm_bucket: wpmBucket(settings.characterWpm),
			accuracy_bucket: accuracyBucket(result.accuracyPercent),
		})
	}, [
		result.accuracyPercent,
		settings.alphabet,
		settings.answerMode,
		settings.characterWpm,
		settings.contentKind,
		settings.sessionLength,
	])

	const strong = result.strongSymbolIds
		.map((id) => getSymbolById(id)?.character ?? '?')
		.join(' ')
	const errors = result.errorCounts
		.map((item) => {
			const ch = getSymbolById(item.symbolId)?.character ?? '?'
			return `${ch} — ${item.count}`
		})
		.join('\n')
	const pairs = result.confusionPairs
		.map((item) => {
			const from = getSymbolById(item.expectedSymbolId)?.character ?? '?'
			const to = getSymbolById(item.answerSymbolId)?.character ?? '?'
			return `${from} → ${to} — ${item.count}`
		})
		.join('\n')

	const showCharacterAccuracy =
		result.characterTotal > 0 &&
		(settings.contentKind !== 'symbol' || result.characterTotal > 1)

	const durationLabel =
		durationMs == null
			? null
			: t('result.minutes', {
				value: Math.max(1, Math.round(durationMs / 60_000)),
			})

	const multiWrongItems = result.wrongItems.filter(
		(item) => item.contentKind !== 'symbol',
	)
	const symbolWrongIds = result.wrongItems
		.filter((item) => item.contentKind === 'symbol')
		.flatMap((item) => item.requiredSymbolIds)

	const retryErrors = () => {
		if (koch) {
			void (async () => {
				const stored = await getKochProgress()
				const pool = kochSymbolPool(
					koch.alphabet,
					stored[koch.alphabet].unlockedCount,
				)
				navigation.replace('ReceiveSession', {
					settings: {
						...settings,
						alphabet: koch.alphabet,
						contentKind: 'symbol',
						symbolPreset: 'custom',
						customSymbolIds: pool,
						sessionLength: 20,
					},
					symbolPool: pool,
					seed: wallTimeMs() % 1_000_000,
					weights,
					sessionSource: 'receive',
					sessionStartedAtMs: wallTimeMs(),
					koch,
				})
			})()
			return
		}
		if (multiWrongItems.length > 0) {
			const count = multiWrongItems.length
			const sessionLength =
				count <= 5 ? 5 : count <= 10 ? 10 : 20
			navigation.replace('ReceiveSession', {
				settings: {
					...settings,
					contentKind: multiWrongItems[0].contentKind,
					sessionLength,
				},
				symbolPool,
				seed: wallTimeMs() % 1_000_000,
				weights,
				sessionSource: 'receive',
				sessionStartedAtMs: wallTimeMs(),
				koch,
				retryItems: multiWrongItems.map((item) => ({
					text: item.text,
					contentKind: item.contentKind as Exclude<
						typeof item.contentKind,
						'symbol'
					>,
					requiredSymbolIds: item.requiredSymbolIds,
				})),
			})
			return
		}
		if (symbolWrongIds.length > 0) {
			const unique = [...new Set(symbolWrongIds)]
			const sessionLength =
				unique.length <= 10 ? 10 : unique.length <= 20 ? 20 : 50
			navigation.replace('ReceiveSession', {
				settings: {
					...settings,
					contentKind: 'symbol',
					symbolPreset: 'custom',
					customSymbolIds: unique,
					sessionLength,
				},
				symbolPool: unique,
				seed: wallTimeMs() % 1_000_000,
				weights,
				sessionSource: 'receive',
				sessionStartedAtMs: wallTimeMs(),
				koch,
			})
		}
	}

	return (
		<Screen footer={<BannerAdSlot placement="receive_result" />} includeBottomSafeArea={false}>
			<Text style={[styles.title, { color: colors.textPrimary }]}>
				{t('result.sessionDone')}
			</Text>
			<SurfaceCard style={styles.card}>
				<Text style={[styles.score, { color: colors.textPrimary }]}>
					{result.correct} / {result.total}
				</Text>
				<Text style={[styles.percent, { color: colors.primary }]}>
					{result.accuracyPercent}%
				</Text>
				{showCharacterAccuracy ? (
					<Text style={[styles.meta, { color: colors.textSecondary }]}>
						{t('result.byCharacters', {
							value: result.characterAccuracyPercent,
						})}
						{' '}
						({result.characterCorrect}/{result.characterTotal})
					</Text>
				) : null}
				{durationLabel ? (
					<Text style={[styles.meta, { color: colors.textSecondary }]}>
						{t('result.duration', { value: durationLabel })}
					</Text>
				) : null}
				<Text style={[styles.meta, { color: colors.textSecondary }]}>
					{t('result.avgAnswer', {
						value:
							result.averageResponseTimeMs == null
								? '—'
								: t('result.seconds', {
									value: (result.averageResponseTimeMs / 1000).toFixed(1),
								}),
					})}
				</Text>
				{kochPromoted && kochNextCharacter ? (
					<Text style={[styles.meta, { color: colors.primary }]}>
						{t('koch.promoted', { symbol: kochNextCharacter })}
					</Text>
				) : null}
				{strong ? (
					<Text style={[styles.meta, { color: colors.textSecondary }]}>
						{t('result.strong', { value: strong })}
					</Text>
				) : null}
				{errors ? (
					<Text style={[styles.meta, { color: colors.textSecondary }]}>
						{t('result.errors')}{'\n'}
						{errors}
					</Text>
				) : null}
				{pairs ? (
					<Text style={[styles.meta, { color: colors.textSecondary }]}>
						{t('result.pairs')}{'\n'}
						{pairs}
					</Text>
				) : null}
			</SurfaceCard>

			<View style={styles.actions}>
				{result.wrongItems.length > 0 ? (
					<AppButton
						label={t('result.retryErrors')}
						onPress={() => {
							runAfterAd('result_retry', () => {
								retryErrors()
							})
						}}
					/>
				) : null}
				<AppButton
					label={t('result.again')}
					onPress={() => {
						runAfterAd('result_retry', () => {
							navigation.replace('ReceiveSession', {
								settings,
								symbolPool,
								seed: wallTimeMs() % 1_000_000,
								weights,
								sessionSource: 'receive',
								sessionStartedAtMs: wallTimeMs(),
								koch,
							})
						})
					}}
				/>
				<AppButton
					label={t('receive.changeSettings')}
					variant="secondary"
					onPress={() => {
						runAfterAd('result_mode_switch', () => {
							navigation.navigate(koch ? 'Koch' : 'Receive')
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
