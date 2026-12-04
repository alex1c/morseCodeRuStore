/**
 * Regression: empty Receive/Transmit Back must not recurse through
 * beforeRemove ↔ goBack (QA-01 / R14-01).
 */

import { createSessionLeaveGuard } from '@/src/features/session/sessionLeaveGuard'

describe('session leave guard (QA-01)', () => {
	test('blocks leave while session is active', () => {
		const guard = createSessionLeaveGuard()
		expect(guard.isLeaveAllowed('playing')).toBe(false)
		expect(guard.isLeaveAllowed('awaitingAnswer')).toBe(false)
		expect(guard.isLeaveAllowed('collecting')).toBe(false)
	})

	test('allows finished and cancelled without latch', () => {
		const guard = createSessionLeaveGuard()
		expect(guard.isLeaveAllowed('finished')).toBe(true)
		expect(guard.isLeaveAllowed('cancelled')).toBe(true)
	})

	test('empty early exit: one-shot latch prevents recursive preventDefault', () => {
		const guard = createSessionLeaveGuard()
		const preventDefault = jest.fn()
		const dispatch = jest.fn()

		// Simulate beforeRemove while still playing (empty answers path).
		const handleBeforeRemove = (state: string) => {
			if (guard.isLeaveAllowed(state)) {
				return
			}
			preventDefault()
			// Empty session: latch then re-dispatch original action.
			guard.allowNextLeave()
			dispatch({ type: 'GO_BACK' })
		}

		handleBeforeRemove('playing')
		expect(preventDefault).toHaveBeenCalledTimes(1)
		expect(dispatch).toHaveBeenCalledTimes(1)

		// Second beforeRemove from the re-dispatched action must pass.
		handleBeforeRemove('playing')
		expect(preventDefault).toHaveBeenCalledTimes(1)
		expect(dispatch).toHaveBeenCalledTimes(1)
	})

	test('without latch, goBack-style loop would keep preventing', () => {
		const guard = createSessionLeaveGuard()
		let depth = 0
		const boom = () => {
			depth += 1
			if (depth > 50) {
				throw new Error('Maximum call stack size exceeded')
			}
			if (guard.isLeaveAllowed('playing')) {
				return
			}
			// Buggy path: prevent + goBack without latch.
			boom()
		}
		expect(boom).toThrow(/Maximum call stack/)
	})

	test('reset clears latch for a new session entry', () => {
		const guard = createSessionLeaveGuard()
		guard.allowNextLeave()
		expect(guard.isLeaveAllowed('playing')).toBe(true)
		guard.reset()
		expect(guard.isLeaveAllowed('playing')).toBe(false)
	})
})
