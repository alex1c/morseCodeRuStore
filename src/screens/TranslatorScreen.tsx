/**
 * Translator tool — live text ↔ Morse with audio / vibration / flashlight.
 * Never records training attempts or session history.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	View,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import * as Clipboard from 'expo-clipboard'
import { useFocusEffect } from '@react-navigation/native'

import { ANALYTICS_EVENTS, trackAnalyticsEvent } from '@/src/analytics'
import { Screen } from '@/src/components/Screen'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import { BannerAdSlot } from '@/src/ads'
import {
	RECEIVE_SPACING_OPTIONS,
	RECEIVE_TONE_MAX,
	RECEIVE_TONE_MIN,
	RECEIVE_TONE_STEP,
	RECEIVE_WPM_MAX,
	RECEIVE_WPM_MIN,
	RECEIVE_WPM_STEP,
} from '@/src/features/receive'
import {
	FLASHLIGHT_MAX_WPM,
	getSharedMorseOutputController,
	type MorseOutputMode,
} from '@/src/features/morseOutput'
import {
	buildSymbolBreakdown,
	describeMorsePattern,
	translateMorseToText,
	translateTextToMorse,
	type TranslatorAlphabet,
} from '@/src/features/translator'
import { useAppBootstrap } from '@/src/features/bootstrap/AppBootstrap'
import {
	getToolSettings,
	saveToolSettings,
} from '@/src/storage'
import {
	DEFAULT_TOOL_SETTINGS,
	type ToolSettings,
} from '@/src/types'
import { spacing, typography, useTheme } from '@/src/theme'
import { localizePlaybackError, useOptionalI18n } from '@/src/i18n'

const BREAKDOWN_MAX_SYMBOLS = 24
const COPY_FEEDBACK_MS = 1600

const OUTPUT_MODE_IDS: {
	mode: MorseOutputMode
	icon: keyof typeof Ionicons.glyphMap
}[] = [
	{ mode: 'audio', icon: 'volume-high' },
	{ mode: 'vibration', icon: 'phone-portrait' },
	{ mode: 'flashlight', icon: 'flashlight' },
]

function clamp (value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value))
}

function countSymbols (text: string): number {
	return text.replace(/\s+/g, '').length
}

export function TranslatorScreen () {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const { preferences } = useAppBootstrap()
	const output = getSharedMorseOutputController()

	const [settings, setSettings] = useState<ToolSettings>(DEFAULT_TOOL_SETTINGS)
	const [input, setInput] = useState('')
	const [playing, setPlaying] = useState(false)
	const [copied, setCopied] = useState(false)
	const [paramsOpen, setParamsOpen] = useState(false)
	const [showBreakdown, setShowBreakdown] = useState(false)
	const [playError, setPlayError] = useState<string | null>(null)
	const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
	/** Invalidates stale play() completions so they cannot leave UI on «Стоп». */
	const playGenerationRef = useRef(0)

	const persist = useCallback(async (next: ToolSettings) => {
		setSettings(next)
		await saveToolSettings(next)
	}, [])

	useFocusEffect(
		useCallback(() => {
			let active = true
			trackAnalyticsEvent(ANALYTICS_EVENTS.TRANSLATOR_OPENED)
			void (async () => {
				const stored = await getToolSettings()
				if (!active) {
					return
				}
				// Seed alphabet from preferences; BOTH keeps last tool alphabet.
				const alphabet: TranslatorAlphabet =
					preferences.selectedAlphabet === 'LATIN'
						? 'LATIN'
						: preferences.selectedAlphabet === 'RU'
							? 'RU'
							: stored.translatorAlphabet
				setSettings({
					...DEFAULT_TOOL_SETTINGS,
					...stored,
					translatorAlphabet: alphabet,
				})
			})()
			return () => {
				active = false
				playGenerationRef.current += 1
				void output.stop()
				setPlaying(false)
			}
		}, [output, preferences.selectedAlphabet]),
	)

	useEffect(() => {
		return () => {
			if (copyTimerRef.current) {
				clearTimeout(copyTimerRef.current)
			}
			void output.stop()
		}
	}, [output])

	const direction = settings.translatorDirection
	const alphabet = settings.translatorAlphabet

	const translation = useMemo(() => {
		if (direction === 'text-to-morse') {
			return {
				kind: 'text-to-morse' as const,
				...translateTextToMorse(input, alphabet),
			}
		}
		return {
			kind: 'morse-to-text' as const,
			...translateMorseToText(input, alphabet),
		}
	}, [alphabet, direction, input])

	const outputText =
		translation.kind === 'text-to-morse'
			? translation.morse
			: translation.text

	const warningParts: string[] = []
	if (translation.kind === 'text-to-morse' && translation.unsupported.length > 0) {
		warningParts.push(
			t('translator.unsupported', {
				items: translation.unsupported.join(', '),
			}),
		)
	}
	if (
		translation.kind === 'morse-to-text' &&
		translation.unknownPatterns.length > 0
	) {
		warningParts.push(
			t('translator.unknown', {
				items: translation.unknownPatterns.join(', '),
			}),
		)
	}

	const playbackSourceText =
		translation.kind === 'text-to-morse'
			? translation.normalizedText
			: translation.text

	const canPlay = playbackSourceText.trim().length > 0
	const canCopy = outputText.trim().length > 0

	const breakdownSource =
		translation.kind === 'text-to-morse'
			? translation.normalizedText
			: translation.text
	const canShowBreakdown =
		breakdownSource.length > 0 &&
		countSymbols(breakdownSource) <= BREAKDOWN_MAX_SYMBOLS
	const breakdown = useMemo(
		() =>
			canShowBreakdown && showBreakdown
				? buildSymbolBreakdown(breakdownSource, alphabet)
				: [],
		[alphabet, breakdownSource, canShowBreakdown, showBreakdown],
	)

	const flashlightCapNote =
		settings.outputMode === 'flashlight' &&
		settings.characterWpm > FLASHLIGHT_MAX_WPM

	const updateSetting = <K extends keyof ToolSettings>(
		key: K,
		value: ToolSettings[K],
	) => {
		void persist({ ...settings, [key]: value })
	}

	const handleCopy = async () => {
		if (!canCopy) {
			return
		}
		await Clipboard.setStringAsync(outputText)
		setCopied(true)
		if (copyTimerRef.current) {
			clearTimeout(copyTimerRef.current)
		}
		copyTimerRef.current = setTimeout(() => {
			setCopied(false)
		}, COPY_FEEDBACK_MS)
	}

	const handleClear = () => {
		setInput('')
		setShowBreakdown(false)
		setPlayError(null)
	}

	const handlePlay = async () => {
		if (!canPlay) {
			return
		}
		const playGen = ++playGenerationRef.current
		setPlayError(null)
		setPlaying(true)
		// Mode enum only — never send translator text.
		trackAnalyticsEvent(ANALYTICS_EVENTS.OUTPUT_MODE_USED, {
			output_mode: settings.outputMode,
		})
		const result = await output.play({
			mode: settings.outputMode,
			text: playbackSourceText,
			alphabet,
			timing: {
				characterWpm: settings.characterWpm,
				farnsworthMultiplier: settings.farnsworthMultiplier,
				frequencyHz: settings.toneFrequencyHz,
			},
			onProgress: (info) => {
				if (playGenerationRef.current !== playGen) {
					return
				}
				setPlaying(info.playing)
			},
		})
		// Always settle THIS invocation; ignore if a newer play/stop owns UI.
		if (playGenerationRef.current !== playGen) {
			return
		}
		if (!result.ok) {
			setPlayError(localizePlaybackError(result.error, t))
		}
		setPlaying(false)
	}

	const handleStop = async () => {
		const stopGen = ++playGenerationRef.current
		await output.stop()
		if (playGenerationRef.current === stopGen) setPlaying(false)
	}

	const inputAccessibilityLabel =
		direction === 'text-to-morse'
			? t('translator.inputTextA11y')
			: t('translator.inputCodeA11y')

	const outputAccessibilityLabel =
		direction === 'text-to-morse' && outputText
			? t('translator.resultMorse', {
				code: describeMorsePattern(outputText.replace(/\s+/g, ' '), {
					dot: t('dot.word'),
					dash: t('dash.word'),
				}),
			})
			: t('translator.resultText', { text: outputText || t('translator.empty') })

	return (
		<Screen footer={<BannerAdSlot placement="translator" />} includeBottomSafeArea={false} contentStyle={styles.content}>
			<Text style={[styles.title, { color: colors.textPrimary }]}>
				{t('translator.title')}
			</Text>

			<View style={styles.row}>
				<AppButton
					label={t('translator.textToMorse')}
					variant={
						direction === 'text-to-morse' ? 'primary' : 'secondary'
					}
					onPress={() => {
						setInput('')
						updateSetting('translatorDirection', 'text-to-morse')
					}}
					style={styles.flex}
					accessibilityLabel={t('translator.dirTextA11y')}
				/>
				<AppButton
					label={t('translator.morseToText')}
					variant={
						direction === 'morse-to-text' ? 'primary' : 'secondary'
					}
					onPress={() => {
						setInput('')
						updateSetting('translatorDirection', 'morse-to-text')
					}}
					style={styles.flex}
					accessibilityLabel={t('translator.dirMorseA11y')}
				/>
			</View>

			<View style={styles.row}>
				<AppButton
					label={t('alphabet.russian')}
					variant={alphabet === 'RU' ? 'primary' : 'secondary'}
					onPress={() => updateSetting('translatorAlphabet', 'RU')}
					style={styles.flex}
				/>
				<AppButton
					label={t('settings.alphabet.latin')}
					variant={alphabet === 'LATIN' ? 'primary' : 'secondary'}
					onPress={() => updateSetting('translatorAlphabet', 'LATIN')}
					style={styles.flex}
					accessibilityLabel={t('translator.latinA11y')}
				/>
			</View>

			<TextInput
				value={input}
				onChangeText={setInput}
				multiline
				autoCapitalize="characters"
				autoCorrect={false}
				placeholder={
					direction === 'text-to-morse'
						? t('translator.placeholderText')
						: t('translator.placeholderCode')
				}
				placeholderTextColor={colors.textTertiary}
				accessibilityLabel={inputAccessibilityLabel}
				style={[
					styles.input,
					{
						color: colors.textPrimary,
						backgroundColor: colors.surface,
						borderColor: colors.border,
					},
				]}
			/>

			{direction === 'morse-to-text' ? (
				<Text style={[styles.tip, { color: colors.textSecondary }]}>
					{t('translator.hint')}
				</Text>
			) : null}

			<SurfaceCard style={styles.outputCard}>
				<Text
					style={[styles.outputLabel, { color: colors.textTertiary }]}
				>
					{t('translator.result')}
				</Text>
				<Text
					selectable
					accessibilityLabel={outputAccessibilityLabel}
					style={[
						styles.outputText,
						{
							color: outputText
								? colors.textPrimary
								: colors.textTertiary,
						},
					]}
				>
					{outputText || '—'}
				</Text>
			</SurfaceCard>

			{warningParts.length > 0 ? (
				<Text style={[styles.warning, { color: colors.danger }]}>
					{warningParts.join('\n')}
				</Text>
			) : null}

			<View style={styles.row}>
				<AppButton
					label={copied ? t('common.copied') : t('common.copy')}
					variant="secondary"
					disabled={!canCopy}
					onPress={() => {
						void handleCopy()
					}}
					style={styles.flex}
				/>
				<AppButton
					label={t('transmit.clear')}
					variant="ghost"
					onPress={handleClear}
					style={styles.flex}
				/>
			</View>

			<View style={styles.modeRow}>
				{OUTPUT_MODE_IDS.map((item) => {
					const itemLabel =
						item.mode === 'audio'
							? t('settings.sound')
							: item.mode === 'vibration'
								? t('settings.vibration')
								: t('common.flashlight')
					const selected = settings.outputMode === item.mode
					return (
						<Pressable
							key={item.mode}
							accessibilityRole="button"
							accessibilityLabel={itemLabel}
							accessibilityState={{ selected }}
							onPress={() => updateSetting('outputMode', item.mode)}
							style={[
								styles.modeChip,
								{
									backgroundColor: selected
										? colors.primary
										: colors.surface,
									borderColor: selected
										? colors.primary
										: colors.border,
								},
							]}
						>
							<Ionicons
								name={item.icon}
								size={18}
								color={selected ? '#FFFFFF' : colors.textPrimary}
							/>
							<Text
								style={[
									styles.modeLabel,
									{
										color: selected
											? '#FFFFFF'
											: colors.textPrimary,
									},
								]}
							>
								{itemLabel}
							</Text>
						</Pressable>
					)
				})}
			</View>

			{settings.outputMode === 'flashlight' ? (
    <Text style={[styles.tip, { color: colors.textSecondary }]}>
     {t('translator.cameraHint')}
    </Text>
   ) : null}

			{flashlightCapNote ? (
				<Text style={[styles.tip, { color: colors.textSecondary }]}>
					{t('translator.flashLimit', {
						max: FLASHLIGHT_MAX_WPM,
						wpm: settings.characterWpm,
					})}
				</Text>
			) : null}

			{playError ? (
				<Text style={[styles.warning, { color: colors.danger }]}>
					{playError}
				</Text>
			) : null}

			<View style={styles.row}>
				{playing ? (
					<AppButton
						label={t('common.stop')}
						variant="secondary"
						onPress={() => {
							void handleStop()
						}}
						style={styles.flex}
						accessibilityLabel={t('translator.stop')}
					/>
				) : (
					<AppButton
						label={t('translator.playShort')}
						disabled={!canPlay}
						onPress={() => {
							void handlePlay()
						}}
						style={styles.flex}
						accessibilityLabel={t('translator.play')}
					/>
				)}
			</View>

			<Pressable
				accessibilityRole="button"
				accessibilityLabel={t('translator.signal')}
				onPress={() => setParamsOpen((open) => !open)}
				style={styles.paramsToggle}
			>
				<Text style={[styles.paramsTitle, { color: colors.textPrimary }]}>
					{t('translator.signal')}
				</Text>
				<Ionicons
					name={paramsOpen ? 'chevron-up' : 'chevron-down'}
					size={20}
					color={colors.textSecondary}
				/>
			</Pressable>

			{paramsOpen ? (
				<SurfaceCard style={styles.paramsCard}>
					<View style={styles.paramRow}>
						<Text style={{ color: colors.textSecondary }}>
							WPM: {settings.characterWpm}
						</Text>
						<View style={styles.stepRow}>
							<AppButton
								label="−"
								variant="secondary"
								onPress={() =>
									updateSetting(
										'characterWpm',
										clamp(
											settings.characterWpm - RECEIVE_WPM_STEP,
											RECEIVE_WPM_MIN,
											RECEIVE_WPM_MAX,
										),
									)
								}
								style={styles.stepBtn}
							/>
							<AppButton
								label="+"
								variant="secondary"
								onPress={() =>
									updateSetting(
										'characterWpm',
										clamp(
											settings.characterWpm + RECEIVE_WPM_STEP,
											RECEIVE_WPM_MIN,
											RECEIVE_WPM_MAX,
										),
									)
								}
								style={styles.stepBtn}
							/>
						</View>
					</View>

					<Text style={[styles.paramCaption, { color: colors.textTertiary }]}>
						{t('translator.farnsworth')}
					</Text>
					<Text style={[styles.paramCaption, { color: colors.textTertiary }]}>
						{t('settings.farnsworthHint')}
					</Text>
					<View style={styles.chipWrap}>
						{RECEIVE_SPACING_OPTIONS.map((value) => {
							const selected =
								settings.farnsworthMultiplier === value
							return (
								<Pressable
									key={value}
									onPress={() =>
										updateSetting('farnsworthMultiplier', value)
									}
									style={[
										styles.spaceChip,
										{
											backgroundColor: selected
												? colors.primary
												: colors.surfaceMuted,
										},
									]}
								>
									<Text
										style={{
											color: selected
												? '#FFFFFF'
												: colors.textPrimary,
										}}
									>
										×{value}
									</Text>
								</Pressable>
							)
						})}
					</View>

					<View style={styles.paramRow}>
						<Text style={{ color: colors.textSecondary }}>
							{t('receive.tone', { hz: settings.toneFrequencyHz })}
						</Text>
						<View style={styles.stepRow}>
							<AppButton
								label="−"
								variant="secondary"
								onPress={() =>
									updateSetting(
										'toneFrequencyHz',
										clamp(
											settings.toneFrequencyHz - RECEIVE_TONE_STEP,
											RECEIVE_TONE_MIN,
											RECEIVE_TONE_MAX,
										),
									)
								}
								style={styles.stepBtn}
							/>
							<AppButton
								label="+"
								variant="secondary"
								onPress={() =>
									updateSetting(
										'toneFrequencyHz',
										clamp(
											settings.toneFrequencyHz + RECEIVE_TONE_STEP,
											RECEIVE_TONE_MIN,
											RECEIVE_TONE_MAX,
										),
									)
								}
								style={styles.stepBtn}
							/>
						</View>
					</View>
				</SurfaceCard>
			) : null}

			{canShowBreakdown ? (
				<>
					<AppButton
						label={
							showBreakdown
								? t('translator.hideBreakdown')
								: t('translator.breakdown')
						}
						variant="ghost"
						onPress={() => setShowBreakdown((v) => !v)}
					/>
					{showBreakdown ? (
						<SurfaceCard style={styles.breakdownCard}>
							{breakdown.map((row, index) => (
								<View key={`${row.character}-${index}`} style={styles.breakdownRow}>
									<Text
										style={[
											styles.breakdownChar,
											{ color: colors.textPrimary },
										]}
									>
										{row.character}
									</Text>
									<Text
										accessibilityLabel={describeMorsePattern(
											row.pattern,
											{
												dot: t('dot.word'),
												dash: t('dash.word'),
											},
										)}
										style={[
											styles.breakdownPattern,
											{ color: colors.textSecondary },
										]}
									>
										{row.pattern}
									</Text>
								</View>
							))}
						</SurfaceCard>
					) : null}
				</>
			) : null}
		</Screen>
	)
}

