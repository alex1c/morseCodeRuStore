/**
 * My Errors — weak symbols, confusion pairs, overdue review.
 */

import { useCallback, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useFocusEffect } from '@react-navigation/native'

import { ANALYTICS_EVENTS, trackAnalyticsEvent } from '@/src/analytics'
import { Screen } from '@/src/components/Screen'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import {
	extractConfusionPairs,
	getSymbolById,
	hasEnoughAdaptiveData,
	listMasteryForAlphabet,
	listOverdueSymbols,
	listWeakForDisplay,
	buildAdaptiveSessionPool,
	buildPairTrainingPlan,
	selectWeakSymbolPool,
} from '@/src/domain'
import { BannerAdSlot } from '@/src/ads'
import {
	adaptiveLaunchCooldown,
	buildReceiveLaunch,
	pairLaunchCooldown,
} from '@/src/features/receive'
import { useAppBootstrap } from '@/src/features/bootstrap/AppBootstrap'
import type { RootStackParamList } from '@/src/navigation/types'
import {
	getLearningProgress,
	getReceiveSettings,
	getSymbolStatsMap,
} from '@/src/storage'
import { wallTimeMs } from '@/src/utils/clock'
import { spacing, typography, useTheme } from '@/src/theme'
import { selectPlural, useOptionalI18n } from '@/src/i18n'
import type { SymbolStatsMap } from '@/src/types'

type Props = NativeStackScreenProps<RootStackParamList, 'Errors'>

function attemptsLabel (
	count: number,
	locale: Parameters<typeof selectPlural>[0],
	t: (key: 'errors.attempts.one' | 'errors.attempts.few' | 'errors.attempts.many' | 'errors.attempts.other', params?: { count: number }) => string,
): string {
	const form = selectPlural(locale, count, {
		one: t('errors.attempts.one', { count }),
		few: t('errors.attempts.few', { count }),
		many: t('errors.attempts.many', { count }),
		other: t('errors.attempts.other', { count }),
	})
	return form
}

