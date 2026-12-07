/**
 * Settings — alphabet, signal, theme, backup/restore, reset, app info.
 * Uses the same UserPreferences + tool settings as the rest of the app
 * (no third copy of signal defaults).
 */

import { useCallback, useState } from 'react'
import {
	Alert,
	Linking,
	StyleSheet,
	Text,
	View,
} from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'
import { useFocusEffect } from '@react-navigation/native'

import { ANALYTICS_EVENTS, trackAnalyticsEvent } from '@/src/analytics'
import { Screen } from '@/src/components/Screen'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import {
	APP_DEVELOPER,
	APP_VERSION,
	DEVELOPER_WEBSITE_URL,
	PRIVACY_POLICY_URL,
} from '@/src/constants/app'
import {
	exportBackupToShare,
	pickAndRestoreBackup,
	resetProgressKeepingPreferences,
} from '@/src/domain/backup'
import { BannerAdSlot, useAdsProtectedFlow } from '@/src/ads'
import {
	readRustoreAdsConsent,
	setAnalyticsAllowed,
	setPersonalizationConsent,
	type RustoreAdsConsentState,
} from '@/src/privacy/rustore-ads-consent'
import { useAppBootstrap } from '@/src/features/bootstrap/AppBootstrap'
import {
	displayedEffectiveWpm,
	selectableDisplayedEffectiveWpm,
	speedPatchFromEffectiveWpm,
} from '@/src/features/playback/timingOptions'
import type { RootStackParamList } from '@/src/navigation/types'
import {
	getReceiveSettings,
	getTransmitSettings,
	getUserPreferences,
	saveReceiveSettings,
	saveTransmitSettings,
	updateUserPreferences,
} from '@/src/storage'
import { spacing, touchTarget, typography, useTheme } from '@/src/theme'
import {
	LOCALE_PREFERENCES,
	displayedAppName,
	localizeBackupError,
	useOptionalI18n,
} from '@/src/i18n'
import type {
	SelectedAlphabet,
	ThemePreference,
	UserPreferences,
} from '@/src/types'

type Props = NativeStackScreenProps<RootStackParamList, 'Settings'>

const ALPHABET_VALUES: SelectedAlphabet[] = ['RU', 'LATIN', 'BOTH']
const THEME_VALUES: ThemePreference[] = ['system', 'light', 'dark']

const WPM_MIN = 5
const WPM_MAX = 40
const WPM_STEP = 1
const TONE_MIN = 300
const TONE_MAX = 1000
const TONE_STEP = 50
const FARNSWORTH_OPTIONS = [1, 1.5, 2, 2.5, 3] as const

function clamp (value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value))
}

