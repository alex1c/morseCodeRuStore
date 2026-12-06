/**
 * Google Play first-run consent surface.
 * Collects analytics and personalization separately. Ads stay available
 * after a recorded decision. There is no global ads kill switch.
 */

import { useEffect, useState } from 'react'
import {
	Linking,
	Modal,
	ScrollView,
	StyleSheet,
	Switch,
	Text,
	View,
	useWindowDimensions,
} from 'react-native'

import { useAds } from '@/src/ads'
import { AppButton } from '@/src/components/ui'
import { PRIVACY_POLICY_URL } from '@/src/constants/app'
import { getActiveStoreId } from '@/src/config/active-store'
import { useOptionalI18n } from '@/src/i18n'
import { spacing, typography, useTheme } from '@/src/theme'
import {
	acknowledgeMonetizationNotice,
	isPlayConsentPending,
	readRustoreAdsConsent,
} from './rustore-ads-consent'
import { resolveRegionalAdsPolicy } from './regional-ads-policy'

export function ConsentModal () {
	const { t, locale } = useOptionalI18n()
	const { colors } = useTheme()
	const { enterProtected, exitProtected } = useAds()
	const { height } = useWindowDimensions()
	const [ready, setReady] = useState(false)
	const [pending, setPending] = useState(false)
	const [analyticsOn, setAnalyticsOn] = useState(false)
	const [personalizationOn, setPersonalizationOn] = useState(false)
	const policy = resolveRegionalAdsPolicy({ storeId: getActiveStoreId() })
	const showPersonalization = policy.firstRunShowsPersonalizationChoice

	useEffect(() => {
		let active = true
		void (async () => {
			const consent = await readRustoreAdsConsent()
			if (!active) {
				return
			}
			setPending(isPlayConsentPending(consent))
			setReady(true)
		})()
		return () => {
			active = false
		}
	}, [])

	const visible = ready && pending

	useEffect(() => {
		if (!visible) {
			return
		}
		enterProtected()
		return () => {
			exitProtected()
		}
	}, [visible, enterProtected, exitProtected])

	if (!visible) {
		return null
	}

	const save = async (input: {
		analyticsAllowed: boolean
		yandexUserConsent: boolean
	}) => {
		await acknowledgeMonetizationNotice(input)
		setPending(false)
	}

	return (
		<Modal visible animationType="fade" transparent statusBarTranslucent>
			<View style={styles.backdrop}>
				<View
					style={[
						styles.card,
						{
							backgroundColor: colors.surface,
							borderColor: colors.border,
						},
					]}
				>
					<ScrollView
						style={{ maxHeight: Math.round(height * 0.82) }}
						contentContainerStyle={styles.content}
					>
						<Text style={[styles.title, { color: colors.textPrimary }]}>
							{t('consent.title')}
						</Text>
						<Text style={[styles.body, { color: colors.textPrimary }]}>
							{t('consent.notice')}
						</Text>
						<Text style={[styles.help, { color: colors.textSecondary }]}>
							{t('consent.body')}
						</Text>
						<Text style={[styles.help, { color: colors.textTertiary }]}>
							{t('consent.notLegalGrant')}
						</Text>

						{showPersonalization ? (
							<View style={styles.row}>
								<View style={styles.rowText}>
									<Text
										style={[
											styles.label,
											{ color: colors.textPrimary },
										]}
									>
										{t('consent.personalization')}
									</Text>
									<Text
										style={[
											styles.help,
											{ color: colors.textSecondary },
										]}
									>
										{t('consent.personalizationHelp')}
									</Text>
								</View>
								<Switch
									value={personalizationOn}
									onValueChange={setPersonalizationOn}
									accessibilityLabel={t('consent.personalization')}
								/>
							</View>
						) : null}

						<View style={styles.row}>
							<View style={styles.rowText}>
								<Text
									style={[styles.label, { color: colors.textPrimary }]}
								>
									{t('consent.analytics')}
								</Text>
								<Text
									style={[
										styles.help,
										{ color: colors.textSecondary },
									]}
								>
									{t('consent.analyticsHelp')}
								</Text>
							</View>
							<Switch
								value={analyticsOn}
								onValueChange={setAnalyticsOn}
								accessibilityLabel={t('consent.analytics')}
							/>
						</View>

						<AppButton
							label={t('settings.privacyPolicy')}
							variant="secondary"
							onPress={() => {
								const url =
									locale === 'ru'
										? `${PRIVACY_POLICY_URL}/ru.html`
										: PRIVACY_POLICY_URL
								void Linking.openURL(url)
							}}
						/>
						<AppButton
							label={t('consent.continue')}
							onPress={() => {
								void save({
									analyticsAllowed: analyticsOn,
									yandexUserConsent: showPersonalization
										? personalizationOn
										: policy.defaultYandexUserConsent,
								})
							}}
						/>
						<AppButton
							label={t('consent.declineOptional')}
							variant="secondary"
							onPress={() => {
								void save({
									analyticsAllowed: false,
									yandexUserConsent: false,
								})
							}}
						/>
					</ScrollView>
				</View>
			</View>
		</Modal>
	)
}

const styles = StyleSheet.create({
	backdrop: {
		flex: 1,
		backgroundColor: 'rgba(0,0,0,0.45)',
		justifyContent: 'center',
		padding: spacing.lg,
	},
	card: {
		borderRadius: 16,
		borderWidth: 1,
		padding: spacing.lg,
	},
	content: {
		gap: spacing.sm,
		paddingBottom: spacing.md,
	},
	title: {
		...typography.title,
	},
	body: {
		...typography.body,
	},
	help: {
		...typography.caption,
	},
	label: {
		...typography.subtitle,
	},
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: spacing.md,
	},
	rowText: {
		flex: 1,
	},
})
