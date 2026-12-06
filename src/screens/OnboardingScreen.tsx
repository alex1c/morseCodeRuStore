/**
 * First-run onboarding — short 3-step intro before the home screen.
 */

import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { NativeStackScreenProps } from '@react-navigation/native-stack'

import { Screen } from '@/src/components/Screen'
import { AppButton, SurfaceCard } from '@/src/components/ui'
import {
	ANALYTICS_EVENTS,
	mapAlphabet,
	trackAnalyticsEvent,
} from '@/src/analytics'
import type { RootStackParamList } from '@/src/navigation/types'
import {
	defaultAlphabetForNewUser,
	saveSelectedAlphabet,
	updateUserPreferences,
} from '@/src/storage'
import { spacing, typography, useTheme } from '@/src/theme'
import { useOptionalI18n } from '@/src/i18n'
import type { SelectedAlphabet } from '@/src/types'
import { useAds } from '@/src/ads'
import { useAppBootstrap } from '@/src/features/bootstrap/AppBootstrap'

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>

type OnboardingStep = 0 | 1 | 2

const OPTION_VALUES: SelectedAlphabet[] = ['RU', 'LATIN', 'BOTH']
const INTRO_BULLET_KEYS = [
	'onboarding.bullet.lessons',
	'onboarding.bullet.receive',
	'onboarding.bullet.transmit',
	'onboarding.bullet.errors',
] as const

