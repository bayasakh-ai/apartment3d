// Rough device profile so phones get lighter rendering settings.
const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? 4 : 8
const narrow = typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 600
const touch = typeof window !== 'undefined' && 'ontouchstart' in window

export const LOW_POWER = cores <= 4 || (narrow && touch)
export const SHADOW_MAP = LOW_POWER ? 1024 : 2048
export const MAX_DPR = LOW_POWER ? 1.5 : 2
