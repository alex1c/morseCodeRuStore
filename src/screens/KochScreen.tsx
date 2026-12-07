/**
 * Koch method setup — short explanation, per-alphabet progress, receive reuse.
 */

import { useCallback, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useFocusEffect } from '@react-navigation/native'

import { BannerAdSlot } from '@/src/ads'
import { Screen } from '@/src/components/Screen'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import {
	KOCH_SESSION_LENGTH,
	getSymbolById,
	kochOrderForAlphabet,
	kochSymbolPool,
	type KochProgressState,
} from '@/src/domain'
import {
	DEFAULT_RECEIVE_SETTINGS,
	RECEIVE_TONE_MAX,
	RECEIVE_TONE_MIN,
	RECEIVE_TONE_STEP,
	RECEIVE_WPM_MAX,
	RECEIVE_WPM_MIN,
	RECEIVE_WPM_STEP,
	type ReceiveAlphabet,
	type ReceiveSettings,
} from '@/src/features/receive'
import {
	displayedEffectiveWpm,
	selectableDisplayedEffectiveWpm,
	speedPatchFromEffectiveWpm,
} from '@/src/features/playback/timingOptions'
import { useAppBootstrap } from '@/src/features/bootstrap/AppBootstrap'
import type { RootStackParamList } from '@/src/navigation/types'
import {
	getKochProgress,
	getReceiveSettings,
	saveReceiveSettings,
} from '@/src/storage'
import { spacing, typography, useTheme } from '@/src/theme'
import { useOptionalI18n } from '@/src/i18n'
import { wallTimeMs } from '@/src/utils/clock'

type Props = NativeStackScreenProps<RootStackParamList, 'Koch'>

function clamp (value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value))
}

