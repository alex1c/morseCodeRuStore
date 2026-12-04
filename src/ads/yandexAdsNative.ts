/**
 * Lazy Yandex Mobile Ads native bridge access.
 * Keeps imports resilient when the native module is missing (tests / Expo Go).
 */

import type { ComponentType } from 'react'
import { Platform } from 'react-native'

export type YandexAdsBridge = {
	MobileAds: {
		initialize: () => Promise<void>
		enableLogging: (enable: boolean) => void
		enableDebugErrorIndicator: (enable: boolean) => void
		setUserConsent: (consent: boolean) => void
		setLocationConsent: (consent: boolean) => void
		setAgeRestrictedUser: (restricted: boolean) => void
		pluginVersion: string
	}
	BannerView: ComponentType<{
		size: unknown
		adRequest: { adUnitId: string }
		onAdLoaded?: () => void
		onAdFailedToLoad?: (event: unknown) => void
		onAdImpression?: (event?: unknown) => void
		onAdClicked?: () => void
		onAdClose?: () => void
		style?: object
	}>
	BannerAdSize: {
		stickySize: (width: number) => Promise<unknown>
	}
	InterstitialAdLoader: {
		create: () => Promise<{
			loadAd: (params: { adUnitId: string }) => Promise<{
				show: () => Promise<void>
				onAdShown?: (() => void) | null
				onAdImpression?: ((impressionData?: unknown) => void) | null
				onAdDismissed?: (() => void) | null
				onAdFailedToShow?: ((error?: unknown) => void) | null
			}>
		}>
	}
}

let cached: YandexAdsBridge | null | undefined

export function loadYandexAds (): YandexAdsBridge | null {
	if (Platform.OS !== 'android' && Platform.OS !== 'ios') {
		cached = null
		return null
	}
	if (cached !== undefined) {
		return cached
	}
	try {
		// eslint-disable-next-line @typescript-eslint/no-require-imports
		const mod = require('yandex-mobile-ads') as YandexAdsBridge
		cached = mod
		return mod
	} catch {
		cached = null
		return null
	}
}

/** @deprecated Prefer loadYandexAds — kept for older Morse imports. */
export function getYandexAdsModule (): YandexAdsBridge | null {
	return loadYandexAds()
}

/** Test helper — clear the lazy cache. */
export function __resetYandexAdsCacheForTests (): void {
	cached = undefined
}

export function resetYandexAdsModuleCache (): void {
	cached = undefined
}

/**
 * Best-effort initialize — used by tests / legacy callers.
 * Prefer AdsProvider for production cold start (consent-ordered).
 */
export async function initializeYandexAds (): Promise<void> {
	const mod = loadYandexAds()
	if (!mod) {
		return
	}
	try {
		mod.MobileAds.setLocationConsent(false)
		await mod.MobileAds.initialize()
	} catch {
		// Native SDK unavailable — ads stay disabled.
	}
}
