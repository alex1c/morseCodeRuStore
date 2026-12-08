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

	test('strict rustore production accepts explicit store flag', () => {
		const result = run(['--strict-production', '--store=rustore'], {
			APP_VARIANT: 'production',
			APP_STORE: 'rustore',
			EXPO_PUBLIC_QA_INTERSTITIAL_COOLDOWN_MS: undefined,
		})
		expect(result.status).toBe(0)
		expect(result.stdout).toContain('store=rustore')
	})

	test('strict googleplay production accepts approved gate and exact Play ids', () => {
		const result = run(['--strict-production', '--store=googleplay'], {
			APP_VARIANT: 'production',
			APP_STORE: 'googleplay',
			EXPO_PUBLIC_QA_INTERSTITIAL_COOLDOWN_MS: undefined,
		})
		expect(result.status).toBe(0)
		expect(result.stdout).toContain('STRICT PRODUCTION OK store=googleplay')
		expect(result.stdout).toContain('R-M-20020170-6')
		expect(result.stdout).toContain('R-M-20020170-7')
		expect(result.stdout).toContain('"versionCode":3')
		expect(result.stdout).toContain('"demo":false')
	})

	test('googleplay QA keeps demo units and QA package', () => {
		const result = run(['--qa', '--store=googleplay'], {
			APP_VARIANT: 'qa',
			APP_STORE: 'googleplay',
		})
		expect(result.status).toBe(0)
		expect(result.stdout).toContain('store=googleplay')
	})

	test('store flag mismatch fails closed', () => {
		const result = run(['--strict-production', '--store=rustore'], {
			APP_VARIANT: 'production',
			APP_STORE: 'googleplay',
		})
		expect(result.status).not.toBe(0)
	})
})


test.each(['rustore', 'googleplay'])('production %s rejects QA overrides after gate approval', store => {
 const result = run(['--strict-production', '--store=' + store], {APP_VARIANT:'production', APP_STORE:store, EXPO_PUBLIC_QA_INTERSTITIAL_COOLDOWN_MS:'1'})
 expect(result.status).not.toBe(0)
 expect(result.stderr + result.stdout).toContain('QA override in production')
})
