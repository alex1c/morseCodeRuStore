/**
 * Koch method domain — character order, promotion, and per-alphabet progress.
 */

export {
	KOCH_LATIN_ORDER,
	KOCH_PROMOTE_ACCURACY,
	KOCH_RU_ORDER,
	KOCH_SESSION_LENGTH,
	KOCH_START_COUNT,
	clampKochCount,
	kochOrderForAlphabet,
	kochSymbolPool,
} from './order'
export {
	DEFAULT_KOCH_PROGRESS,
	nextKochProgress,
	normalizeKochProgress,
	type KochAlphabetProgress,
	type KochProgressState,
	type KochPromotionInput,
	type KochPromotionResult,
} from './progress'
