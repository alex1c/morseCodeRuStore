/**
 * Session leave guard — breaks recursive React Navigation
 * beforeRemove ↔ goBack loops on early exit.
 *
 * Empty sessions may leave immediately once the original action is
 * re-dispatched under an explicit allow flag. Non-empty sessions keep
 * the existing cancel-confirm semantics (finished/cancelled states
 * already bypass the guard).
 */

export type SessionLeaveState = string

export type SessionLeaveGuard = {
	/** Mark the next remove as intentionally allowed (empty early exit). */
	allowNextLeave: () => void
	/** True when beforeRemove must not call preventDefault. */
	isLeaveAllowed: (state: SessionLeaveState) => boolean
	/** Test/reset helper. */
	reset: () => void
}

/**
 * Create a one-shot leave latch for a training session screen.
 */
export function createSessionLeaveGuard (): SessionLeaveGuard {
	let allowLeave = false

	return {
		allowNextLeave () {
			allowLeave = true
		},
		isLeaveAllowed (state) {
			return (
				allowLeave ||
				state === 'finished' ||
				state === 'cancelled'
			)
		},
		reset () {
			allowLeave = false
		},
	}
}
