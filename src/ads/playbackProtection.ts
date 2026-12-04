/**
 * Synchronous token-based Morse output protection for interstitial eligibility.
 * Ref-counted so nested/overlapping playback cannot clear protection early.
 * React state mirrors this for UI, but policy reads the sync counter.
 */

type Listener = (active: boolean) => void

let depth = 0
const listeners = new Set<Listener>()

function notify (): void {
	const active = depth > 0
	for (const listener of listeners) {
		listener(active)
	}
}

/** True while any Morse output token is held. */
export function isPlaybackProtected (): boolean {
	return depth > 0
}

export function getPlaybackProtectionDepth (): number {
	return depth
}

/**
 * Acquire protection before starting async Morse output.
 * Always release in finally / blur / unmount / stop.
 */
export function acquirePlaybackProtection (): () => void {
	depth += 1
	notify()
	let released = false
	return () => {
		if (released) {
			return
		}
		released = true
		depth = Math.max(0, depth - 1)
		notify()
	}
}

export function subscribePlaybackProtection (
	listener: Listener,
): () => void {
	listeners.add(listener)
	listener(depth > 0)
	return () => {
		listeners.delete(listener)
	}
}

/** Test helper. */
export function resetPlaybackProtectionForTests (): void {
	depth = 0
	listeners.clear()
}
