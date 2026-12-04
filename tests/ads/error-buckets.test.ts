import { normalizeAdErrorBucket } from '@/src/ads/errorBuckets'

describe('normalizeAdErrorBucket', () => {
	test('reads Yandex nativeEvent.error string', () => {
		expect(
			normalizeAdErrorBucket({
				nativeEvent: { error: 'No Fill' },
			}),
		).toBe('no_fill')
	})

	test('reads nested nativeEvent.error.description', () => {
		expect(
			normalizeAdErrorBucket({
				nativeEvent: {
					error: { description: 'network unreachable' },
				},
			}),
		).toBe('network')
	})

	test('never returns raw message — only bucket', () => {
		const bucket = normalizeAdErrorBucket(
			new Error('secret ad unit R-M-20020170-1 exploded'),
		)
		expect(bucket).toBe('sdk_error')
		expect(bucket).not.toContain('R-M')
	})
})
