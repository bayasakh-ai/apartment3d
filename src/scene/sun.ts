import { Vector3 } from 'three'

// Simple sun model, good enough to show which units get morning/afternoon light.
// World axes: -z = south, +x = west, -x = east.
// TODO: replace with a real solar position formula (latitude 47.9°N for Ulaanbaatar) + date picker.
export function sunState(hour: number) {
  const SUNRISE = 7
  const SUNSET = 19
  const NOON = 13
  const MAX_EL = (48 * Math.PI) / 180

  const t = (hour - SUNRISE) / (SUNSET - SUNRISE) // 0..1 during the day
  const elevation = Math.sin(Math.PI * Math.min(Math.max(t, -0.15), 1.15)) * MAX_EL
  const azimuth = ((hour - NOON) / 6) * (Math.PI / 2) // 0 = south, + = west

  const R = 120
  const position = new Vector3(
    Math.sin(azimuth) * Math.cos(elevation) * R,
    Math.sin(elevation) * R,
    -Math.cos(azimuth) * Math.cos(elevation) * R,
  )
  const elDeg = (elevation * 180) / Math.PI
  const night = Math.min(Math.max(1 - (elDeg + 2) / 10, 0), 1) // 0 = full day, 1 = night
  return { position, elevation, night }
}
