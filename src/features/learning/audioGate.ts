type PlayTask = () => Promise<void>

/**
 * Serialize/replace audio playback requests.
 * New playback cancels old one by calling stop before start.
 */
export function createAudioGate (deps: {
	stop: () => Promise<void>
}): {
	playReplacing: (task: PlayTask) => Promise<void>
	stop: () => Promise<void>
} {
	let generation = 0
	let cancelActive: (() => void) | null = null

	const stop = async () => {
		generation += 1
		cancelActive?.()
		cancelActive = null
		await deps.stop()
	}

	const playReplacing = async (task: PlayTask) => {
  const token = ++generation
  cancelActive?.()
  let cancel!: () => void
  const cancelled = new Promise<void>(resolve => { cancel = resolve })
  cancelActive = cancel
  try {
   await Promise.race([deps.stop(), cancelled])
   if (token !== generation) return
   await Promise.race([task(), cancelled])
  } finally {
   if (token === generation) cancelActive = null
  }
 }

	return {
		playReplacing,
		stop,
	}
}
