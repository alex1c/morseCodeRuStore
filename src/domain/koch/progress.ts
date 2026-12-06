/**
 * Koch level transitions. Progress is stored per alphabet and never demotes.
 */

import type { ReceiveAlphabet } from '@/src/features/receive'
import {
	KOCH_PROMOTE_ACCURACY,
	KOCH_START_COUNT,
	clampKochCount,
	kochOrderForAlphabet,
} from './order'

export type KochAlphabetProgress = {
	/** Number of unlocked characters from the documented order. */
	unlockedCount: number
}

export type KochProgressState = {
	RU: KochAlphabetProgress
	LATIN: KochAlphabetProgress
}

export const DEFAULT_KOCH_PROGRESS: KochProgressState = {
	RU: { unlockedCount: KOCH_START_COUNT },
	LATIN: { unlockedCount: KOCH_START_COUNT },
}

export type KochPromotionInput = {
	alphabet: ReceiveAlphabet
	unlockedCount: number
	accuracyPercent: number
	/** Infinite or incomplete sessions never promote. */
	sessionComplete: boolean
	finiteSession: boolean
}

export type KochPromotionResult = {
	unlockedCount: number
	promoted: boolean
	completed: boolean
}

/** Normalize stored Koch progress without inventing extra levels. */
export function normalizeKochProgress (
	raw: Partial<KochProgressState> | null | undefined,
): KochProgressState {
	return {
		RU: {
			unlockedCount: clampKochCount(
				'RU',
				raw?.RU?.unlockedCount ?? KOCH_START_COUNT,
			),
		},
		LATIN: {
			unlockedCount: clampKochCount(
				'LATIN',
				raw?.LATIN?.unlockedCount ?? KOCH_START_COUNT,
			),
		},
	}
}

/**
 * Promote by one character after a full finite session at ≥90% accuracy.
 * The last character of the order cannot promote further.
 */
export function nextKochProgress (
	input: KochPromotionInput,
): KochPromotionResult {
	const order = kochOrderForAlphabet(input.alphabet)
	const current = clampKochCount(input.alphabet, input.unlockedCount)
	const canPromote =
		input.sessionComplete &&
		input.finiteSession &&
		input.accuracyPercent >= KOCH_PROMOTE_ACCURACY &&
		current < order.length
	const unlockedCount = canPromote ? current + 1 : current
	return {
		unlockedCount,
		promoted: canPromote,
		completed: unlockedCount >= order.length,
	}
}
