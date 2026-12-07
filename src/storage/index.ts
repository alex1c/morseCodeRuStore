/**
 * Local persistence foundation via AsyncStorage.
 * Chosen for Phase 1: preferences + progress JSON is small, versioned,
 * and matches other ForestMusic trainers (e.g. logic games). SQLite can
 * be introduced later if stats volume grows.
 */

import AsyncStorage from '@react-native-async-storage/async-storage'

import {
	DEFAULT_LEARNING_PROGRESS,
	DEFAULT_USER_PREFERENCES,
	createEmptySymbolStats,
	type LearningProgress,
	type SelectedAlphabet,
	type SymbolStats,
	type SymbolStatsMap,
	type UserPreferences,
} from '@/src/types'
import {
	applyAttemptToStats,
} from '@/src/domain/morse'
import {
	emptyDailyState,
	applyDailyCompletion,
	DAILY_COMPLETION_MAX_DATES,
	type DailyCompletion,
	type DailyState,
} from '@/src/domain/daily'
import {
	appendSessionSummary,
	emptySessionHistory,
	SESSION_HISTORY_MAX,
	type SessionHistoryState,
	type SessionSummary,
} from '@/src/domain/session-history'
import {
	DEFAULT_RECEIVE_SETTINGS,
	type ReceiveSettings,
} from '@/src/features/receive'
import {
	DEFAULT_TOOL_SETTINGS,
	type ToolSettings,
} from '@/src/types/tools'
import {
	DEFAULT_TRANSMIT_SETTINGS,
	applyTransmitAttempt,
	createEmptyTransmitSymbolStats,
	type TransmitSettings,
	type TransmitSymbolStats,
	type TransmitSymbolStatsMap,
} from '@/src/features/transmit'
import {
	KOCH_PROGRESS_STORAGE_KEY,
	STORAGE_KEYS,
	STORAGE_SCHEMA_VERSION,
} from './keys'
import {
	DEFAULT_KOCH_PROGRESS,
	normalizeKochProgress,
	type KochProgressState,
} from '@/src/domain/koch'
import { getActiveStoreId } from '@/src/config/active-store'

/** New Google Play installs start on the international alphabet. RuStore stays Russian. */
export function defaultAlphabetForNewUser (): SelectedAlphabet {
	return getActiveStoreId() === 'googleplay' ? 'LATIN' : 'RU'
}

function defaultProgressForNewUser (): LearningProgress {
	if (defaultAlphabetForNewUser() === 'LATIN') {
		return {
			...DEFAULT_LEARNING_PROGRESS,
			currentCourseId: 'latin-main',
			currentLessonId: 'latin-lesson-1',
			unlockedLessonIds: ['latin-lesson-1'],
		}
	}
	return { ...DEFAULT_LEARNING_PROGRESS }
}

type MetaState = {
	schemaVersion: number
}

let migrated = false
let symbolStatsQueue: Promise<unknown> = Promise.resolve()
let transmitStatsQueue: Promise<unknown> = Promise.resolve()

/**
 * Clear in-memory migration / write-queue flags.
 * Used after atomic restore and in tests so the next read re-runs migration.
 */
export function resetStorageMigrationFlag (): void {
	migrated = false
	symbolStatsQueue = Promise.resolve()
	transmitStatsQueue = Promise.resolve()
}

/** @deprecated Prefer resetStorageMigrationFlag — kept for existing tests. */
export function resetStorageMigrationFlagForTests (): void {
	resetStorageMigrationFlag()
}

/**
 * Read all Morse trainer AsyncStorage keys as a raw string snapshot.
 * Used for atomic backup restore rollback.
 */
export async function readStorageSnapshot (): Promise<
	Record<string, string | null>
> {
	const keys = [...Object.values(STORAGE_KEYS), KOCH_PROGRESS_STORAGE_KEY]
	const pairs = await AsyncStorage.multiGet(keys)
	const snapshot: Record<string, string | null> = {}
	for (const [key, value] of pairs) {
		snapshot[key] = value
	}
	return snapshot
}

/**
 * Write a batch of key/value pairs (AsyncStorage.multiSet).
 * Caller supplies fully serialized JSON strings.
 */