const styles = StyleSheet.create({
	content: {
		paddingBottom: spacing.xxl,
		gap: spacing.sm,
	},
	title: {
		...typography.title,
		marginBottom: spacing.xs,
	},
	row: {
		flexDirection: 'row',
		gap: spacing.sm,
	},
	flex: {
		flex: 1,
	},
	input: {
		minHeight: 110,
		borderWidth: 1,
		borderRadius: 12,
		padding: spacing.md,
		textAlignVertical: 'top',
		...typography.body,
	},
	tip: {
		...typography.caption,
	},
	outputCard: {
		gap: spacing.xs,
	},
	outputLabel: {
		...typography.label,
	},
	outputText: {
		...typography.subtitle,
	},
	warning: {
		...typography.caption,
	},
	modeRow: {
		flexDirection: 'row',
		gap: spacing.xs,
	},
	modeChip: {
		flex: 1,
		minHeight: 44,
		borderWidth: 1,
		borderRadius: 12,
		paddingVertical: spacing.xs,
		paddingHorizontal: spacing.xs,
		alignItems: 'center',
		justifyContent: 'center',
		gap: 4,
	},
	modeLabel: {
		...typography.caption,
	},
	paramsToggle: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		paddingVertical: spacing.xs,
	},
	paramsTitle: {
		...typography.bodyStrong,
	},
	paramsCard: {
		gap: spacing.sm,
	},
	paramRow: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		gap: spacing.sm,
	},
	paramCaption: {
		...typography.caption,
	},
	stepRow: {
		flexDirection: 'row',
		gap: spacing.xs,
	},
	stepBtn: {
		minWidth: 48,
		paddingHorizontal: spacing.sm,
	},
	chipWrap: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: spacing.xs,
	},
	spaceChip: {
		paddingHorizontal: spacing.md,
		paddingVertical: spacing.xs,
		borderRadius: 10,
	},
	breakdownCard: {
		gap: spacing.xs,
	},
	breakdownRow: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
	},
	breakdownChar: {
		...typography.bodyStrong,
	},
	breakdownPattern: {
		...typography.body,
		fontVariant: ['tabular-nums'],
	},
})
