/**
 * Documented Koch character orders.
 *
 * Latin follows the classic Koch sequence used by LCWO / G4FON:
 * K M R S U A P T L O W I . N J E F 0 Y V , G 5 / Q 9 Z H 3 8 B ? 4 2 7 C 1 D 6 X
 *
 * Russian is the same Morse-code sequence mapped to Cyrillic equivalents,
 * then the remaining unique Russian letters that have no Latin counterpart.
 */

import type { ReceiveAlphabet } from '@/src/features/receive'

/** Classic Latin Koch order as catalog symbol ids. */
export const KOCH_LATIN_ORDER: readonly string[] = [
	'latin-k',
	'latin-m',
	'latin-r',
	'latin-s',
	'latin-u',
	'latin-a',
	'latin-p',
	'latin-t',
	'latin-l',
	'latin-o',
	'latin-w',
	'latin-i',
	'punct-period',
	'latin-n',
	'latin-j',
	'latin-e',
	'latin-f',
	'digit-0',
	'latin-y',
	'latin-v',
	'punct-comma',
	'latin-g',
	'digit-5',
	'punct-slash',
	'latin-q',
	'digit-9',
	'latin-z',
	'latin-h',
	'digit-3',
	'digit-8',
	'latin-b',
	'punct-question',
	'digit-4',
	'digit-2',
	'digit-7',
	'latin-c',
	'digit-1',
	'latin-d',
	'digit-6',
	'latin-x',
]

/**
 * Russian Koch order mapped from the Latin sequence, then unique letters.
 * Ё shares Е's Morse code, so Koch listening keeps Е only.
 * The course still teaches Ё as a glyph; Koch never asks the learner
 * to distinguish Е and Ё by ear.
 */
export const KOCH_RU_ORDER: readonly string[] = [
	'ru-k',
	'ru-m',
	'ru-r',
	'ru-s',
	'ru-u',
	'ru-a',
	'ru-p',
	'ru-t',
	'ru-l',
	'ru-o',
	'ru-v',
	'ru-i',
	'punct-period',
	'ru-n',
	'ru-j',
	'ru-e',
	'ru-f',
	'digit-0',
	'ru-y',
	'ru-zh',
	'punct-comma',
	'ru-g',
	'digit-5',
	'punct-slash',
	'ru-shh',
	'digit-9',
	'ru-z',
	'ru-h',
	'digit-3',
	'digit-8',
	'ru-b',
	'punct-question',
	'digit-4',
	'digit-2',
	'digit-7',
	'ru-c',
	'digit-1',
	'ru-d',
	'digit-6',
	'ru-soft',
	'ru-ch',
	'ru-sh',
	'ru-e2',
	'ru-yu',
	'ru-hard',
]

/** Koch always starts with the first two characters of the selected alphabet. */
export const KOCH_START_COUNT = 2

/** A full finite session must reach this accuracy before a new character is added. */
export const KOCH_PROMOTE_ACCURACY = 90

/** Finite Koch sessions use a full 20-question receive block. */
export const KOCH_SESSION_LENGTH = 20 as const

export function kochOrderForAlphabet (
	alphabet: ReceiveAlphabet,
): readonly string[] {
	return alphabet === 'LATIN' ? KOCH_LATIN_ORDER : KOCH_RU_ORDER
}

export function clampKochCount (
	alphabet: ReceiveAlphabet,
	count: number,
): number {
	const order = kochOrderForAlphabet(alphabet)
	if (!Number.isFinite(count)) {
		return KOCH_START_COUNT
	}
	return Math.max(
		KOCH_START_COUNT,
		Math.min(order.length, Math.round(count)),
	)
}

/** Characters currently unlocked for a Koch level. */
export function kochSymbolPool (
	alphabet: ReceiveAlphabet,
	count: number,
): string[] {
	const order = kochOrderForAlphabet(alphabet)
	return order.slice(0, clampKochCount(alphabet, count))
}
