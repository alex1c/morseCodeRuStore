/**
 * Banner impression dedupe with explicit owner tokens (R1.2).
 *
 * Each native BannerView captures an owner { requestKey, instanceId, epoch }
 * at mount. Callbacks must pass that captured owner — never re-read a live ref
 * and compare it to itself.
 *
 * reset()/invalidate() bump epoch so old owners can never reclaim gate state.
 * Same owner refresh (SDK-managed) reopens the impression window.
 */

export type BannerCallbackOwner = {
	requestKey: number
	instanceId: number
	epoch: number
}

export type BannerImpressionGate = {
	/** Allocate a new native-instance owner for the given requestKey. */
	createOwner: (requestKey: number) => BannerCallbackOwner
	releaseOwner: (owner: BannerCallbackOwner) => void
	onLoaded: (owner: BannerCallbackOwner) => boolean
	onFailed: (owner: BannerCallbackOwner) => boolean
	onImpression: (owner: BannerCallbackOwner) => boolean
	invalidate: (reason?: string) => void
	reset: () => void
	getActiveOwner: () => BannerCallbackOwner | null
}

export function createBannerImpressionGate (): BannerImpressionGate {
	let epoch = 1
	let nextInstanceId = 1
	let active: BannerCallbackOwner | null = null
	let impressedForActiveLoad = false
	const released = new WeakSet<BannerCallbackOwner>()

	const isCurrentEpoch = (owner: BannerCallbackOwner): boolean =>
		owner.epoch === epoch && !released.has(owner)

	return {
		createOwner (requestKey) {
			return {
				requestKey,
				instanceId: nextInstanceId++,
				epoch,
			}
		},

		releaseOwner (owner) {
			released.add(owner)
		},

		onLoaded (owner) {
			if (!isCurrentEpoch(owner)) {
				return false
			}
			if (active != null && owner.instanceId < active.instanceId) {
				return false
			}
			active = owner
			impressedForActiveLoad = false
			return true
		},

		onFailed (owner) {
			if (!isCurrentEpoch(owner)) {
				return false
			}
			if (active != null && owner.instanceId < active.instanceId) {
				return false
			}
			return active == null || active.instanceId === owner.instanceId
		},

		onImpression (owner) {
			if (!isCurrentEpoch(owner)) {
				return false
			}
			if (
				active == null ||
				active.instanceId !== owner.instanceId ||
				active.requestKey !== owner.requestKey
			) {
				return false
			}
			if (impressedForActiveLoad) {
				return false
			}
			impressedForActiveLoad = true
			return true
		},

		invalidate () {
			epoch += 1
			active = null
			impressedForActiveLoad = false
		},

		reset () {
			epoch += 1
			active = null
			impressedForActiveLoad = false
		},

		getActiveOwner: () => active,
	}
}
