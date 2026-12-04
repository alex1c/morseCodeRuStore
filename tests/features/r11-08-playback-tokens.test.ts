/**
 * R11-08 — each output operation owns its protection token.
 */

import {
	acquirePlaybackProtection,
	getPlaybackProtectionDepth,
	isPlaybackProtected,
	resetPlaybackProtectionForTests,
} from '@/src/ads/playbackProtection'

describe('R11-08 playback token ownership', () => {
	beforeEach(() => {
		resetPlaybackProtectionForTests()
	})
	afterEach(() => {
		resetPlaybackProtectionForTests()
	})

	test('old finally after new start does not clear the new token', () => {
		const releaseOld = acquirePlaybackProtection()
		expect(getPlaybackProtectionDepth()).toBe(1)
		const releaseNew = acquirePlaybackProtection()
		expect(getPlaybackProtectionDepth()).toBe(2)

		// Simulate old operation finishing after new one started.
		releaseOld()
		expect(isPlaybackProtected()).toBe(true)
		expect(getPlaybackProtectionDepth()).toBe(1)

		releaseNew()
		expect(isPlaybackProtected()).toBe(false)
		expect(getPlaybackProtectionDepth()).toBe(0)
	})

	test('double release of same token is safe', () => {
		const release = acquirePlaybackProtection()
		release()
		release()
		expect(getPlaybackProtectionDepth()).toBe(0)
	})

	test('acquisition is synchronous before any await', () => {
		expect(isPlaybackProtected()).toBe(false)
		const release = acquirePlaybackProtection()
		expect(isPlaybackProtected()).toBe(true)
		release()
	})
})
