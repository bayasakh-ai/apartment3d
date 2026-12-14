import type { Camera } from 'three'

/** The 3D camera and canvas size, shared with DOM overlays (labels) outside the Canvas. */
export const bridge: { camera: Camera | null; width: number; height: number } = { camera: null, width: 0, height: 0 }
