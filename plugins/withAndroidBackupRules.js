const {
	createRunOncePlugin,
	withAndroidManifest,
	AndroidConfig,
} = require('@expo/config-plugins')
const fs = require('fs')
const path = require('path')

const MARKER = 'withAndroidBackupRules'
const TEMPLATE_DIR = path.join(__dirname, 'android-backup')

const VALID_DOMAINS = new Set([
	'root',
	'file',
	'database',
	'sharedpref',
	'external',
	'device_file',
	'device_database',
	'device_sharedpref',
	'device_root',
])

/**
 * Keep learning progress and settings on Android Auto Backup using the
 * standard include domains. Platform already omits cache / no_backup dirs.
 * Consent flags live in the same AsyncStorage backend and are therefore
 * included; they stay editable in Settings after restore.
 */
function assertBackupXml (label, xml) {
	const domains = [
		...xml.matchAll(/<(include|exclude)\b[^>]*\bdomain="([^"]+)"/g),
	].map((match) => match[2])
	for (const domain of domains) {
		if (!VALID_DOMAINS.has(domain)) {
			throw new Error(
				`${MARKER}: invalid domain "${domain}" in ${label}`,
			)
		}
	}
	if (domains.includes('cache')) {
		throw new Error(`${MARKER}: cache domain is not valid in ${label}`)
	}
	if (/<exclude\b/.test(xml)) {
		throw new Error(
			`${MARKER}: excludes are unused; keep include-only rules in ${label}`,
		)
	}
}

function ensureXmlAssets (projectRoot) {
	const xmlDir = path.join(
		projectRoot,
		'android',
		'app',
		'src',
		'main',
		'res',
		'xml',
	)
	fs.mkdirSync(xmlDir, { recursive: true })

	const extraction = fs.readFileSync(
		path.join(TEMPLATE_DIR, 'data_extraction_rules.xml'),
		'utf8',
	)
	const fullBackup = fs.readFileSync(
		path.join(TEMPLATE_DIR, 'backup_rules.xml'),
		'utf8',
	)
	assertBackupXml('data_extraction_rules.xml', extraction)
	assertBackupXml('backup_rules.xml', fullBackup)

	fs.writeFileSync(
		path.join(xmlDir, 'data_extraction_rules.xml'),
		extraction,
		'utf8',
	)
	fs.writeFileSync(path.join(xmlDir, 'backup_rules.xml'), fullBackup, 'utf8')
}

function withAndroidBackupRules (config) {
	return withAndroidManifest(config, (mod) => {
		ensureXmlAssets(mod.modRequest.projectRoot)
		const app = AndroidConfig.Manifest.getMainApplicationOrThrow(
			mod.modResults,
		)
		app.$['android:allowBackup'] = 'true'
		app.$['android:fullBackupContent'] = '@xml/backup_rules'
		app.$['android:dataExtractionRules'] = '@xml/data_extraction_rules'
		return mod
	})
}

module.exports = createRunOncePlugin(
	withAndroidBackupRules,
	MARKER,
	'1.0.1',
)
