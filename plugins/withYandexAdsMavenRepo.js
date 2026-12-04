const { createRunOncePlugin, withProjectBuildGradle, withSettingsGradle } =
	require('@expo/config-plugins')

/**
 * Adds the Yandex Mobile Ads Maven repository required for SDK 8.5+.
 * Does NOT add mobileads-mediation or AdMob serving adapters.
 */

const YANDEX_MAVEN_BLOCK = `
        maven {
            url 'https://ads.maven.yandex.net/'
            content {
                includeGroup 'com.yandex.android'
                includeGroupAndSubgroups 'com.yandex.ads'
            }
        }`

const MARKER = 'ads.maven.yandex.net'

function ensureYandexMavenInRepositoriesBlock (contents) {
	if (contents.includes(MARKER)) {
		return contents
	}
	if (contents.includes('dependencyResolutionManagement')) {
		return contents.replace(
			/(dependencyResolutionManagement\s*\{[\s\S]*?repositories\s*\{)/,
			`$1${YANDEX_MAVEN_BLOCK}`,
		)
	}
	if (contents.includes('allprojects')) {
		return contents.replace(
			/(allprojects\s*\{[\s\S]*?repositories\s*\{)/,
			`$1${YANDEX_MAVEN_BLOCK}`,
		)
	}
	return contents
}

function withYandexAdsMavenRepo (config) {
	config = withSettingsGradle(config, (cfg) => {
		cfg.modResults.contents = ensureYandexMavenInRepositoriesBlock(
			cfg.modResults.contents,
		)
		return cfg
	})
	config = withProjectBuildGradle(config, (cfg) => {
		cfg.modResults.contents = ensureYandexMavenInRepositoriesBlock(
			cfg.modResults.contents,
		)
		return cfg
	})
	return config
}

module.exports = createRunOncePlugin(
	withYandexAdsMavenRepo,
	'morse-yandex-ads-maven-repo',
	'1.0.0',
)