export async function applyStorageSnapshot (
	entries: [string, string][],
): Promise<void> {
	if (entries.length === 0) {
		return
	}
	await AsyncStorage.multiSet(entries)
}

async function readJson<T> (key: string): Promise<T | null> {
	try {
		const raw = await AsyncStorage.getItem(key)
		if (raw == null) {
			return null
		}
		return JSON.parse(raw) as T
	} catch {
		return null
	}
}

async function writeJson (key: string, value: unknown): Promise<void> {
	await AsyncStorage.setItem(key, JSON.stringify(value))
}

/**
 * Ensure storage meta is present. Safe to call repeatedly.
 */
export async function ensureStorageMigrated (): Promise<void> {
	if (migrated) {
		return
	}
	const meta = await readJson<MetaState>(STORAGE_KEYS.meta)
	if (meta?.schemaVersion === STORAGE_SCHEMA_VERSION) {
		migrated = true
		return
	}
	if (
		Number.isInteger(meta?.schemaVersion) &&
		meta!.schemaVersion > STORAGE_SCHEMA_VERSION
	) {
		migrated = true
		return
	}
	const previous = meta?.schemaVersion ?? 0
	if (previous < 2) {
		const rawProgress = await readJson<Partial<LearningProgress>>(
			STORAGE_KEYS.progress,
		)
		if (rawProgress) {
			const normalized: LearningProgress = {
				...DEFAULT_LEARNING_PROGRESS,
				...rawProgress,
				currentCourseId:
					rawProgress.currentCourseId ??
					DEFAULT_LEARNING_PROGRESS.currentCourseId,
				completedLessonIds:
					rawProgress.completedLessonIds ??
					DEFAULT_LEARNING_PROGRESS.completedLessonIds,
				bestLessonScorePercentById:
					rawProgress.bestLessonScorePercentById ??
					DEFAULT_LEARNING_PROGRESS.bestLessonScorePercentById,
				unlockedLessonIds:
					rawProgress.unlockedLessonIds ??
					DEFAULT_LEARNING_PROGRESS.unlockedLessonIds,
				knownSymbolIds:
					rawProgress.knownSymbolIds ??
					DEFAULT_LEARNING_PROGRESS.knownSymbolIds,
			}
			await writeJson(STORAGE_KEYS.progress, normalized)
		}
	}
	if (previous < 3) {
		const existing = await readJson<Partial<ReceiveSettings>>(
			STORAGE_KEYS.receiveSettings,
		)
		await writeJson(STORAGE_KEYS.receiveSettings, {
			...DEFAULT_RECEIVE_SETTINGS,
			...(existing ?? {}),
		})
	}
	if (previous < 4) {
		const existingSettings = await readJson<Partial<TransmitSettings>>(
			STORAGE_KEYS.transmitSettings,
		)
		await writeJson(STORAGE_KEYS.transmitSettings, {
			...DEFAULT_TRANSMIT_SETTINGS,
			...(existingSettings ?? {}),
		})
		const existingStats = await readJson<TransmitSymbolStatsMap>(
			STORAGE_KEYS.transmitStats,
		)
		if (!existingStats) {
			await writeJson(STORAGE_KEYS.transmitStats, {})
		}
	}
	if (previous < 5) {
		// Phase 7: merge new Receive content-kind fields with defaults.
		const existing = await readJson<Partial<ReceiveSettings>>(
			STORAGE_KEYS.receiveSettings,
		)
		await writeJson(STORAGE_KEYS.receiveSettings, {
			...DEFAULT_RECEIVE_SETTINGS,
			...(existing ?? {}),
		})
	}
	if (previous < 6) {
		// Phase 8: session history + daily streak state (preserve existing keys).
		const existingHistory = await readJson<SessionHistoryState>(
			STORAGE_KEYS.sessionHistory,
		)
		if (!existingHistory) {
			await writeJson(
				STORAGE_KEYS.sessionHistory,
				emptySessionHistory(),
			)
		}
		const existingDaily = await readJson<DailyState>(STORAGE_KEYS.daily)
		if (!existingDaily) {
			await writeJson(STORAGE_KEYS.daily, emptyDailyState())
		}
	}
	if (previous < 7) {
		// Phase 9: Translator / Reference tool settings (no user text stored).
		const existingTools = await readJson<Partial<ToolSettings>>(
			STORAGE_KEYS.toolSettings,
		)
		await writeJson(STORAGE_KEYS.toolSettings, {
			...DEFAULT_TOOL_SETTINGS,
			...(existingTools ?? {}),
		})
	}
	await writeJson(STORAGE_KEYS.meta, {
		schemaVersion: STORAGE_SCHEMA_VERSION,
	})
	migrated = true
}

