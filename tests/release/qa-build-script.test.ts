import fs from 'fs'
import path from 'path'

describe('build-qa-apk.ps1 fail-fast harness', () => {
	const scriptPath = path.join(
		__dirname,
		'..',
		'..',
		'scripts',
		'build-qa-apk.ps1',
	)
	const source = fs.readFileSync(scriptPath, 'utf8')

	test('checks LASTEXITCODE after external commands', () => {
		expect(source).toContain('Assert-LastExitCode')
		expect(source).toContain('$LASTEXITCODE')
		expect(source).toContain("Assert-LastExitCode -Step 'expo prebuild'")
		expect(source).toContain(
			"Assert-LastExitCode -Step 'gradlew assembleRelease'",
		)
	})

	test('restores environment in finally', () => {
		expect(source).toContain('finally')
		expect(source).toContain('$previousVariant')
		expect(source).toContain('$previousStore')
	})

	test('does not trust stale android tree or APK as success', () => {
		expect(source).toContain('Removing existing android/')
		expect(source).toContain('looks stale')
		expect(source).toMatch(/morsecodetrainer(\\.|\.)qa/)
	})

	test('validates QA config before prebuild', () => {
		expect(source).toContain('validate-release-config.cjs --qa')
	})
})
