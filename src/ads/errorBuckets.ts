/**
 * Coarse SDK error buckets — never forward raw SDK messages to analytics.
 */

export function normalizeAdErrorBucket (error: unknown): string {
	const text =
		typeof error === 'string'
			? error
			: error && typeof error === 'object' && 'description' in error
				? String((error as { description?: unknown }).description ?? '')
				: error instanceof Error
					? error.message
					: ''
	const msg = text.toLowerCase()
	if (
		msg.includes('no fill') ||
		msg.includes('nofill') ||
		msg.includes('no_fill')
	) {
		return 'no_fill'
	}
	if (msg.includes('network')) {
		return 'network'
	}
	if (msg.includes('timeout')) {
		return 'timeout'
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
