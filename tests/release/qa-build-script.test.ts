import fs from 'fs'
import path from 'path'

describe('build-qa-apk.ps1 fail-fast + workspace safety', () => {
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

	test('uses isolated workspace — does not delete owner android/', () => {
		expect(source).toContain('IsolatedRoot')
		expect(source).toContain('morse-qa-build-')
		expect(source).not.toMatch(
			/Remove-Item -LiteralPath '\.\\android' -Recurse/,
		)
		expect(source).toMatch(/morsecodetrainer(\\.|\.)qa/)
	})

	test('records build start before commands; rejects stale APK', () => {
		expect(source).toContain('$BuildStartedAt = Get-Date')
		expect(source).toContain('looks stale')
	})

	test('validates QA config before prebuild', () => {
		expect(source).toContain('validate-release-config.cjs --qa')
	})
})
