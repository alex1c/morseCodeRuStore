/**
 * R11-05 — banner must reload after success → blur → focus (native released).
 */

import { createBannerFocusSession } from '@/src/ads'

describe('R11-05 banner refocus after native release', () => {
	test('success → blur/native release → focus starts load again', () => {
		const session = createBannerFocusSession()
		const focus1 = session.onFocus()
		expect(focus1.shouldStartLoad).toBe(true)
		expect(session.markLoadStarted()).toBe(true)
		session.markLoadSucceeded()
		expect(session.canStartLoad()).toBe(false)

		session.onBlur()
		session.markNativeReleased()

		const focus2 = session.onFocus()
		expect(focus2.shouldStartLoad).toBe(true)
		expect(session.markLoadStarted()).toBe(true)
		session.dispose()
	})

	test('failure does not free-retry on focus alone', () => {
		const session = createBannerFocusSession()
		session.onFocus()
		session.markLoadStarted()
		session.markLoadFailed()
		session.onBlur()
		session.markNativeReleased()
		const focus2 = session.onFocus()
		expect(focus2.shouldStartLoad).toBe(false)
		expect(session.canStartLoad()).toBe(false)
		session.dispose()
	})
})
