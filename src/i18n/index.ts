export type { AppLocale, LocalePreference } from './locale'
export {
	APP_LOCALES,
	LOCALE_PREFERENCES,
	LOCALE_NATIVE_NAMES,
	isAppLocale,
	isLocalePreference,
	mapSystemLanguageTag,
	normalizeLocalePreference,
	resolveAppLocale,
	toIntlLocale,
} from './locale'
export type { MessageKey, MessageCatalog } from './dictionaries'
export { catalogs, assertCatalogCompleteness } from './dictionaries'
export { translate, createTranslator } from './translate'
export type { TranslateParams } from './translate'
export { pluralCategory, selectPlural } from './plural'
export {
	getDeviceLanguageTag,
	resolveLocaleFromPreference,
} from './device-locale'
export {
	readUiPreferences,
	writeUiPreferences,
	normalizeUiPreferences,
	defaultLocalePreferenceForStore,
	defaultUiPreferences,
	UI_PREFERENCES_STORAGE_KEY,
} from './preferences'
export type { UiPreferences } from './preferences'
export { I18nProvider, useI18n, useOptionalI18n } from './provider'
export {
	localizedCourseTitle,
	localizedLessonGroup,
	localizedLessonTitle,
	localizedLearningTopics,
	localizedDailyMixSummary,
	displayedAppName,
	localizeLessonResultCopy,
	localizeBackupError,
	localizePlaybackError,
	localizePracticeBlockReason,
} from './content'
