const fs = require('fs')
const path = require('path')
const {
	AndroidConfig,
	createRunOncePlugin,
	withDangerousMod,
	withStringsXml,
} = require('@expo/config-plugins')

/**
 * Google Play launcher labels for the 10 interface languages.
 * RuStore builds keep the published Russian name from app.json.
 */
const PLAY_APP_NAMES = {
	en: 'Morse Trainer',
	ru: 'Морзе-тренер',
	de: 'Morse-Trainer',
	es: 'Entrenador Morse',
	fr: 'Entraîneur Morse',
	'pt-BR': 'Treinador Morse',
	it: 'Allenatore Morse',
	pl: 'Trener Morse’a',
	tr: 'Mors Eğitmeni',
	id: 'Pelatih Morse',
}

const LOCALE_FOLDERS = {
	ru: 'values-ru',
	de: 'values-de',
	es: 'values-es',
	fr: 'values-fr',
	'pt-BR': 'values-pt-rBR',
	it: 'values-it',
	pl: 'values-pl',
	tr: 'values-tr',
	id: 'values-in',
}

function localizedName (locale, isQa) {
	const base = PLAY_APP_NAMES[locale]
	return isQa ? `${base} QA` : base
}

function writeLocaleAppName (resRoot, folder, value) {
	const dir = path.join(resRoot, folder)
	fs.mkdirSync(dir, { recursive: true })
	const escaped = String(value)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/'/g, "\\'")
	fs.writeFileSync(
		path.join(dir, 'strings.xml'),
		`<?xml version="1.0" encoding="utf-8"?>\n<resources>\n  <string name="app_name">${escaped}</string>\n</resources>\n`,
		'utf8',
	)
}

function withPlayLocalizedAppName (config) {
	const storeId = (process.env.APP_STORE || '').trim().toLowerCase()
	if (storeId !== 'googleplay') {
		return config
	}
	const isQa = (process.env.APP_VARIANT || '').trim().toLowerCase() === 'qa'

	config = withStringsXml(config, (mod) => {
		mod.modResults = AndroidConfig.Strings.setStringItem(
			[
				AndroidConfig.Resources.buildResourceItem({
					name: 'app_name',
					value: localizedName('en', isQa),
					translatable: false,
				}),
			],
			mod.modResults,
		)
		return mod
	})

	return withDangerousMod(config, [
		'android',
		async (mod) => {
			const resRoot = path.join(
				mod.modRequest.platformProjectRoot,
				'app',
				'src',
				'main',
				'res',
			)
			for (const [locale, folder] of Object.entries(LOCALE_FOLDERS)) {
				writeLocaleAppName(resRoot, folder, localizedName(locale, isQa))
			}
			return mod
		},
	])
}

module.exports = createRunOncePlugin(
	withPlayLocalizedAppName,
	'morse-play-localized-app-name',
	'1.0.0',
)
module.exports.PLAY_APP_NAMES = PLAY_APP_NAMES
module.exports.LOCALE_FOLDERS = LOCALE_FOLDERS
module.exports.localizedName = localizedName
