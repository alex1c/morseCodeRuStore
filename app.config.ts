import type { ConfigContext, ExpoConfig } from 'expo/config'

/**
 * Expo app config — overlays store / QA identity onto static app.json.
 *
 * Production:
 *   APP_VARIANT=production
 *   APP_STORE=rustore|googleplay
 *
 * QA standalone APK:
 *   APP_VARIANT=qa
 *   APP_STORE=rustore|googleplay
 */

type StoreId = 'rustore' | 'googleplay'

function resolveStoreIdForConfig (
	raw: string | undefined,
	options: { requireExplicit: boolean; developmentDefault: StoreId },
): StoreId {
	const trimmed = raw?.trim().toLowerCase()
	if (trimmed === 'rustore' || trimmed === 'googleplay') {
		return trimmed
	}
	if (options.requireExplicit) {
		throw new Error(
			`APP_STORE must be "rustore" or "googleplay" for production (got: ${JSON.stringify(raw ?? '')})`,
		)
	}
	if (trimmed === undefined || trimmed === '') {
		return options.developmentDefault
	}
	throw new Error(
		`Invalid APP_STORE value: ${JSON.stringify(raw)}. Expected "rustore" or "googleplay".`,
	)
}

export default ({ config }: ConfigContext): ExpoConfig => {
	const variantRaw = process.env.APP_VARIANT?.trim().toLowerCase()
	if (
		variantRaw &&
		variantRaw !== 'production' &&
		variantRaw !== 'qa' &&
		variantRaw !== 'development'
	) {
		throw new Error(
			`Unknown APP_VARIANT: ${JSON.stringify(process.env.APP_VARIANT)}. Expected production|qa|development.`,
		)
	}
	const isProduction = variantRaw === 'production'
	const isQa = variantRaw === 'qa'
	const storeId = resolveStoreIdForConfig(process.env.APP_STORE, {
		requireExplicit: isProduction || isQa,
		developmentDefault: 'rustore',
	})

	const previousExtra =
		config.extra && typeof config.extra === 'object' ? config.extra : {}

	const appVariant = isProduction
		? 'production'
		: isQa
			? 'qa'
			: 'development'

	// RuStore keeps the published Russian launcher name. Play uses English
	// as the default; locale-specific launcher labels are applied by plugin.
	const baseName =
		storeId === 'googleplay'
			? 'Morse Trainer'
			: ((config as ExpoConfig).name ?? 'Морзе-тренер')

	const plugins = [
		...((config.plugins as ExpoConfig['plugins']) ?? []),
		'./plugins/withYandexAdsMavenRepo.js',
		'./plugins/withYandexAdsManualInit.js',
		'./plugins/withQaApplicationId.js',
		'./plugins/withPlayLocalizedAppName.js',
		'./plugins/withProductionSigning.js',
		'./plugins/withAndroidBackupRules.js',
	]

	const next: ExpoConfig = {
		...(config as ExpoConfig),
		name: isQa ? `${baseName} QA` : baseName,
		scheme: isQa ? 'morsecodetrainerqa' : config.scheme,
		plugins,
		extra: {
			...previousExtra,
			appVariant,
			storeId,
			qaApplicationId: isQa
				? 'com.calculatorplatform.morsecodetrainer.qa'
				: undefined,
		},
	}

	return next
}
