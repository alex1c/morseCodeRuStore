const {
	createRunOncePlugin,
	withAndroidManifest,
	AndroidConfig,
} = require('@expo/config-plugins')
const fs = require('fs')
const path = require('path')

const MARKER = 'withAndroidBackupRules'

/**
 * Keep learning progress eligible for Android Auto Backup while documenting
 * that privacy choices remain user-editable. Attach data-extraction rules so
 * cache / no_backup paths stay excluded from cloud restore.
 */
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

	const extraction = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
	<!-- Learning progress and settings may restore with the Google account. -->
	<cloud-backup>
		<include domain="sharedpref" path="." />
		<include domain="database" path="." />
		<include domain="file" path="." />
		<exclude domain="root" path="no_backup" />
		<exclude domain="file" path="no_backup/" />
		<exclude domain="cache" path="." />
	</cloud-backup>
	<device-transfer>
		<include domain="sharedpref" path="." />
		<include domain="database" path="." />
		<include domain="file" path="." />
		<exclude domain="root" path="no_backup" />
		<exclude domain="file" path="no_backup/" />
		<exclude domain="cache" path="." />
	</device-transfer>
</data-extraction-rules>
`

	const fullBackup = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
	<!-- Preserve learning progress; cache and no_backup stay local-only. -->
	<include domain="sharedpref" path="." />
	<include domain="database" path="." />
	<include domain="file" path="." />
	<exclude domain="root" path="no_backup" />
	<exclude domain="file" path="no_backup/" />
	<exclude domain="cache" path="." />
</full-backup-content>
`

	fs.writeFileSync(
		path.join(xmlDir, 'data_extraction_rules.xml'),
		extraction,
		'utf8',
	)
	fs.writeFileSync(
		path.join(xmlDir, 'backup_rules.xml'),
		fullBackup,
		'utf8',
	)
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
	'1.0.0',
)
