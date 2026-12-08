/**
 * Shared consent vocabulary for Morse Trainer.
 * Analytics, advertising availability, and personalization stay independent.
 */

export type PurposeDecision = 'granted' | 'denied'

/** Bump when persisted consent meaning changes and users must re-confirm. */
export const CONSENT_POLICY_VERSION = 2

export type ConsentStorageStatus = 'ok' | 'unavailable' | 'corrupt'
