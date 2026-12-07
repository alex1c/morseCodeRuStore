/**
 * Receive setup — content kind, alphabet, answer mode, pool, speed, length.
 */

import { useCallback, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useFocusEffect } from '@react-navigation/native'

import { BannerAdSlot } from '@/src/ads'
import { Screen } from '@/src/components/Screen'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import {
	buildPracticeSessionPlan,
	getSymbolById,
	listDigits,
	sequenceToPattern,
} from '@/src/domain'
import {
	DEFAULT_RECEIVE_SETTINGS,
	RECEIVE_SPACING_OPTIONS,
	RECEIVE_TONE_MAX,
	RECEIVE_TONE_MIN,
	RECEIVE_TONE_STEP,
	RECEIVE_WPM_MAX,
	RECEIVE_WPM_MIN,
	RECEIVE_WPM_STEP,
	defaultSessionLengthForKind,
	resolveReceiveSymbolPool,
	sessionLengthsForKind,
	type ReceiveAnswerMode,
	type ReceiveContentKind,
	type ReceiveSettings,
	type ReceiveSymbolPreset,
} from '@/src/features/receive'
import { useAppBootstrap } from '@/src/features/bootstrap/AppBootstrap'
import type { RootStackParamList } from '@/src/navigation/types'
import {
	getLearningProgress,
	getReceiveSettings,
	getSymbolStatsMap,
	saveReceiveSettings,
} from '@/src/storage'
import { spacing, typography, useTheme } from '@/src/theme'
import {
	localizePracticeBlockReason,
	useOptionalI18n,
} from '@/src/i18n'
import { wallTimeMs } from '@/src/utils/clock'
import {
	displayedEffectiveWpm,
	selectableDisplayedEffectiveWpm,
	speedPatchFromEffectiveWpm,
} from '@/src/features/playback/timingOptions'

type Props = NativeStackScreenProps<RootStackParamList, 'Receive'>

function clamp (value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value))
}

const CONTENT_KIND_VALUES: ReceiveContentKind[] = [
	'symbol',
	'group',
	'word',
	'phrase',
	'digits',
]