export function SettingsScreen ({ navigation }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const { refreshPreferences } = useAppBootstrap()
	const [prefs, setPrefs] = useState<UserPreferences | null>(null)
	const [busy, setBusy] = useState(false)
	const [statusMessage, setStatusMessage] = useState<string | null>(null)
	const [adsConsent, setAdsConsent] = useState<RustoreAdsConsentState | null>(
		null,
	)
	useAdsProtectedFlow(busy)

	const reload = useCallback(async () => {
		const next = await getUserPreferences()
		setPrefs(next)
	}, [])

	useFocusEffect(
		useCallback(() => {
			let active = true
			void (async () => {
				const [next, consent] = await Promise.all([
					getUserPreferences(),
					readRustoreAdsConsent(),
				])
				if (active) {
					setPrefs(next)
					setAdsConsent(consent)
				}
			})()
			return () => {
				active = false
			}
		}, []),
	)

	/**
	 * Update global preferences. When signal fields change, also sync the
	 * last Receive/Transmit setup so defaults stay coherent (not a third copy).
	 */
	const patchPrefs = async (patch: Partial<UserPreferences>) => {
		const next = await updateUserPreferences(patch)
		setPrefs(next)
		const signalTouched =
			patch.targetWpm != null ||
			patch.farnsworthMultiplier != null ||
			patch.effectiveWpm != null ||
			patch.toneFrequencyHz != null
		if (signalTouched) {
			const [receive, transmit] = await Promise.all([
				getReceiveSettings(),
				getTransmitSettings(),
			])
			await Promise.all([
				saveReceiveSettings({
					...receive,
					characterWpm: next.targetWpm,
					farnsworthMultiplier: next.farnsworthMultiplier,
					effectiveWpm: next.effectiveWpm,
					toneFrequencyHz: next.toneFrequencyHz,
				}),
				// Transmit has no Farnsworth gaps — sync WPM + tone only.
				saveTransmitSettings({
					...transmit,
					characterWpm: next.targetWpm,
					toneFrequencyHz: next.toneFrequencyHz,
				}),
			])
		}
		await refreshPreferences()
		return next
	}

	const handleExport = async () => {
		if (busy) {
			return
		}
		setBusy(true)
		setStatusMessage(null)
		try {
			const result = await exportBackupToShare()
			if (!result.ok) {
				setStatusMessage(localizeBackupError(result.error, t))
			} else {
				// Success only — never send filename/path.
				trackAnalyticsEvent(ANALYTICS_EVENTS.BACKUP_EXPORT_SUCCESS)
				setStatusMessage(t('settings.backupReady'))
			}
		} finally {
			setBusy(false)
		}
	}

	const handleRestore = () => {
		Alert.alert(
			t('settings.restoreTitle'),
			t('settings.restoreBody'),
			[
				{ text: t('common.cancel'), style: 'cancel' },
				{
					text: t('settings.restore'),
					style: 'destructive',
					onPress: () => {
						void (async () => {
							if (busy) {
								return
							}
							setBusy(true)
							setStatusMessage(null)
							try {
								const result = await pickAndRestoreBackup()
								if (result.ok) {
									trackAnalyticsEvent(
										ANALYTICS_EVENTS.BACKUP_RESTORE_SUCCESS,
									)
									await refreshPreferences()
									await reload()
									setStatusMessage(t('settings.restored'))
								} else if (!result.canceled) {
									trackAnalyticsEvent(
										ANALYTICS_EVENTS.BACKUP_RESTORE_FAILED,
									)
									setStatusMessage(localizeBackupError(result.error, t))
								}
							} finally {
								setBusy(false)
							}
						})()
					},
				},
			],
		)
	}

	const handleReset = () => {
		Alert.alert(
			t('settings.resetTitle'),
			t('settings.resetBody'),
			[
				{ text: t('common.cancel'), style: 'cancel' },
				{
					text: t('settings.resetConfirm'),
					style: 'destructive',
					onPress: () => {
						void (async () => {
							if (busy) {
								return
							}
							setBusy(true)
							setStatusMessage(null)
							try {
								await resetProgressKeepingPreferences()
								await refreshPreferences()
								await reload()
								setStatusMessage(
									t('settings.resetSaved'),
								)
							} finally {
								setBusy(false)
							}
						})()
					},
				},
			],
		)
	}

	if (!prefs) {
		return (
			<Screen footer={<BannerAdSlot placement="settings" />} includeBottomSafeArea={false}>
				<Text style={[styles.title, { color: colors.textPrimary }]}>
					{t('settings.title')}
				</Text>
				<Text style={[styles.body, { color: colors.textSecondary }]}>
					{t('common.loading')}
				</Text>
			</Screen>
		)
	}

	return (
		<Screen footer={<BannerAdSlot placement="settings" />} includeBottomSafeArea={false}>
			<Text style={[styles.title, { color: colors.textPrimary }]}>
				{t('settings.title')}
			</Text>

			{/* Learning */}
			<Text style={[styles.section, { color: colors.textSecondary }]}>
				{t('settings.learning')}
			</Text>
			<SurfaceCard style={styles.card}>
				<Text style={[styles.rowLabel, { color: colors.textTertiary }]}>
					{t('settings.alphabet')}
				</Text>
				<View style={styles.chipRow}>
					{ALPHABET_VALUES.map((value) => {
						const optionLabel =
							value === 'RU'
								? t('settings.alphabet.ru')
								: value === 'LATIN'
									? t('settings.alphabet.latin')
									: t('settings.alphabet.both')
						const active = prefs.selectedAlphabet === value
						return (
							<AppButton
								key={value}
								label={optionLabel}
								variant={active ? 'primary' : 'secondary'}
								onPress={() => {
									void patchPrefs({
										selectedAlphabet: value,
										onboardingCompleted: true,
									})
								}}
								style={styles.chip}
								accessibilityLabel={t('settings.alphabet.a11y', {
									label: optionLabel,
								})}
							/>
						)
					})}
				</View>
				<AppButton
					label={t('settings.openLearning')}
					variant="secondary"
					onPress={() => navigation.navigate('Learning')}
					style={styles.fullButton}
				/>
				<AppButton
					label={t('settings.replayIntro')}
					variant="ghost"
					onPress={() => {
						void (async () => {
							await patchPrefs({ onboardingCompleted: false })
							navigation.reset({
								index: 0,
								routes: [{ name: 'Onboarding' }],
							})
						})()
					}}
					style={styles.fullButton}
				/>
			</SurfaceCard>

			{/* Signal */}
			<Text style={[styles.section, { color: colors.textSecondary }]}>
				{t('settings.signal')}
			</Text>
			<SurfaceCard style={styles.card}>
				<Text style={[styles.rowLabel, { color: colors.textTertiary }]}>
					{t('settings.wpm')}
				</Text>
				<View style={styles.stepperRow}>
					<AppButton
						label="−"
						variant="secondary"
						accessibilityLabel={t('settings.wpmDown')}
						onPress={() => {
							const targetWpm = clamp(
								prefs.targetWpm - WPM_STEP,
								WPM_MIN,
								WPM_MAX,
							)
							void patchPrefs({
								targetWpm,
								...(prefs.effectiveWpm != null
									? {
										effectiveWpm: Math.min(
											prefs.effectiveWpm,
											targetWpm,
										),
									}
									: {}),
							})
						}}
						style={styles.stepperBtn}
					/>
					<Text
						style={[styles.stepperValue, { color: colors.textPrimary }]}
						accessibilityLabel={`${prefs.targetWpm} WPM`}
					>
						{prefs.targetWpm} WPM
					</Text>
					<AppButton
						label="+"
						variant="secondary"
						accessibilityLabel={t('settings.wpmUp')}
						onPress={() => {
							void patchPrefs({
								targetWpm: clamp(
									prefs.targetWpm + WPM_STEP,
									WPM_MIN,
									WPM_MAX,
								),
							})
						}}
						style={styles.stepperBtn}
					/>
				</View>

				<Text
					style={[
						styles.rowLabel,
						styles.rowGap,
						{ color: colors.textTertiary },
					]}
				>
					{t('settings.farnsworth')}
				</Text>
				<Text style={[styles.rowLabel, { color: colors.textSecondary }]}>
					{t('settings.farnsworthHint')}
				</Text>
				<Text style={[styles.rowLabel, { color: colors.textTertiary }]}>
					{t('settings.effectiveWpm', {
						wpm: displayedEffectiveWpm({
							characterWpm: prefs.targetWpm,
							farnsworthMultiplier: prefs.farnsworthMultiplier,
							effectiveWpm: prefs.effectiveWpm,
						}),
					})}
				</Text>
				<Text style={[styles.rowLabel, { color: colors.textSecondary }]}>
					{t('settings.effectiveHint')}
				</Text>
				<View style={styles.stepperRow}>
					<AppButton
						label="−"
						variant="secondary"
						accessibilityLabel={t('settings.effectiveDown')}
						onPress={() => {
							const current = selectableDisplayedEffectiveWpm({
								characterWpm: prefs.targetWpm,
								farnsworthMultiplier: prefs.farnsworthMultiplier,
								effectiveWpm: prefs.effectiveWpm,
							})
							void patchPrefs(
								speedPatchFromEffectiveWpm({
									characterWpm: prefs.targetWpm,
									effectiveWpm: current - 1,
									farnsworthMultiplier:
										prefs.farnsworthMultiplier,
								}),
							)
						}}
						style={styles.stepperBtn}
					/>
					<AppButton
						label="+"
						variant="secondary"
						accessibilityLabel={t('settings.effectiveUp')}
						onPress={() => {
							const current = selectableDisplayedEffectiveWpm({
								characterWpm: prefs.targetWpm,
								farnsworthMultiplier: prefs.farnsworthMultiplier,
								effectiveWpm: prefs.effectiveWpm,
							})
							void patchPrefs(
								speedPatchFromEffectiveWpm({
									characterWpm: prefs.targetWpm,
									effectiveWpm: current + 1,
									farnsworthMultiplier:
										prefs.farnsworthMultiplier,
								}),
							)
						}}
						style={styles.stepperBtn}
					/>
				</View>

				<View style={styles.chipRow}>
					{FARNSWORTH_OPTIONS.map((value) => {
						const active =
							prefs.effectiveWpm == null &&
							prefs.farnsworthMultiplier === value
						return (
							<AppButton
								key={value}
								label={value === 1 ? '×1' : `×${value}`}
								variant={active ? 'primary' : 'secondary'}
								onPress={() => {
									void patchPrefs({
										farnsworthMultiplier: value,
										effectiveWpm: undefined,
									})
								}}
								style={styles.chip}
								accessibilityLabel={t('settings.farnsworthA11y', { value })}
							/>
						)
					})}
				</View>

				<Text
					style={[
						styles.rowLabel,
						styles.rowGap,
						{ color: colors.textTertiary },
					]}
				>
					{t('settings.tone')}
				</Text>
				<View style={styles.stepperRow}>
					<AppButton
						label="−"
						variant="secondary"
						accessibilityLabel={t('settings.toneDown')}
						onPress={() => {
							void patchPrefs({
								toneFrequencyHz: clamp(
									prefs.toneFrequencyHz - TONE_STEP,
									TONE_MIN,
									TONE_MAX,
								),
							})
						}}
						style={styles.stepperBtn}
					/>
					<Text
						style={[styles.stepperValue, { color: colors.textPrimary }]}
						accessibilityLabel={t('settings.toneHzA11y', {
							hz: prefs.toneFrequencyHz,
						})}
					>
						{t('settings.toneHz', { hz: prefs.toneFrequencyHz })}
					</Text>
					<AppButton
						label="+"
						variant="secondary"
						accessibilityLabel={t('settings.toneUp')}
						onPress={() => {
							void patchPrefs({
								toneFrequencyHz: clamp(
									prefs.toneFrequencyHz + TONE_STEP,
									TONE_MIN,
									TONE_MAX,
								),
							})
						}}
						style={styles.stepperBtn}
					/>
				</View>
			</SurfaceCard>

			{/* Language stays independent from the studied alphabet. */}
			<Text style={[styles.section, { color: colors.textSecondary }]}>
				{t('language.section')}
			</Text>
			<SurfaceCard style={styles.card}>
				<Text style={[styles.rowLabel, { color: colors.textSecondary }]}>
					{t('language.help')}
				</Text>
				<View style={styles.chipRow}>
					{LOCALE_PREFERENCES.map((value) => {
						const active = preference === value
						return (
							<AppButton
								key={value}
								label={nativeName(value)}
								variant={active ? 'primary' : 'secondary'}
								onPress={() => {
									void setLocalePreference(value)
								}}
								style={styles.chip}
								accessibilityLabel={nativeName(value)}
							/>
						)
					})}
				</View>
			</SurfaceCard>

			{/* Appearance */}
			<Text style={[styles.section, { color: colors.textSecondary }]}>
				{t('settings.appearance')}
			</Text>
			<SurfaceCard style={styles.card}>
				<View style={styles.chipRow}>
					{THEME_VALUES.map((value) => {
						const optionLabel =
							value === 'system'
								? t('settings.theme.system')
								: value === 'light'
									? t('settings.theme.light')
									: t('settings.theme.dark')
						const active = prefs.themePreference === value
						return (
							<AppButton
								key={value}
								label={optionLabel}
								variant={active ? 'primary' : 'secondary'}
								onPress={() => {
									void patchPrefs({
										themePreference: value,
									})
								}}
								style={styles.chip}
								accessibilityLabel={t('settings.themeA11y', {
									label: optionLabel,
								})}
							/>
						)
					})}
				</View>
			</SurfaceCard>

			{/* Data */}
			<Text style={[styles.section, { color: colors.textSecondary }]}>
				{t('settings.data')}
			</Text>
			<SurfaceCard style={styles.card}>
				<AppButton
					label={busy ? t('common.wait') : t('settings.backup')}
					variant="secondary"
					disabled={busy}
					onPress={() => {
						void handleExport()
					}}
					style={styles.fullButton}
				/>
				<AppButton
					label={t('settings.restore')}
					variant="secondary"
					disabled={busy}
					onPress={handleRestore}
					style={styles.fullButton}
				/>
				<AppButton
					label={t('settings.reset')}
					variant="ghost"
					disabled={busy}
					onPress={handleReset}
					style={styles.fullButton}
				/>
				{statusMessage ? (
					<Text
						style={[styles.status, { color: colors.textSecondary }]}
						accessibilityLiveRegion="polite"
					>
						{statusMessage}
					</Text>
				) : null}
			</SurfaceCard>

			{/* Privacy — honest local + Yandex Ads / AppMetrica wording */}
			<Text style={[styles.section, { color: colors.textSecondary }]}>
				{t('settings.privacy')}
			</Text>
			<SurfaceCard style={styles.card}>
				<Text style={[styles.privacyLine, { color: colors.textPrimary }]}>
					{t('settings.privacyLocal', { app: displayedAppName(locale) })}
				</Text>
				<Text style={[styles.privacyLine, { color: colors.textPrimary }]}>
					{t('settings.privacyAds')}
				</Text>
				<Text style={[styles.privacyLine, { color: colors.textPrimary }]}>
					{t('settings.privacyNoAccount')}
				</Text>
				<Text style={[styles.privacyLine, { color: colors.textPrimary }]}>
					{t('settings.privacyBackup')}
				</Text>
				<Text style={[styles.privacyLine, { color: colors.textPrimary }]}>
					{t('settings.privacyTranslator')}
				</Text>
				<AppButton
					label={
						adsConsent?.analyticsAllowed
							? t('settings.analyticsOn')
							: t('settings.analyticsOff')
					}
					variant="secondary"
					onPress={() => {
						void (async () => {
							const next = await setAnalyticsAllowed(
								!(adsConsent?.analyticsAllowed ?? true),
							)
							setAdsConsent(next)
						})()
					}}
					style={styles.fullButton}
					accessibilityLabel={t('settings.analyticsA11y')}
				/>
				<AppButton
					label={
						adsConsent?.yandexUserConsent
							? t('settings.personalizationOn')
							: t('settings.personalizationOff')
					}
					variant="secondary"
					onPress={() => {
						void (async () => {
							const next = await setPersonalizationConsent(
								!(adsConsent?.yandexUserConsent ?? false),
							)
							setAdsConsent(next)
						})()
					}}
					style={styles.fullButton}
					accessibilityLabel={t('settings.personalizationA11y')}
				/>
			</SurfaceCard>

			{/* About */}
			<Text style={[styles.section, { color: colors.textSecondary }]}>
				{t('settings.about')}
			</Text>
			<SurfaceCard style={styles.card}>
				<Text style={[styles.aboutTitle, { color: colors.textPrimary }]}>
					{displayedAppName(locale)}
				</Text>
				<Text style={[styles.aboutLine, { color: colors.textSecondary }]}>
					{t('settings.version', { version: APP_VERSION })}
				</Text>
				<Text style={[styles.aboutLine, { color: colors.textSecondary }]}>
					{APP_DEVELOPER}
				</Text>
				<AppButton
					label={t('settings.privacyPolicy')}
					variant="secondary"
					onPress={() => {
						void Linking.openURL(
							locale === 'ru'
								? `${PRIVACY_POLICY_URL}/ru.html`
								: PRIVACY_POLICY_URL,
						)
					}}
					style={styles.fullButton}
					accessibilityLabel={t('settings.privacyPolicyA11y')}
				/>
				<AppButton
					label={t('settings.website')}
					variant="ghost"
					onPress={() => {
						void Linking.openURL(DEVELOPER_WEBSITE_URL)
					}}
					style={styles.fullButton}
					accessibilityLabel={t('settings.websiteA11y')}
				/>
			</SurfaceCard>
		</Screen>
	)
}

