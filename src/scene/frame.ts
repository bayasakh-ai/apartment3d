/**
 * The 3D view renders only when something changes (camera, store, animation).
 * The sun's shadow map is re-drawn only while something that casts a shadow moves or changes;
 * orbiting the camera alone reuses it.
 */
export const frame = { shadowFrames: 4 }

/** Ask for shadow updates for the next few frames (covers React mounting new meshes). */
export function dirtyShadows(frames = 4) {
  frame.shadowFrames = Math.max(frame.shadowFrames, frames)
}
