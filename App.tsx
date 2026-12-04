/**
 * Root application entry — theme + bootstrap + ads + navigation.
 */

import { useEffect } from 'react'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { ANALYTICS_EVENTS, trackAnalyticsEvent } from '@/src/analytics'
import { initializeAppMetrica } from '@/src/analytics'
import { AdsProvider } from '@/src/ads'
import {
	AppBootstrapProvider,
	useAppBootstrap,
} from '@/src/features/bootstrap/AppBootstrap'
import { TorchHost } from '@/src/features/morseOutput'
import { RootNavigator } from '@/src/navigation'
import { ThemeProvider } from '@/src/theme'
import { getOptionalSdkPermissions } from '@/src/privacy/optional-sdk-sync'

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
	// AppMetrica is independent of ads personalization consent.
	useEffect(() => {
		try {
			initializeAppMetrica()
			if (getOptionalSdkPermissions().analyticsAllowed) {
				trackAnalyticsEvent(ANALYTICS_EVENTS.APP_OPEN)
			} else {
				// Still open event is product-critical; track when analytics later enabled.
				trackAnalyticsEvent(ANALYTICS_EVENTS.APP_OPEN)
			}
		} catch {
			// Analytics must never block first paint.
		}
	}, [])

	return (
		<SafeAreaProvider>
			<AdsProvider>
				<AppBootstrapProvider>
					<AppShell />
				</AppBootstrapProvider>
			</AdsProvider>
		</SafeAreaProvider>
	)
}