/**
 * Load preferences, merging with defaults so new fields appear safely.
 */
export async function getUserPreferences (): Promise<UserPreferences> {
	await ensureStorageMigrated()
	const stored = await readJson<Partial<UserPreferences>>(
		STORAGE_KEYS.preferences,
	)
	if (!stored) {
		// Existing saved preferences are merged below and never rewritten here.
		return {
			...DEFAULT_USER_PREFERENCES,
			selectedAlphabet: defaultAlphabetForNewUser(),
		}
	}
	return {
		...DEFAULT_USER_PREFERENCES,
		...stored,
	}
}

/**
 * Persist full preferences object (caller merges partial updates).
 */
export async function saveUserPreferences (
	preferences: UserPreferences,
): Promise<void> {
	await ensureStorageMigrated()
	await writeJson(STORAGE_KEYS.preferences, preferences)
}

/**
 * Update a subset of preferences and return the merged result.
 */
export async function updateUserPreferences (
	patch: Partial<UserPreferences>,
): Promise<UserPreferences> {
	const current = await getUserPreferences()
	const next = { ...current, ...patch }
	await saveUserPreferences(next)
	return next
}

/**
 * Persist alphabet choice from onboarding and mark onboarding done.
 */
export async function saveSelectedAlphabet (
	selectedAlphabet: SelectedAlphabet,
): Promise<UserPreferences> {
	return updateUserPreferences({
		selectedAlphabet,
		onboardingCompleted: true,
	})
}

export async function getLearningProgress (): Promise<LearningProgress> {
	await ensureStorageMigrated()
	const stored = await readJson<Partial<LearningProgress>>(
		STORAGE_KEYS.progress,
	)
	if (!stored) {
		// A missing progress record is a new install. Stored course ids stay untouched.
		return defaultProgressForNewUser()
	}
	return {
		...DEFAULT_LEARNING_PROGRESS,
		...stored,
		currentCourseId:
			stored.currentCourseId ??
			DEFAULT_LEARNING_PROGRESS.currentCourseId,
		completedLessonIds:
			stored.completedLessonIds ??
			DEFAULT_LEARNING_PROGRESS.completedLessonIds,
		bestLessonScorePercentById:
			stored.bestLessonScorePercentById ??
			DEFAULT_LEARNING_PROGRESS.bestLessonScorePercentById,
		unlockedLessonIds:
			stored.unlockedLessonIds ??
			DEFAULT_LEARNING_PROGRESS.unlockedLessonIds,
		knownSymbolIds:
			stored.knownSymbolIds ??
			DEFAULT_LEARNING_PROGRESS.knownSymbolIds,
	}
}

export async function saveLearningProgress (
	progress: LearningProgress,
): Promise<void> {
	await ensureStorageMigrated()
	await writeJson(STORAGE_KEYS.progress, progress)
}

export async function updateLearningProgress (
	patch: Partial<LearningProgress>,
): Promise<LearningProgress> {
	const current = await getLearningProgress()
	const next: LearningProgress = {
		...current,
		...patch,
		bestLessonScorePercentById: {
			...current.bestLessonScorePercentById,
			...(patch.bestLessonScorePercentById ?? {}),
		},
	}
	await saveLearningProgress(next)
	return next
}

export async function getSymbolStatsMap (): Promise<SymbolStatsMap> {
	await ensureStorageMigrated()
	const stored = await readJson<SymbolStatsMap>(STORAGE_KEYS.symbolStats)
	return stored ?? {}
}

export async function saveSymbolStatsMap (
	stats: SymbolStatsMap,
): Promise<void> {
	await ensureStorageMigrated()
	await writeJson(STORAGE_KEYS.symbolStats, stats)
}

/**
 * Ensure a SymbolStats row exists for symbolId (returns copy).
 */