export function ReceiveScreen ({ navigation }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const { preferences } = useAppBootstrap()
	const [settings, setSettings] = useState<ReceiveSettings>(
		DEFAULT_RECEIVE_SETTINGS,
	)
	const [knownIds, setKnownIds] = useState<string[]>([])
	const [statsMap, setStatsMap] = useState<Record<string, import('@/src/types').SymbolStats>>({})
	const [error, setError] = useState<string | null>(null)

	useFocusEffect(
		useCallback(() => {
			let active = true
			void (async () => {
				const [stored, progress, stats] = await Promise.all([
					getReceiveSettings(),
					getLearningProgress(),
					getSymbolStatsMap(),
				])
				if (!active) {
					return
				}
				const alphabet =
					preferences.selectedAlphabet === 'LATIN'
						? 'LATIN'
						: preferences.selectedAlphabet === 'RU'
							? 'RU'
							: stored.alphabet
				setSettings({
					...DEFAULT_RECEIVE_SETTINGS,
					...stored,
					alphabet,
				})
				setKnownIds(progress.knownSymbolIds)
				setStatsMap(stats)
			})()
			return () => {
				active = false
			}
		}, [preferences.selectedAlphabet]),
	)

	const isSymbolMode = settings.contentKind === 'symbol'

	const poolResolution = useMemo(
		() =>
			resolveReceiveSymbolPool({
				alphabet: settings.alphabet,
				preset: settings.symbolPreset,
				knownSymbolIds: knownIds,
				customSymbolIds: settings.customSymbolIds,
				statsMap,
			}),
		[settings, knownIds, statsMap],
	)

	/** Letter pool for groups/words/phrases; digits use digit catalog. */
	const letterPool = poolResolution.symbolIds
	const digitPool = useMemo(
		() => listDigits().map((symbol) => symbol.id),
		[],
	)

	const sessionPool = useMemo(() => {
		if (settings.contentKind === 'digits') {
			return digitPool
		}
		if (
			settings.contentKind === 'group' &&
			settings.includeMixedDigits
		) {
			return [...new Set([...letterPool, ...digitPool])]
		}
		return letterPool
	}, [settings.contentKind, settings.includeMixedDigits, letterPool, digitPool])

	const availableSymbols = useMemo(
		() =>
			resolveReceiveSymbolPool({
				alphabet: settings.alphabet,
				preset: 'all-available',
				knownSymbolIds: knownIds,
				customSymbolIds: [],
			}).symbolIds,
		[settings.alphabet, knownIds],
	)

	const phraseBlocked = useMemo(() => {
		if (settings.contentKind !== 'phrase') {
			return null
		}
		const length =
			settings.sessionLength === 'infinite' ||
			settings.sessionLength === 50 ||
			settings.sessionLength === 20
				? 5
				: settings.sessionLength
		const plan = buildPracticeSessionPlan({
			contentKind: 'phrase',
			alphabet: settings.alphabet,
			allowedSymbolIds: letterPool,
			seed: 1,
			sessionLength: length === 10 ? 10 : 5,
		})
		return plan.blockedReason
			? localizePracticeBlockReason(plan.blockedReason, t)
			: null
	}, [settings.contentKind, settings.sessionLength, settings.alphabet, letterPool, t])

	const persist = async (next: ReceiveSettings) => {
		setSettings(next)
		await saveReceiveSettings(next)
	}

	const applyContentKind = (contentKind: ReceiveContentKind) => {
		const lengths = sessionLengthsForKind(contentKind)
		const sessionLength = lengths.includes(settings.sessionLength)
			? settings.sessionLength
			: defaultSessionLengthForKind(contentKind)
		const answerMode =
			contentKind !== 'symbol' && settings.answerMode === 'choices'
				? 'keyboard'
				: settings.answerMode
		void persist({
			...settings,
			contentKind,
			sessionLength,
			answerMode,
		})
	}

	const start = async () => {
		if (isSymbolMode) {
			if (
				(settings.symbolPreset === 'weak' ||
					settings.symbolPreset === 'adaptive') &&
				!poolResolution.hasEnoughData
			) {
				setError(
					t('receive.needData'),
				)
				return
			}
		}
		if (sessionPool.length === 0) {
			setError(t('receive.needSymbol'))
			return
		}
		if (phraseBlocked) {
			setError(phraseBlocked)
			return
		}
		setError(null)
		await saveReceiveSettings(settings)
		navigation.navigate('ReceiveSession', {
			settings,
			symbolPool: sessionPool,
			seed: wallTimeMs() % 1_000_000,
			weights: poolResolution.weights,
			sessionSource: 'receive',
			sessionStartedAtMs: wallTimeMs(),
		})
	}

	const answerModes: [ReceiveAnswerMode, string][] = isSymbolMode
		? [
			['choices', t('receive.options4')],
			['keyboard', t('receive.keyboard')],
			['paper', t('receive.paper')],
		]
		: [
			['keyboard', t('receive.keyboard')],
			['paper', t('receive.paper')],
		]

	const lengthOptions = sessionLengthsForKind(settings.contentKind)

	return (
		<Screen footer={<BannerAdSlot placement="receive_setup" />} includeBottomSafeArea={false} contentStyle={styles.content}>
			<Text style={[styles.title, { color: colors.textPrimary }]}>
				{t('receive.title')}
			</Text>
			<Text style={[styles.subtitle, { color: colors.textSecondary }]}>
				{t('receive.subtitle')}
			</Text>

			<Text style={[styles.label, { color: colors.textSecondary }]}>
				{t('receive.what')}
			</Text>
			<View style={styles.wrap}>
				{CONTENT_KIND_VALUES.map((value) => (
					<AppButton
						key={value}
						label={
							value === 'symbol'
								? t('receive.kind.symbol')
								: value === 'group'
									? t('receive.kind.group')
									: value === 'word'
										? t('receive.kind.word')
										: value === 'phrase'
											? t('receive.kind.phrase')
											: t('receive.kind.digits')
						}
						variant={
							settings.contentKind === value ? 'primary' : 'secondary'
						}
						onPress={() => applyContentKind(value)}
						style={styles.chipBtn}
					/>
				))}
			</View>

			<Text style={[styles.label, { color: colors.textSecondary }]}>
				{t('settings.alphabet')}
			</Text>
			<View style={styles.row}>
				{(['RU', 'LATIN'] as const).map((value) => (
					<AppButton
						key={value}
						label={value === 'RU' ? t('alphabet.russian') : t('settings.alphabet.latin')}
						variant={settings.alphabet === value ? 'primary' : 'secondary'}
						onPress={() => {
							void persist({
								...settings,
								alphabet: value,
								customSymbolIds: [],
							})
						}}
						style={styles.flex}
					/>
				))}
			</View>

			{isSymbolMode ? (
				<>
					<Text style={[styles.label, { color: colors.textSecondary }]}>
						{t('receive.poolTitle')}
					</Text>
					<View style={styles.wrap}>
						{(
							[
								['known', t('receive.known')],
								['weak', t('receive.weak')],
								['adaptive', t('receive.adaptive')],
								['all-available', t('receive.all')],
								['custom', t('receive.custom')],
							] as [ReceiveSymbolPreset, string][]
						).map(([value, label]) => (
							<AppButton
								key={value}
								label={label}
								variant={
									settings.symbolPreset === value
										? 'primary'
										: 'secondary'
								}
								onPress={() => {
									void persist({ ...settings, symbolPreset: value })
								}}
								style={styles.chipBtn}
							/>
						))}
					</View>
					{settings.symbolPreset === 'weak' &&
					!poolResolution.hasEnoughData ? (
						<SurfaceCard>
							<Text style={[styles.hint, { color: colors.textSecondary }]}>
								{t('receive.needData')}
							</Text>
							<AppButton
								label={t('receive.normal')}
								variant="secondary"
								onPress={() => {
									void persist({ ...settings, symbolPreset: 'known' })
								}}
							/>
						</SurfaceCard>
					) : null}
					{settings.symbolPreset === 'adaptive' &&
					!poolResolution.hasEnoughData ? (
						<Text style={[styles.hint, { color: colors.textTertiary }]}>
							{t('receive.adaptiveHint')}
						</Text>
					) : null}

					{settings.symbolPreset === 'custom' ? (
						<SurfaceCard style={styles.pickerCard}>
							<View style={styles.row}>
								<AppButton
									label={t('receive.known')}
									variant="secondary"
									onPress={() => {
										void persist({
											...settings,
											customSymbolIds: knownIds.filter((id) =>
												availableSymbols.includes(id),
											),
										})
									}}
									style={styles.flex}
								/>
								<AppButton
									label={t('transmit.clear')}
									variant="secondary"
									onPress={() => {
										void persist({
											...settings,
											customSymbolIds: [],
										})
									}}
									style={styles.flex}
								/>
							</View>
							<View style={styles.grid}>
								{availableSymbols.map((id) => {
									const symbol = getSymbolById(id)
									if (!symbol) {
										return null
									}
									const selected = settings.customSymbolIds.includes(id)
									return (
										<Pressable
											key={id}
											accessibilityRole="button"
											accessibilityState={{ selected }}
											accessibilityLabel={t('receive.symbolA11y', {
												symbol: symbol.character,
												code: sequenceToPattern(symbol.code),
												selected: selected ? t('receive.selected') : '',
											})}
											onPress={() => {
												const next = selected
													? settings.customSymbolIds.filter((x) => x !== id)
													: [...settings.customSymbolIds, id]
												void persist({
													...settings,
													customSymbolIds: next,
												})
											}}
											style={[
												styles.symbolCell,
												{
													borderColor: selected
														? colors.primary
														: colors.border,
													backgroundColor: selected
														? colors.primaryMuted
														: colors.surface,
												},
											]}
										>
											<Text
												style={[
													styles.symbolChar,
													{ color: colors.textPrimary },
												]}
											>
												{symbol.character}
											</Text>
											<Text
												style={[
													styles.symbolCode,
													{ color: colors.textSecondary },
												]}
												accessible={false}
											>
												{sequenceToPattern(symbol.code)}
											</Text>
										</Pressable>
									)
								})}
							</View>
						</SurfaceCard>
					) : null}
				</>
			) : null}

			{settings.contentKind === 'group' ? (
				<>
					<Text style={[styles.label, { color: colors.textSecondary }]}>
						{t('receive.groupLength')}
					</Text>
					<View style={styles.wrap}>
						{([2, 3, 4, 5] as const).map((value) => (
							<AppButton
								key={value}
								label={String(value)}
								variant={
									settings.groupLength === value ? 'primary' : 'secondary'
								}
								onPress={() => {
									void persist({ ...settings, groupLength: value })
								}}
								style={styles.chipBtn}
							/>
						))}
					</View>
					<AppButton
						label={
							settings.includeMixedDigits
								? t('receive.lettersDigitsOn')
								: t('receive.lettersDigitsOff')
						}
						variant={settings.includeMixedDigits ? 'primary' : 'secondary'}
						onPress={() => {
							void persist({
								...settings,
								includeMixedDigits: !settings.includeMixedDigits,
							})
						}}
					/>
				</>
			) : null}

			{settings.contentKind === 'word' ? (
				<>
					<Text style={[styles.label, { color: colors.textSecondary }]}>
						{t('receive.wordLength')}
					</Text>
					<View style={styles.wrap}>
						{(
							[
								['short', t('receive.short')],
								['medium', t('receive.medium')],
								['long', t('receive.long')],
								['mixed', t('receive.allFilter')],
							] as const
						).map(([value, label]) => (
							<AppButton
								key={value}
								label={label}
								variant={
									settings.wordLengthTier === value
										? 'primary'
										: 'secondary'
								}
								onPress={() => {
									void persist({ ...settings, wordLengthTier: value })
								}}
								style={styles.chipBtn}
							/>
						))}
					</View>
				</>
			) : null}

			{settings.contentKind === 'digits' ? (
				<>
					<Text style={[styles.label, { color: colors.textSecondary }]}>
						{t('receive.digitGroupLength')}
					</Text>
					<View style={styles.wrap}>
						{([1, 2, 3, 4, 5] as const).map((value) => (
							<AppButton
								key={value}
								label={String(value)}
								variant={
									settings.digitGroupLength === value
										? 'primary'
										: 'secondary'
								}
								onPress={() => {
									void persist({ ...settings, digitGroupLength: value })
								}}
								style={styles.chipBtn}
							/>
						))}
					</View>
				</>
			) : null}

			{!isSymbolMode && settings.contentKind !== 'digits' ? (
				<>
					<Text style={[styles.label, { color: colors.textSecondary }]}>
						{t('receive.letterPool')}
					</Text>
					<View style={styles.wrap}>
						{(
							[
								['known', t('receive.known')],
								['all-available', t('receive.all')],
								['custom', t('receive.custom')],
							] as [ReceiveSymbolPreset, string][]
						).map(([value, label]) => (
							<AppButton
								key={value}
								label={label}
								variant={
									settings.symbolPreset === value ? 'primary' : 'secondary'
								}
								onPress={() => {
									void persist({ ...settings, symbolPreset: value })
								}}
								style={styles.chipBtn}
							/>
						))}
					</View>
					{settings.symbolPreset === 'custom' ? (
						<SurfaceCard style={styles.pickerCard}>
							<View style={styles.grid}>
								{availableSymbols.map((id) => {
									const symbol = getSymbolById(id)
									if (!symbol) {
										return null
									}
									const selected = settings.customSymbolIds.includes(id)
									return (
										<Pressable
											key={id}
											accessibilityRole="button"
											onPress={() => {
												const next = selected
													? settings.customSymbolIds.filter((x) => x !== id)
													: [...settings.customSymbolIds, id]
												void persist({
													...settings,
													customSymbolIds: next,
												})
											}}
											style={[
												styles.symbolCell,
												{
													borderColor: selected
														? colors.primary
														: colors.border,
													backgroundColor: selected
														? colors.primaryMuted
														: colors.surface,
												},
											]}
										>
											<Text
												style={[
													styles.symbolChar,
													{ color: colors.textPrimary },
												]}
											>
												{symbol.character}
											</Text>
										</Pressable>
									)
								})}
							</View>
						</SurfaceCard>
					) : null}
				</>
			) : null}

			<Text style={[styles.label, { color: colors.textSecondary }]}>
				{t('receive.answerMode')}
			</Text>
			<View style={styles.wrap}>
				{answerModes.map(([value, label]) => (
					<AppButton
						key={value}
						label={label}
						variant={settings.answerMode === value ? 'primary' : 'secondary'}
						onPress={() => {
							void persist({ ...settings, answerMode: value })
						}}
						style={styles.chipBtn}
					/>
				))}
			</View>

			<Text style={[styles.label, { color: colors.textSecondary }]}>
				{t('receive.sessionLength')}
			</Text>
			<View style={styles.wrap}>
				{lengthOptions.map((value) => (
					<AppButton
						key={String(value)}
						label={value === 'infinite' ? '∞' : String(value)}
						variant={
							settings.sessionLength === value ? 'primary' : 'secondary'
						}
						onPress={() => {
							void persist({ ...settings, sessionLength: value })
						}}
						style={styles.chipBtn}
					/>
				))}
			</View>

			<SurfaceCard style={styles.controls}>
				<Text style={[styles.controlTitle, { color: colors.textPrimary }]}>
					{t('receive.speed', { wpm: settings.characterWpm })}
				</Text>
				<View style={styles.row}>
					<AppButton
						label="−"
						variant="secondary"
						onPress={() => {
							void persist({
								...settings,
								characterWpm: clamp(
									settings.characterWpm - RECEIVE_WPM_STEP,
									RECEIVE_WPM_MIN,
									RECEIVE_WPM_MAX,
								),
							})
						}}
						style={styles.flex}
					/>
					<AppButton
						label="+"
						variant="secondary"
						onPress={() => {
							void persist({
								...settings,
								characterWpm: clamp(
									settings.characterWpm + RECEIVE_WPM_STEP,
									RECEIVE_WPM_MIN,
									RECEIVE_WPM_MAX,
								),
							})
						}}
						style={styles.flex}
					/>
				</View>

				<Text style={[styles.controlTitle, { color: colors.textPrimary }]}>
					{t('settings.farnsworth')}
				</Text>
				<Text style={[styles.hint, { color: colors.textTertiary }]}>
					{t('settings.farnsworthHint')}
				</Text>
				<Text style={[styles.controlTitle, { color: colors.textPrimary }]}>
					{t('settings.effectiveWpm', {
						wpm: displayedEffectiveWpm(settings),
					})}
				</Text>
				<Text style={[styles.hint, { color: colors.textTertiary }]}>
					{t('settings.effectiveHint')}
				</Text>
				<View style={styles.row}>
					<AppButton
						label="−"
						variant="secondary"
						onPress={() => {
							void persist({
								...settings,
								...speedPatchFromEffectiveWpm({
									characterWpm: settings.characterWpm,
									effectiveWpm:
										selectableDisplayedEffectiveWpm(settings) -
										1,
									farnsworthMultiplier:
										settings.farnsworthMultiplier,
								}),
							})
						}}
						style={styles.flex}
					/>
					<AppButton
						label="+"
						variant="secondary"
						onPress={() => {
							void persist({
								...settings,
								...speedPatchFromEffectiveWpm({
									characterWpm: settings.characterWpm,
									effectiveWpm:
										selectableDisplayedEffectiveWpm(settings) +
										1,
									farnsworthMultiplier:
										settings.farnsworthMultiplier,
								}),
							})
						}}
						style={styles.flex}
					/>
				</View>

				<View style={styles.wrap}>
					{RECEIVE_SPACING_OPTIONS.map((value) => (
						<AppButton
							key={value}
							label={value === 1 ? t('receive.usualGaps') : `${value}×`}
							variant={
								settings.farnsworthMultiplier === value
									? 'primary'
									: 'secondary'
							}
							onPress={() => {
								const next = {
									...settings,
									farnsworthMultiplier: value,
								}
								delete next.effectiveWpm
								void persist(next)
							}}
							style={styles.chipBtn}
						/>
					))}
				</View>

				<Text style={[styles.controlTitle, { color: colors.textPrimary }]}>
					{t('receive.tone', { hz: settings.toneFrequencyHz })}
				</Text>
				<View style={styles.row}>
					<AppButton
						label="−"
						variant="secondary"
						onPress={() => {
							void persist({
								...settings,
								toneFrequencyHz: clamp(
									settings.toneFrequencyHz - RECEIVE_TONE_STEP,
									RECEIVE_TONE_MIN,
									RECEIVE_TONE_MAX,
								),
							})
						}}
						style={styles.flex}
					/>
					<AppButton
						label="+"
						variant="secondary"
						onPress={() => {
							void persist({
								...settings,
								toneFrequencyHz: clamp(
									settings.toneFrequencyHz + RECEIVE_TONE_STEP,
									RECEIVE_TONE_MIN,
									RECEIVE_TONE_MAX,
								),
							})
						}}
						style={styles.flex}
					/>
				</View>
			</SurfaceCard>

			<Text style={[styles.hint, { color: colors.textSecondary }]}>
				{t('receive.poolNow', { count: sessionPool.length })}
			</Text>
			{phraseBlocked ? (
				<Text style={[styles.hint, { color: colors.textTertiary }]}>
					{phraseBlocked}
				</Text>
			) : null}
			{error ? (
				<Text style={[styles.error, { color: colors.danger }]}>
					{error}
				</Text>
			) : null}
			<AppButton label={t('receive.start')} onPress={() => void start()} />
		</Screen>
	)
}