export function ErrorsScreen ({ navigation }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const { preferences } = useAppBootstrap()
	const [statsMap, setStatsMap] = useState<SymbolStatsMap>({})
	const [knownIds, setKnownIds] = useState<string[]>([])
	const [alphabet, setAlphabet] = useState<'RU' | 'LATIN'>('RU')
	const [baseSettings, setBaseSettings] = useState<
		Partial<import('@/src/features/receive').ReceiveSettings>
	>({})

	useFocusEffect(
		useCallback(() => {
			let active = true
			void (async () => {
				const [stats, progress, receive] = await Promise.all([
					getSymbolStatsMap(),
					getLearningProgress(),
					getReceiveSettings(),
				])
				if (!active) {
					return
				}
				const nextAlphabet =
					preferences.selectedAlphabet === 'LATIN'
						? 'LATIN'
						: preferences.selectedAlphabet === 'RU'
							? 'RU'
							: receive.alphabet
				setStatsMap(stats)
				setKnownIds(progress.knownSymbolIds)
				setAlphabet(nextAlphabet)
				setBaseSettings(receive)
			})()
			return () => {
				active = false
			}
		}, [preferences.selectedAlphabet]),
	)

	const mastery = useMemo(
		() => listMasteryForAlphabet(statsMap, alphabet),
		[statsMap, alphabet],
	)
	const weak = useMemo(() => listWeakForDisplay(mastery), [mastery])
	const pairs = useMemo(
		() => extractConfusionPairs(statsMap, alphabet).slice(0, 8),
		[statsMap, alphabet],
	)
	const overdue = useMemo(() => listOverdueSymbols(mastery, 6), [mastery])
	const enough = hasEnoughAdaptiveData(statsMap, alphabet)

	const startWeak = () => {
		const pool = selectWeakSymbolPool({
			statsMap,
			alphabet,
			knownSymbolIds: knownIds,
		})
		if (!pool.hasEnoughData || pool.symbolIds.length === 0) {
			return
		}
		const launch = buildReceiveLaunch({
			alphabet,
			symbolPool: pool.symbolIds,
			sessionLength: 20,
			baseSettings: { ...baseSettings, symbolPreset: 'weak' },
			cooldownN: adaptiveLaunchCooldown(),
		})
		trackAnalyticsEvent(ANALYTICS_EVENTS.WEAK_TRAINING_STARTED)
		navigation.navigate('ReceiveSession', {
			...launch,
			sessionSource: 'receive',
			sessionStartedAtMs: wallTimeMs(),
		})
	}

	const startPair = (symbolIdA: string, symbolIdB: string) => {
		const plan = buildPairTrainingPlan({
			statsMap,
			alphabet,
			symbolIdA,
			symbolIdB,
			knownSymbolIds: knownIds,
		})
		const launch = buildReceiveLaunch({
			alphabet,
			symbolPool: plan.symbolIds,
			weights: plan.weights,
			sessionLength: 20,
			baseSettings: { ...baseSettings, symbolPreset: 'custom' },
			cooldownN: pairLaunchCooldown(),
		})
		// No pair letter ids in analytics — event name only.
		trackAnalyticsEvent(ANALYTICS_EVENTS.PAIR_TRAINING_STARTED)
		navigation.navigate('ReceiveSession', {
			...launch,
			sessionSource: 'receive',
			sessionStartedAtMs: wallTimeMs(),
		})
	}

	const startAdaptive = () => {
		const plan = buildAdaptiveSessionPool({
			statsMap,
			alphabet,
			knownSymbolIds: knownIds,
		})
		const launch = buildReceiveLaunch({
			alphabet,
			symbolPool: plan.symbolIds,
			weights: plan.weights,
			sessionLength: 20,
			baseSettings: { ...baseSettings, symbolPreset: 'adaptive' },
			cooldownN: adaptiveLaunchCooldown(),
		})
		navigation.navigate('ReceiveSession', {
			...launch,
			sessionSource: 'receive',
			sessionStartedAtMs: wallTimeMs(),
		})
	}

	if (!enough) {
		return (
			<Screen footer={<BannerAdSlot placement="errors" />} includeBottomSafeArea={false}>
				<Text style={[styles.title, { color: colors.textPrimary }]}>
					{t('errors.title')}
				</Text>
				<SurfaceCard style={styles.card}>
					<Text style={[styles.body, { color: colors.textSecondary }]}>
						{t('errors.intro')}
					</Text>
					<AppButton
						label={t('receive.start')}
						onPress={() => navigation.navigate('Receive')}
					/>
				</SurfaceCard>
			</Screen>
		)
	}

	return (
		<Screen
			footer={<BannerAdSlot placement="errors" />}
			includeBottomSafeArea={false}
			contentStyle={styles.content}
		>
			<Text style={[styles.title, { color: colors.textPrimary }]}>
				{t('errors.title')}
			</Text>

			<Text style={[styles.section, { color: colors.textSecondary }]}>
				{t('stats.weak')}
			</Text>
			<SurfaceCard style={styles.card}>
				{weak.length === 0 ? (
					<Text style={[styles.body, { color: colors.textSecondary }]}>
						{t('errors.noWeak')}
					</Text>
				) : (
					weak.map((item) => {
						const symbol = getSymbolById(item.symbolId)
						return (
							<Pressable
								key={item.symbolId}
								onPress={() =>
									navigation.navigate('SymbolDetail', {
										symbolId: item.symbolId,
										alphabet,
									})
								}
								accessibilityRole="button"
								accessibilityLabel={t('errors.symbolA11y', {
									symbol: symbol?.character ?? '?',
									value: Math.round(item.accuracyPercent),
								})}
								style={styles.rowItem}
							>
								<Text
									style={[styles.symbol, { color: colors.textPrimary }]}
								>
									{symbol?.character ?? '?'}
								</Text>
								<Text
									style={[styles.meta, { color: colors.textSecondary }]}
								>
									{Math.round(item.accuracyPercent)}% ·{' '}
									{attemptsLabel(item.attempts, locale, t)}
								</Text>
							</Pressable>
						)
					})
				)}
				<AppButton label={t('errors.train')} onPress={startWeak} />
			</SurfaceCard>

			<Text style={[styles.section, { color: colors.textSecondary }]}>
				{t('errors.pairs')}
			</Text>
			<SurfaceCard style={styles.card}>
				{pairs.length === 0 ? (
					<Text style={[styles.body, { color: colors.textSecondary }]}>
						{t('errors.noPairs')}
					</Text>
				) : (
					pairs.map((pair) => {
						const a = getSymbolById(pair.symbolIdA)?.character ?? '?'
						const b = getSymbolById(pair.symbolIdB)?.character ?? '?'
						return (
							<View key={`${pair.symbolIdA}|${pair.symbolIdB}`} style={styles.pairRow}>
								<Text
									style={[styles.symbol, { color: colors.textPrimary }]}
								>
									{a} ↔ {b}
								</Text>
								<Text
									style={[styles.meta, { color: colors.textSecondary }]}
								>
									{t('errors.pairCount', { count: pair.total })}
								</Text>
								<AppButton
									label={t('errors.trainPair')}
									variant="secondary"
									onPress={() =>
										startPair(pair.symbolIdA, pair.symbolIdB)
									}
								/>
							</View>
						)
					})
				)}
			</SurfaceCard>

			<Text style={[styles.section, { color: colors.textSecondary }]}>
				{t('home.needRepeat')}
			</Text>
			<SurfaceCard style={styles.card}>
				{overdue.length === 0 ? (
					<Text style={[styles.body, { color: colors.textSecondary }]}>
						{t('errors.noOverdue')}
					</Text>
				) : (
					<Text style={[styles.body, { color: colors.textPrimary }]}>
						{overdue
							.map((item) => getSymbolById(item.symbolId)?.character ?? '?')
							.join(' · ')}
					</Text>
				)}
				<AppButton
					label={t('receive.adaptive')}
					variant="secondary"
					onPress={startAdaptive}
				/>
			</SurfaceCard>
		</Screen>
	)
}

const styles = StyleSheet.create({
	content: {
		gap: spacing.sm,
		paddingBottom: spacing.xxl,
	},
	title: {
		...typography.title,
		marginBottom: spacing.xs,
	},
	section: {
		...typography.caption,
		marginTop: spacing.sm,
	},
	card: {
		gap: spacing.sm,
	},
	body: {
		...typography.body,
	},
	rowItem: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
		minHeight: 44,
	},
	pairRow: {
		gap: spacing.xs,
		paddingVertical: spacing.xs,
	},
	symbol: {
		...typography.subtitle,
	},
	meta: {
		...typography.caption,
	},
})
