/**
 * Nested protected-flow depth for backup / privacy / critical dialogs.
 */

import { useEffect } from 'react'

import { useAds } from './AdsProvider'

/** Enter protected flow for the lifetime of the mounting component. */
export function useAdsProtectedFlow (active = true): void {
	const { enterProtected, exitProtected } = useAds()
	useEffect(() => {
		if (!active) {
			return
		}
		enterProtected()
		return () => {
			exitProtected()
		}
	}, [active, enterProtected, exitProtected])
}

/** Sync a boolean flag into ads session (training / onboarding). */
export function useAdsProtectionFlag (
	kind: 'training' | 'onboarding' | 'audio',
	active: boolean,
): void {
	const { setTrainingActive, setOnboarding, setAudioActive } = useAds()
	useEffect(() => {
		if (kind === 'training') {
			setTrainingActive(active)
			return () => {
				setTrainingActive(false)
			}
		}
		if (kind === 'audio') {
			setAudioActive(active)
			return () => {
				setAudioActive(false)
			}
		}
		setOnboarding(active)
		return () => {
			setOnboarding(false)
		}
	}, [
		active,
		kind,
		setAudioActive,
		setOnboarding,
		setTrainingActive,
	])
}
