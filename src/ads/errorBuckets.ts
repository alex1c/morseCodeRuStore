/**
 * Coarse SDK error buckets — never forward raw SDK messages to analytics.
 * Supports Yandex RN 8.7.0 shapes: Error, {description}, {nativeEvent:{error}}.
 */

function extractErrorText (error: unknown): string {
	if (error == null) {
		return ''
	}
	if (typeof error === 'string') {
		return error
	}
	if (error instanceof Error) {
		return error.message
	}
	if (typeof error !== 'object') {
		return ''
	}
	const record = error as Record<string, unknown>

	// Yandex BannerView / interstitial often wrap as nativeEvent.error
	const nativeEvent = record.nativeEvent
	if (nativeEvent && typeof nativeEvent === 'object') {
		const nested = nativeEvent as Record<string, unknown>
		if (typeof nested.error === 'string') {
			return nested.error
		}
		if (nested.error && typeof nested.error === 'object') {
			const nestedError = nested.error as Record<string, unknown>
			if (typeof nestedError.description === 'string') {
				return nestedError.description
			}
			if (typeof nestedError.message === 'string') {
				return nestedError.message
			}
			if (typeof nestedError.errorType === 'string') {
				return nestedError.errorType
			}
		}
		if (typeof nested.description === 'string') {
			return nested.description
		}
	}

	if (typeof record.description === 'string') {
		return record.description
	}
	if (typeof record.message === 'string') {
		return record.message
	}
	if (typeof record.error === 'string') {
		return record.error
	}
	if (typeof record.errorType === 'string') {
		return record.errorType
	}
	return ''
}

export function normalizeAdErrorBucket (error: unknown): string {
	const msg = extractErrorText(error).toLowerCase()
	if (
		msg.includes('no fill') ||
		msg.includes('nofill') ||
		msg.includes('no_fill') ||
		msg.includes('nofills')
	) {
		return 'no_fill'
	}
	if (msg.includes('network') || msg.includes('connection')) {
		return 'network'
	}
	if (msg.includes('timeout') || msg.includes('timed out')) {
		return 'timeout'
	}
	if (msg.includes('internal')) {
		return 'sdk_error'
	}
	if (msg) {
		return 'sdk_error'
	}
	return 'unknown'
}

export function latencyBucketMs (startedAt: number, endedAt = Date.now()): string {
	const ms = Math.max(0, endedAt - startedAt)
	if (ms < 500) {
		return 'lt_500ms'
	}
	if (ms < 1500) {
		return 'lt_1_5s'
	}
	if (ms < 3000) {
		return 'lt_3s'
	}
	if (ms < 8000) {
		return 'lt_8s'
	}
	return 'gte_8s'
}