const styles = StyleSheet.create({
	title: {
		...typography.title,
		marginBottom: spacing.md,
	},
	body: {
		...typography.body,
	},
	section: {
		...typography.label,
		marginTop: spacing.md,
		marginBottom: spacing.sm,
		textTransform: 'uppercase',
		letterSpacing: 0.4,
	},
	card: {
		marginBottom: spacing.sm,
		gap: spacing.sm,
	},
	rowLabel: {
		...typography.label,
	},
	rowGap: {
		marginTop: spacing.xs,
	},
	chipRow: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: spacing.xs,
	},
	chip: {
		minHeight: touchTarget.min,
		paddingHorizontal: spacing.md,
	},
	fullButton: {
		alignSelf: 'stretch',
		minHeight: touchTarget.min,
	},
	stepperRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: spacing.sm,
	},
	stepperBtn: {
		minWidth: touchTarget.min,
		minHeight: touchTarget.min,
	},
	stepperValue: {
		...typography.bodyStrong,
		minWidth: 96,
		textAlign: 'center',
	},
	status: {
		...typography.caption,
		marginTop: spacing.xs,
	},
	privacyLine: {
		...typography.body,
	},
	aboutTitle: {
		...typography.bodyStrong,
	},
	aboutLine: {
		...typography.caption,
	},
})