export async function getOrCreateSymbolStats (
	symbolId: string,
): Promise<SymbolStats> {
	const map = await getSymbolStatsMap()
	const existing = map[symbolId]
	if (existing) {
		return existing
	}
	const created = createEmptySymbolStats(symbolId)
	map[symbolId] = created
	await saveSymbolStatsMap(map)
	return created
}

/**
 * Serialized SymbolStats update — prevents lost writes under rapid answers.
 */
export async function recordSymbolAttempt (input: {
	expectedSymbolId: string
	isCorrect: boolean
	responseTimeMs: number | null
	answerSymbolId?: string
	practicedAt?: string
}): Promise<SymbolStats> {
	const run = symbolStatsQueue.then(async () => {
		await ensureStorageMigrated()
		const map = await getSymbolStatsMap()
		const previous =
			map[input.expectedSymbolId] ??
			createEmptySymbolStats(input.expectedSymbolId)
		const next = applyAttemptToStats(previous, {
			isCorrect: input.isCorrect,
			responseTimeMs: input.responseTimeMs,
			practicedAt: input.practicedAt ?? new Date().toISOString(),
			answerSymbolId: input.answerSymbolId,
		})
		map[input.expectedSymbolId] = next
		await saveSymbolStatsMap(map)
		return next
	})
	symbolStatsQueue = run.then(
		() => undefined,
		() => undefined,
	)
	return run
}

export async function getReceiveSettings (): Promise<ReceiveSettings> {
	await ensureStorageMigrated()
	const stored = await readJson<Partial<ReceiveSettings>>(
		STORAGE_KEYS.receiveSettings,
	)
	if (!stored) {
		return {
			...DEFAULT_RECEIVE_SETTINGS,
			alphabet: defaultAlphabetForNewUser() === 'LATIN' ? 'LATIN' : 'RU',
			customSymbolIds: [],
		}
	}
	return {
		...DEFAULT_RECEIVE_SETTINGS,
		...stored,
		customSymbolIds: stored.customSymbolIds ?? [],
	}
}

export async function saveReceiveSettings (
	settings: ReceiveSettings,
): Promise<void> {
	await ensureStorageMigrated()
	await writeJson(STORAGE_KEYS.receiveSettings, settings)
}

export async function getTransmitSettings (): Promise<TransmitSettings> {
	await ensureStorageMigrated()
	const stored = await readJson<Partial<TransmitSettings>>(
		STORAGE_KEYS.transmitSettings,
	)
	return {
		...DEFAULT_TRANSMIT_SETTINGS,
		...(stored ?? {}),
		customSymbolIds: stored?.customSymbolIds ?? [],
	}
}

export async function saveTransmitSettings (
	settings: TransmitSettings,
): Promise<void> {
	await ensureStorageMigrated()
	await writeJson(STORAGE_KEYS.transmitSettings, settings)
}

export async function getTransmitStatsMap (): Promise<TransmitSymbolStatsMap> {
	await ensureStorageMigrated()
	const stored = await readJson<TransmitSymbolStatsMap>(
		STORAGE_KEYS.transmitStats,
	)
	return stored ?? {}
}

export async function saveTransmitStatsMap (
	stats: TransmitSymbolStatsMap,
): Promise<void> {
	await ensureStorageMigrated()
	await writeJson(STORAGE_KEYS.transmitStats, stats)
}

/**
 * Serialized transmit SymbolStats update — separate from Receive stats.
 */
export async function recordTransmitAttempt (input: {
	symbolId: string
	isCorrect: boolean
	hintUsed: boolean
	averageQualityScore: number
	practicedAt?: string
}): Promise<TransmitSymbolStats> {
	const run = transmitStatsQueue.then(async () => {
		await ensureStorageMigrated()
		const map = await getTransmitStatsMap()
		const previous =
			map[input.symbolId] ?? createEmptyTransmitSymbolStats(input.symbolId)
		const next = applyTransmitAttempt(previous, {
			isCorrect: input.isCorrect,
			hintUsed: input.hintUsed,
			averageQualityScore: input.averageQualityScore,
			practicedAt: input.practicedAt ?? new Date().toISOString(),
		})
		map[input.symbolId] = next
		await saveTransmitStatsMap(map)
		return next
	})
	transmitStatsQueue = run.then(
		() => undefined,
		() => undefined,
	)
	return run
}

/**
 * Session history — newest-first summaries for Stats / Daily.
 */
