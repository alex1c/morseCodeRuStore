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
			cancelLoading?: () => Promise<void>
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
/** Test-only override — bypasses Platform/require. */
let testOverride: YandexAdsBridge | null | undefined

export function loadYandexAds (): YandexAdsBridge | null {
	if (testOverride !== undefined) {
		return testOverride
	}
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

/** Inject a mock bridge for integration tests (R11-02). */
export function __setYandexAdsModuleForTests (
	mod: YandexAdsBridge | null | undefined,
): void {
	testOverride = mod
}

/** @deprecated Prefer loadYandexAds — kept for older Morse imports. */
export function getYandexAdsModule (): YandexAdsBridge | null {
	return loadYandexAds()
}

/** Test helper — clear the lazy cache. */
export function __resetYandexAdsCacheForTests (): void {
	cached = undefined
	testOverride = undefined
}

export function resetYandexAdsModuleCache (): void {
	cached = undefined
	testOverride = undefined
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