export function OnboardingScreen ({ navigation }: Props) {
	const { t, locale, preference, setLocalePreference, nativeName } = useOptionalI18n()
	const { colors } = useTheme()
	const { refreshPreferences } = useAppBootstrap()
	const { setOnboarding } = useAds()
	const [step, setStep] = useState<OnboardingStep>(0)
	const [selected, setSelected] = useState<SelectedAlphabet>(() =>
		defaultAlphabetForNewUser(),
	)
	const optionTitle = (value: SelectedAlphabet) =>
		value === 'RU'
			? t('onboarding.alphabet.ru')
			: value === 'LATIN'
				? t('onboarding.alphabet.latin')
				: t('onboarding.alphabet.both')
	const optionHint = (value: SelectedAlphabet) =>
		value === 'RU'
			? t('onboarding.alphabet.ruHint')
			: value === 'LATIN'
				? t('onboarding.alphabet.latinHint')
				: t('onboarding.alphabet.bothHint')
	const [saving, setSaving] = useState(false)

	useEffect(() => {
		setOnboarding(true)
		return () => {
			setOnboarding(false)
		}
	}, [setOnboarding])

	/**
	 * Persist alphabet + onboardingCompleted, then leave onboarding.
	 * Skip paths also complete onboarding so the user is never blocked.
	 */
	const finishOnboarding = async (next: {
		goToLesson?: boolean
		alphabet?: SelectedAlphabet
	}) => {
		if (saving) {
			return
		}
		setSaving(true)
		try {
			const alphabet = next.alphabet ?? selected
			await saveSelectedAlphabet(alphabet)
			await refreshPreferences()
			trackAnalyticsEvent(ANALYTICS_EVENTS.ONBOARDING_COMPLETED)
			trackAnalyticsEvent(ANALYTICS_EVENTS.ALPHABET_SELECTED, {
				alphabet: mapAlphabet(alphabet),
			})
			if (next.goToLesson) {
				navigation.reset({
					index: 1,
					routes: [{ name: 'Home' }, { name: 'Lesson' }],
				})
			} else {
				navigation.reset({
					index: 0,
					routes: [{ name: 'Home' }],
				})
			}
		} finally {
			setSaving(false)
		}
	}

	/** Skip from welcome — mark done with current/default RU alphabet. */
	const handleSkipToHome = async () => {
		if (saving) {
			return
		}
		setSaving(true)
		try {
			await saveSelectedAlphabet(selected)
			// Belt-and-suspenders if storage already had alphabet without flag.
			await updateUserPreferences({ onboardingCompleted: true })
			await refreshPreferences()
			trackAnalyticsEvent(ANALYTICS_EVENTS.ONBOARDING_COMPLETED)
			trackAnalyticsEvent(ANALYTICS_EVENTS.ALPHABET_SELECTED, {
				alphabet: mapAlphabet(selected),
			})
			navigation.reset({
				index: 0,
				routes: [{ name: 'Home' }],
			})
		} finally {
			setSaving(false)
		}
	}

	if (step === 0) {
		return (
			<Screen>
				<Text style={[styles.title, { color: colors.textPrimary }]}>
					{t('onboarding.title')}
				</Text>
				<Text style={[styles.subtitle, { color: colors.textSecondary }]}>
					{t('onboarding.subtitle')}
				</Text>

				<SurfaceCard style={styles.bulletsCard}>
					{INTRO_BULLET_KEYS.map((key) => (
						<Text
							key={key}
							style={[styles.bullet, { color: colors.textPrimary }]}
						>
							• {t(key)}
						</Text>
					))}
				</SurfaceCard>

				<AppButton
					label={t('common.next')}
					onPress={() => setStep(1)}
					style={styles.primary}
				/>
				<AppButton
					label={saving ? t('common.saving') : t('common.home')}
					variant="ghost"
					disabled={saving}
					onPress={() => {
						void handleSkipToHome()
					}}
					style={styles.secondary}
				/>
			</Screen>
		)
	}

	if (step === 1) {
		return (
			<Screen>
				<Text style={[styles.title, { color: colors.textPrimary }]}>
					{t('onboarding.chooseTitle')}
				</Text>
				<Text style={[styles.subtitle, { color: colors.textSecondary }]}>
					{t('onboarding.chooseHint')}
				</Text>

				<View style={styles.options}>
					{OPTION_VALUES.map((value) => {
						const isActive = selected === value
						return (
							<AppButton
								key={value}
								label={optionTitle(value)}
								variant={isActive ? 'primary' : 'secondary'}
								onPress={() => setSelected(value)}
								style={styles.optionButton}
								accessibilityLabel={`${optionTitle(value)}. ${optionHint(value)}`}
							/>
						)
					})}
				</View>

				<SurfaceCard style={styles.hintCard}>
					<Text
						style={{
							color: colors.textSecondary,
							...typography.caption,
						}}
					>
						{optionHint(selected)}
					</Text>
				</SurfaceCard>

				<AppButton
					label={t('common.next')}
					onPress={() => setStep(2)}
					style={styles.primary}
				/>
				<AppButton
					label={t('common.back')}
					variant="ghost"
					onPress={() => setStep(0)}
					style={styles.secondary}
				/>
			</Screen>
		)
	}

	return (
		<Screen>
			<Text style={[styles.title, { color: colors.textPrimary }]}>
				{t('onboarding.methodTitle')}
			</Text>
			<Text style={[styles.subtitle, { color: colors.textSecondary }]}>
				{t('onboarding.methodBody')}
			</Text>

			<AppButton
				label={saving ? t('common.saving') : t('onboarding.startLesson')}
				disabled={saving}
				onPress={() => {
					void finishOnboarding({ goToLesson: true })
				}}
				style={styles.primary}
			/>
			<AppButton
				label={saving ? t('common.saving') : t('common.home')}
				variant="secondary"
				disabled={saving}
				onPress={() => {
					void finishOnboarding({ goToLesson: false })
				}}
				style={styles.secondary}
			/>
			<AppButton
				label={t('common.back')}
				variant="ghost"
				disabled={saving}
				onPress={() => setStep(1)}
				style={styles.secondary}
			/>
		</Screen>
	)
}

const styles = StyleSheet.create({
	title: {
		...typography.display,
		marginBottom: spacing.sm,
	},
	subtitle: {
		...typography.body,
		marginBottom: spacing.xl,
	},
	bulletsCard: {
		marginBottom: spacing.xl,
		gap: spacing.sm,
	},
	bullet: {
		...typography.body,
	},
	options: {
		gap: spacing.sm,
		marginBottom: spacing.lg,
	},
	optionButton: {
		alignSelf: 'stretch',
	},
	hintCard: {
		marginBottom: spacing.xl,
	},
	primary: {
		alignSelf: 'stretch',
		marginBottom: spacing.sm,
	},
	secondary: {
		alignSelf: 'stretch',
		marginBottom: spacing.sm,
	},
})
