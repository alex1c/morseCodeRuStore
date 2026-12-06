/**
 * App identity + release links — keep APP_VERSION in sync with app.json / package.json.
 * Store-specific values are sourced from src/config/store.ts.
 * The current UI still consumes these RuStore-facing constants unchanged.
 */

import {
	ANDROID_PACKAGE_ID,
	DEVELOPER_WEBSITE_URL as STORE_DEVELOPER_WEBSITE_URL,
	PUBLISHED_PRIVACY_POLICY_URL,
	SUPPORT_EMAIL as STORE_SUPPORT_EMAIL,
	getStoreConfig,
} from '@/src/config/store'

const RUSTORE = getStoreConfig('rustore')

/** Final user-facing product name (current listing / launcher label). */
export const APP_DISPLAY_NAME = RUSTORE.appDisplayName

/** Short category / subtitle description (not the launcher title). */
export const APP_DESCRIPTION = 'Тренажёр азбуки Морзе'

export const APP_DEVELOPER = 'ForestMusic'
export const APP_VERSION = '1.1.0'
export const APP_PACKAGE = ANDROID_PACKAGE_ID

/** Developer site (ForestMusic infrastructure). */
export const DEVELOPER_WEBSITE_URL = STORE_DEVELOPER_WEBSITE_URL

/**
 * Production privacy policy URL on ForestMusic domain.
 * Page content lives in release-artifacts/privacy/ until published to this path.
 */
export const PRIVACY_POLICY_URL = PUBLISHED_PRIVACY_POLICY_URL

/** Support contact used on privacy page / store questionnaire. */
export const SUPPORT_EMAIL = STORE_SUPPORT_EMAIL