export function KochScreen ({ navigation }: Props) {
	const { t } = useOptionalI18n()
	const { colors } = useTheme()
	const { preferences } = useAppBootstrap()
	const [settings, setSettings] = useState<ReceiveSettings>(
		DEFAULT_RECEIVE_SETTINGS,
	)
	const [progress, setProgress] = useState<KochProgressState>({
		RU: { unlockedCount: 2 },
		LATIN: { unlockedCount: 2 },
	})
	const [alphabet, setAlphabet] = useState<ReceiveAlphabet>(
		preferences.selectedAlphabet === 'LATIN' ? 'LATIN' : 'RU',
	)

	useFocusEffect(
		useCallback(() => {
			let active = true
			void (async () => {
				const [stored, koch] = await Promise.all([
					getReceiveSettings(),
					getKochProgress(),
				])
				if (!active) {
					return
				}
				const nextAlphabet =
					preferences.selectedAlphabet === 'LATIN'
						? 'LATIN'
						: preferences.selectedAlphabet === 'RU'
							? 'RU'
							: stored.alphabet
				setAlphabet(nextAlphabet)
				setSettings({
					...DEFAULT_RECEIVE_SETTINGS,
					...stored,
					alphabet: nextAlphabet,
				})
				setProgress(koch)
			})()
			return () => {
				active = false
			}
		}, [preferences.selectedAlphabet]),
	)

	const persist = async (next: ReceiveSettings) => {
		setSettings(next)
		await saveReceiveSettings(next)
	}

	const unlockedCount = progress[alphabet].unlockedCount
	const order = kochOrderForAlphabet(alphabet)
	const pool = kochSymbolPool(alphabet, unlockedCount)
	const characters = pool
		.map((id) => getSymbolById(id)?.character ?? '?')
		.join(' ')
	const nextId = order[unlockedCount]
	const nextCharacter = nextId
		? (getSymbolById(nextId)?.character ?? null)
		: null
	const effectiveWpm = displayedEffectiveWpm(settings)
	const selectableWpm = selectableDisplayedEffectiveWpm(settings)

	const start = async () => {
		const sessionSettings: ReceiveSettings = {
			...settings,
			alphabet,
			answerMode: 'choices',
			symbolPreset: 'custom',
			customSymbolIds: pool,
			sessionLength: KOCH_SESSION_LENGTH,
			contentKind: 'symbol',
		}
		await saveReceiveSettings({
			...sessionSettings,
			effectiveWpm: settings.effectiveWpm,
		})
		navigation.navigate('ReceiveSession', {
			settings: {
				...sessionSettings,
				// Koch playback stays on the previous selectable whole WPM.
				// The label may show a lower actual Farnsworth speed.
				effectiveWpm: selectableDisplayedEffectiveWpm(settings),
			},
			symbolPool: pool,
			seed: wallTimeMs() % 1_000_000,
			sessionSource: 'receive',
			sessionStartedAtMs: wallTimeMs(),
			koch: { alphabet },
		})
	}

	return (
		<Screen scroll contentStyle={styles.content}>
			<Text style={[styles.title, { color: colors.textPrimary }]}>
				{t('koch.title')}
			</Text>
			<SurfaceCard style={styles.card}>
				<Text style={[styles.body, { color: colors.textSecondary }]}>
					{t('koch.explain')}
				</Text>
				<Text style={[styles.hint, { color: colors.textTertiary }]}>
					{t('koch.order')}
				</Text>
				<Text style={[styles.hint, { color: colors.textTertiary }]}>
					{t('koch.sessionNote')}
				</Text>
			</SurfaceCard>

			{preferences.selectedAlphabet === 'BOTH' ? (
				<View style={styles.row}>
					<AppButton
						label={t('onboarding.alphabet.ru')}
						variant={alphabet === 'RU' ? 'primary' : 'secondary'}
						style={styles.flex}
						onPress={() => {
							setAlphabet('RU')
						}}
					/>
					<AppButton
						label={t('onboarding.alphabet.latin')}
						variant={alphabet === 'LATIN' ? 'primary' : 'secondary'}
						style={styles.flex}
						onPress={() => {
							setAlphabet('LATIN')
						}}
					/>
				</View>
			) : null}

			<SurfaceCard style={styles.card}>
				<Text style={[styles.level, { color: colors.textPrimary }]}>
					{t('koch.level', {
						current: unlockedCount,
						total: order.length,
					})}
				</Text>
				<Text style={[styles.symbols, { color: colors.textPrimary }]}>
					{t('koch.symbols', { symbols: characters })}
				</Text>
				<Text style={[styles.hint, { color: colors.textTertiary }]}>
					{nextCharacter
						? t('koch.next', { symbol: nextCharacter })
						: t('koch.ready')}
				</Text>
			</SurfaceCard>

			<SurfaceCard style={styles.card}>
				<Text style={[styles.control, { color: colors.textPrimary }]}>
					{t('receive.speed', { wpm: settings.characterWpm })}
				</Text>
				<View style={styles.row}>
					<AppButton
						label="−"
						variant="secondary"
						style={styles.flex}
						onPress={() => {
							const characterWpm = clamp(
								settings.characterWpm - RECEIVE_WPM_STEP,
								RECEIVE_WPM_MIN,
								RECEIVE_WPM_MAX,
							)
							const nextEffective = Math.min(
								selectableWpm,
								characterWpm,
							)
							void persist({
								...settings,
								...speedPatchFromEffectiveWpm({
									characterWpm,
									effectiveWpm: nextEffective,
									farnsworthMultiplier:
										settings.farnsworthMultiplier,
								}),
							})
						}}
					/>
					<AppButton
						label="+"
						variant="secondary"
						style={styles.flex}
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
					/>
				</View>

				<Text style={[styles.control, { color: colors.textPrimary }]}>
					{t('settings.effectiveWpm', { wpm: effectiveWpm })}
				</Text>
				<Text style={[styles.hint, { color: colors.textTertiary }]}>
					{t('settings.effectiveHint')}
				</Text>
				<View style={styles.row}>
					<AppButton
						label="−"
						variant="secondary"
						style={styles.flex}
						onPress={() => {
							void persist({
								...settings,
								...speedPatchFromEffectiveWpm({
									characterWpm: settings.characterWpm,
									effectiveWpm: selectableWpm - 1,
									farnsworthMultiplier:
										settings.farnsworthMultiplier,
								}),
							})
						}}
					/>
					<AppButton
						label="+"
						variant="secondary"
						style={styles.flex}
						onPress={() => {
							void persist({
								...settings,
								...speedPatchFromEffectiveWpm({
									characterWpm: settings.characterWpm,
									effectiveWpm: selectableWpm + 1,
									farnsworthMultiplier:
										settings.farnsworthMultiplier,
								}),
							})
						}}
					/>
				</View>

				<Text style={[styles.control, { color: colors.textPrimary }]}>
					{t('receive.tone', { hz: settings.toneFrequencyHz })}
				</Text>
				<View style={styles.row}>
					<AppButton
						label="−"
						variant="secondary"
						style={styles.flex}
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
					/>
					<AppButton
						label="+"
						variant="secondary"
						style={styles.flex}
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
					/>
				</View>
			</SurfaceCard>

			<AppButton label={t('koch.start')} onPress={() => { void start() }} />
			<BannerAdSlot placement="receive_setup" />
		</Screen>
	)
}

const styles = StyleSheet.create({
	content: {
		gap: spacing.md,
		paddingBottom: spacing.xxl,
	},
	title: {
		...typography.title,
	},
	card: {
		gap: spacing.sm,
	},
	body: {
		...typography.body,
	},
	hint: {
		...typography.caption,
	},
	level: {
		...typography.subtitle,
	},
	symbols: {
		...typography.body,
	},
	control: {
		...typography.subtitle,
	},
	row: {
		flexDirection: 'row',
		gap: spacing.sm,
	},
	flex: {
		flex: 1,
	},
})