export async function getSessionHistory (): Promise<SessionHistoryState> {
	await ensureStorageMigrated()
	const stored = await readJson<SessionHistoryState>(
		STORAGE_KEYS.sessionHistory,
	)
	if (!stored || !Array.isArray(stored.sessions)) {
		return emptySessionHistory()
	}
	return { sessions: stored.sessions }
}

export async function saveSessionHistory (
	state: SessionHistoryState,
): Promise<void> {
	await ensureStorageMigrated()
	await writeJson(STORAGE_KEYS.sessionHistory, state)
}

/**
 * Append one session summary and prune to SESSION_HISTORY_MAX.
 * Idempotent for duplicate ids.
 */
export async function appendSessionRecord (
	summary: SessionSummary,
): Promise<SessionHistoryState> {
	const current = await getSessionHistory()
	const next = appendSessionSummary(
		current,
		summary,
		SESSION_HISTORY_MAX,
	)
	await saveSessionHistory(next)
	return next
}

/**
 * Daily completion dates + last completion detail for Home / streak.
 */
export async function getDailyState (): Promise<DailyState> {
	await ensureStorageMigrated()
	const stored = await readJson<Partial<DailyState>>(STORAGE_KEYS.daily)
	if (!stored) {
		return emptyDailyState()
	}
	return {
		completedDates: stored.completedDates ?? [],
		lastCompletion: stored.lastCompletion ?? null,
		startedPlan: stored.startedPlan ?? null,
	}
}

export async function saveDailyState (state: DailyState): Promise<void> {
	await ensureStorageMigrated()
	await writeJson(STORAGE_KEYS.daily, state)
}

/**
 * Record a Daily completion (idempotent for the same local date).
 */
export async function recordDailyCompletion (
	completion: DailyCompletion,
): Promise<DailyState> {
	const current = await getDailyState()
	const next = applyDailyCompletion(
		current,
		completion,
		DAILY_COMPLETION_MAX_DATES,
	)
	await saveDailyState(next)
	return next
}

export async function getToolSettings (): Promise<ToolSettings> {
	await ensureStorageMigrated()
	const stored = await readJson<Partial<ToolSettings>>(
		STORAGE_KEYS.toolSettings,
	)
	return {
		...DEFAULT_TOOL_SETTINGS,
		...(stored ?? {}),
	}
}

export async function saveToolSettings (
	settings: ToolSettings,
): Promise<void> {
	await ensureStorageMigrated()
	await writeJson(STORAGE_KEYS.toolSettings, settings)
}

/**
 * Clear all Morse trainer keys — used in tests / debug reset.
 */
export async function clearAllStorageForTests (): Promise<void> {
	await AsyncStorage.multiRemove([
		STORAGE_KEYS.meta,
		STORAGE_KEYS.preferences,
		STORAGE_KEYS.progress,
		STORAGE_KEYS.symbolStats,
		STORAGE_KEYS.receiveSettings,
		STORAGE_KEYS.transmitSettings,
		STORAGE_KEYS.transmitStats,
		STORAGE_KEYS.sessionHistory,
		STORAGE_KEYS.daily,
		STORAGE_KEYS.toolSettings,
		KOCH_PROGRESS_STORAGE_KEY,
		'@morse/ui-preferences-v1',
	])
	migrated = false
	symbolStatsQueue = Promise.resolve()
	transmitStatsQueue = Promise.resolve()
}

export async function getKochProgress (): Promise<KochProgressState> {
	await ensureStorageMigrated()
	const stored = await readJson<Partial<KochProgressState>>(
		KOCH_PROGRESS_STORAGE_KEY,
	)
	return normalizeKochProgress(stored ?? DEFAULT_KOCH_PROGRESS)
}

export async function saveKochProgress (
	progress: KochProgressState,
): Promise<void> {
	await ensureStorageMigrated()
	await writeJson(KOCH_PROGRESS_STORAGE_KEY, normalizeKochProgress(progress))
}

export { KOCH_PROGRESS_STORAGE_KEY, STORAGE_KEYS, STORAGE_SCHEMA_VERSION } from './keys'
export {
	DEFAULT_LEARNING_PROGRESS,
	DEFAULT_USER_PREFERENCES,
} from '@/src/types'
