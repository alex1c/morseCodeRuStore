import { spawnSync } from 'child_process'
import path from 'path'

const script = path.join(
	__dirname,
	'..',
	'..',
	'scripts',
	'validate-release-config.cjs',
)

function run (
	args: string[],
	env: Record<string, string | undefined> = {},
) {
	return spawnSync(process.execPath, [script, ...args], {
		encoding: 'utf8',
		env: { ...process.env, ...env },
	})
}

describe('validate-release-config', () => {
	test('baseline passes without APP_VARIANT=production', () => {
		const result = run([], {
			APP_VARIANT: undefined,
			APP_STORE: undefined,
		})
		expect(result.status).toBe(0)
		expect(result.stdout).toContain('OK (baseline)')
	})

	test('soft validate with APP_VARIANT=production fails closed', () => {
		const result = run([], {
			APP_VARIANT: 'production',
			APP_STORE: 'rustore',
		})
		expect(result.status).not.toBe(0)
		expect(result.stderr + result.stdout).toMatch(/strict-production/i)
	})

	test('strict production positive', () => {
		const result = run(['--strict-production'], {
			APP_VARIANT: 'production',
			APP_STORE: 'rustore',
			EXPO_PUBLIC_QA_INTERSTITIAL_COOLDOWN_MS: undefined,
		})
		expect(result.status).toBe(0)
		expect(result.stdout).toContain('STRICT PRODUCTION OK')
	})

	test('strict production fails without APP_VARIANT', () => {
		const result = run(['--strict-production'], {
			APP_VARIANT: '',
			APP_STORE: 'rustore',
		})
		expect(result.status).not.toBe(0)
	})

	test('strict production fails on development identity', () => {
		const result = run(['--strict-production'], {
			APP_VARIANT: 'development',
			APP_STORE: 'rustore',
		})
		expect(result.status).not.toBe(0)
	})

	test('QA mode expects demo units', () => {
		const result = run(['--qa'], {
			APP_VARIANT: 'qa',
			APP_STORE: 'rustore',
		})
		expect(result.status).toBe(0)
		expect(result.stdout).toContain('QA OK')
	})
})
