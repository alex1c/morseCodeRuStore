/**
 * Root application entry — theme + bootstrap + ads + navigation.
 */

import { useEffect, useRef } from 'react'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { ANALYTICS_EVENTS, trackAnalyticsEvent } from '@/src/analytics'
import {
	applyAppMetricaStatisticsPermission,
	initializeAppMetrica,
} from '@/src/analytics/appMetricaAdapter'
import { AdsProvider } from '@/src/ads'
import {
	AppBootstrapProvider,
	useAppBootstrap,
} from '@/src/features/bootstrap/AppBootstrap'
import { TorchHost } from '@/src/features/morseOutput'
import { RootNavigator } from '@/src/navigation'
import { I18nProvider } from '@/src/i18n'
import { ThemeProvider } from '@/src/theme'
import { bootstrapRustoreAdsConsent } from '@/src/privacy/rustore-ads-consent'
import { ConsentModal } from '@/src/privacy/ConsentModal'
import {
	getOptionalSdkPermissions,
	subscribeOptionalSdkPermissions,
} from '@/src/privacy/optional-sdk-sync'

function AppShell () {
	const { preferences } = useAppBootstrap()

	return (
		<ThemeProvider preference={preferences.themePreference}>
			<StatusBar style="auto" />
			{/* Remount stack when onboarding flips so initial route stays correct. */}
			<RootNavigator
				key={preferences.onboardingCompleted ? 'main' : 'onboarding'}
				onboardingCompleted={preferences.onboardingCompleted}
			/>
			{/* Off-screen camera host for flashlight Morse (permission on demand). */}
			<TorchHost />
		</ThemeProvider>
	)
}

export default function App () {
	const appOpenSentRef = useRef(false)

	useEffect(() => {
		let cancelled = false
		void (async () => {
			try {
				// Consent bootstrap before any AppMetrica activation / APP_OPEN.
				await bootstrapRustoreAdsConsent()
				if (cancelled) {
					return
				}
				applyAppMetricaStatisticsPermission()
				initializeAppMetrica()
				if (
					getOptionalSdkPermissions().analyticsAllowed &&
					!appOpenSentRef.current
				) {
					appOpenSentRef.current = true
					trackAnalyticsEvent(ANALYTICS_EVENTS.APP_OPEN)
				}
			} catch {
				// Analytics must never block first paint.
			}
		})()

		return subscribeOptionalSdkPermissions((next) => {
			applyAppMetricaStatisticsPermission()
			// Later enablement: send APP_OPEN once if never sent and now allowed.
			if (
				next.analyticsAllowed &&
				!appOpenSentRef.current
			) {
				appOpenSentRef.current = true
				initializeAppMetrica()
				trackAnalyticsEvent(ANALYTICS_EVENTS.APP_OPEN)
			}
		})
	}, [])

	return (
		<SafeAreaProvider>
			<AdsProvider>
				<I18nProvider>
					<AppBootstrapProvider>
						<AppShell />
						<ConsentModal />
					</AppBootstrapProvider>
				</I18nProvider>
			</AdsProvider>
		</SafeAreaProvider>
	)
}
