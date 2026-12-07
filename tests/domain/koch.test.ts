/**
 * Koch order, promotion, and per-alphabet progress persistence.
 */

import {
	KOCH_LATIN_ORDER,
	KOCH_PROMOTE_ACCURACY,
	KOCH_RU_ORDER,
	KOCH_START_COUNT,
	kochSymbolPool,
	nextKochProgress,
	normalizeKochProgress,
} from '@/src/domain/koch'
import { getSymbolById } from '@/src/domain/morse'
import {
	clearAllStorageForTests,
	getKochProgress,
	resetStorageMigrationFlagForTests,
	saveKochProgress,
} from '@/src/storage'

describe('Koch character order', () => {
	test('starts with two symbols and follows the documented Latin sequence', () => {
		expect(KOCH_START_COUNT).toBe(2)
		expect(kochSymbolPool('LATIN', 2)).toEqual(['latin-k', 'latin-m'])
		expect(KOCH_LATIN_ORDER.slice(0, 6)).toEqual([
			'latin-k',
			'latin-m',
			'latin-r',
			'latin-s',
			'latin-u',
			'latin-a',
		])
		for (const id of KOCH_LATIN_ORDER) {
			expect(getSymbolById(id)).toBeTruthy()
		}
	})

	test('maps the same Morse sequence onto Russian letters', () => {
		expect(kochSymbolPool('RU', 2)).toEqual(['ru-k', 'ru-m'])
		expect(KOCH_RU_ORDER[0]).toBe('ru-k')
		expect(KOCH_RU_ORDER).not.toContain('ru-yo')
		expect(KOCH_RU_ORDER).toContain('ru-ch')
		for (const id of KOCH_RU_ORDER) {
			expect(getSymbolById(id)).toBeTruthy()
		}
	})

	test('never unlocks two Russian Koch answers with the same Morse code', () => {
		const patterns = KOCH_RU_ORDER.map((id) => {
			const symbol = getSymbolById(id)
			return symbol?.code.map((element) => (element === 'dot' ? '.' : '-')).join('')
		})
		expect(new Set(patterns).size).toBe(patterns.length)
		expect(kochSymbolPool('RU', KOCH_RU_ORDER.length)).not.toContain('ru-yo')
	})
})

describe('Koch level transitions', () => {
	test('promotes after a full finite session at 90 percent', () => {
		const result = nextKochProgress({
			alphabet: 'LATIN',
			unlockedCount: 2,
			accuracyPercent: KOCH_PROMOTE_ACCURACY,
			sessionComplete: true,
			finiteSession: true,
		})
		expect(result).toEqual({
			unlockedCount: 3,
			promoted: true,
			completed: false,
		})
	})

	test('does not promote incomplete, infinite, or low-accuracy sessions', () => {
		expect(
			nextKochProgress({
				alphabet: 'RU',
				unlockedCount: 4,
				accuracyPercent: 89,
				sessionComplete: true,
				finiteSession: true,
			}).promoted,
		).toBe(false)
		expect(
			nextKochProgress({
				alphabet: 'RU',
				unlockedCount: 4,
				accuracyPercent: 100,
				sessionComplete: false,
				finiteSession: true,
			}).unlockedCount,
		).toBe(4)
		expect(
			nextKochProgress({
				alphabet: 'RU',
				unlockedCount: 4,
				accuracyPercent: 100,
				sessionComplete: true,
				finiteSession: false,
			}).promoted,
		).toBe(false)
	})

	test('does not demote and stops at the end of the order', () => {
		const last = nextKochProgress({
			alphabet: 'LATIN',
			unlockedCount: KOCH_LATIN_ORDER.length,
			accuracyPercent: 100,
			sessionComplete: true,
			finiteSession: true,
		})
		expect(last.unlockedCount).toBe(KOCH_LATIN_ORDER.length)
		expect(last.promoted).toBe(false)
		expect(last.completed).toBe(true)
	})
})

describe('Koch progress persistence', () => {
	beforeEach(async () => {
		resetStorageMigrationFlagForTests()
		await clearAllStorageForTests()
	})

	test('stores Russian and Latin progress separately', async () => {
		expect(await getKochProgress()).toEqual({
			RU: { unlockedCount: 2 },
			LATIN: { unlockedCount: 2 },
		})
		await saveKochProgress({
			RU: { unlockedCount: 5 },
			LATIN: { unlockedCount: 3 },
		})
		expect(await getKochProgress()).toEqual({
			RU: { unlockedCount: 5 },
			LATIN: { unlockedCount: 3 },
		})
		expect(normalizeKochProgress({ RU: { unlockedCount: 1 } })).toEqual({
			RU: { unlockedCount: 2 },
			LATIN: { unlockedCount: 2 },
		})
	})
})