const styles = StyleSheet.create({
	content: {
		paddingBottom: spacing.xxl,
		gap: spacing.xs,
	},
	title: {
		...typography.title,
	},
	subtitle: {
		...typography.body,
		marginBottom: spacing.sm,
	},
	label: {
		...typography.label,
		marginTop: spacing.sm,
		marginBottom: spacing.xs,
	},
	row: {
		flexDirection: 'row',
		gap: spacing.sm,
	},
	flex: {
		flex: 1,
	},
	wrap: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: spacing.xs,
	},
	chipBtn: {
		minWidth: 96,
	},
	hint: {
		...typography.caption,
		marginBottom: spacing.xs,
	},
	error: {
		...typography.caption,
		marginBottom: spacing.sm,
	},
	controls: {
		gap: spacing.sm,
		marginTop: spacing.md,
	},
	controlTitle: {
		...typography.bodyStrong,
	},
	pickerCard: {
		gap: spacing.sm,
	},
	grid: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: spacing.xs,
	},
	symbolCell: {
		width: '23%',
		minHeight: 64,
		borderWidth: 1.5,
		borderRadius: 10,
		alignItems: 'center',
		justifyContent: 'center',
		padding: spacing.xs,
	},
	symbolChar: {
		...typography.bodyStrong,
	},
	symbolCode: {
		fontSize: 11,
		lineHeight: 14,
	},
})
