/**
 * Authoritative application identity for ads / QA gates.
 * Embedded `extra.appVariant` is the source of truth for release/QA APKs.
 */

import Constants from 'expo-constants'

export type AppVariant = 'production' | 'qa' | 'development'

let testOverride: AppVariant | null = null

/** Test-only override so Jest can pin identity without Expo Constants. */
export function setAppVariantForTests (variant: AppVariant | null): void {
	testOverride = variant
}

function readEmbeddedAppVariant (): string | undefined {
	const extra = Constants.expoConfig?.extra as
		| { appVariant?: string }
		| undefined
	return extra?.appVariant
}

function normalizeVariant (raw: string | undefined | null): AppVariant | null {
	const trimmed = raw?.trim().toLowerCase()
	if (
		trimmed === 'production' ||
		trimmed === 'qa' ||
		trimmed === 'development'
	) {
		return trimmed
	}
	return null
}

/**
 * Resolve authoritative app variant.
 * When embedded/APP_VARIANT is production, EXPO_PUBLIC QA flags cannot elevate.
 */
export function resolveAuthoritativeAppVariant (
	options: {
		embedded?: string | undefined
		appVariantEnv?: string | undefined
		expoPublicVariant?: string | undefined
		isDev?: boolean
	} = {},
): AppVariant {
	if (testOverride) {
		return testOverride
	}
	const embedded = normalizeVariant(
		options.embedded ?? readEmbeddedAppVariant(),
	)
	if (embedded) {
		return embedded
	}
	const appEnv = normalizeVariant(
		options.appVariantEnv ??
			(typeof process !== 'undefined' ? process.env.APP_VARIANT : undefined),
	)
	if (appEnv) {
		return appEnv
	}
	const pub = normalizeVariant(
		options.expoPublicVariant ??
			(typeof process !== 'undefined'
				? process.env.EXPO_PUBLIC_APP_VARIANT
				: undefined),
	)
	if (pub) {
		return pub
	}
	if (options.isDev ?? (typeof __DEV__ !== 'undefined' && __DEV__)) {
		return 'development'
	}
	return 'development'
}

export function isProductionAppIdentity (
	variant: AppVariant = resolveAuthoritativeAppVariant(),
): boolean {
	return variant === 'production'
}

export function isQaAppIdentity (
	variant: AppVariant = resolveAuthoritativeAppVariant(),
): boolean {
	return variant === 'qa'
}
