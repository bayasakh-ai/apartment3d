import { Vector3 } from 'three'
import { SPEC } from '../data/building'

// Real solar position for Ulaanbaatar (low-precision NOAA-style formula, good to ~0.5°).
export const LAT = 47.92
export const LON = 106.92
export const UTC_OFFSET = 8

export type Season = 'today' | 'winter' | 'spring' | 'summer' | 'autumn'

const RAD = Math.PI / 180

/** Month/day for each season preset (solstices and equinoxes). */
function seasonDate(season: Season, now = new Date()): { y: number; m: number; d: number } {
  const y = now.getFullYear()
  switch (season) {
    case 'winter':
      return { y, m: 11, d: 21 }
    case 'spring':
      return { y, m: 2, d: 20 }
    case 'summer':
      return { y, m: 5, d: 21 }
    case 'autumn':
      return { y, m: 8, d: 22 }
    default: {
      // "today" in Ulaanbaatar
      const ub = new Date(now.getTime() + UTC_OFFSET * 3600_000)
      return { y: ub.getUTCFullYear(), m: ub.getUTCMonth(), d: ub.getUTCDate() }
    }
  }
}

/** Elevation and azimuth (degrees; azimuth from north, clockwise) for a UTC timestamp. */
export function solarPosition(utcMs: number, lat = LAT, lon = LON) {
  const d = utcMs / 86400000 + 2440587.5 - 2451545.0 // days since J2000
  const g = (357.529 + 0.98560028 * d) * RAD
  const q = 280.459 + 0.98564736 * d
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD
  const e = (23.439 - 0.00000036 * d) * RAD
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))
  const dec = Math.asin(Math.sin(e) * Math.sin(L))
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24
  const ha = (gmst * 15 + lon) * RAD - ra
  const phi = lat * RAD
  const el = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha))
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(ha))
  return { elevation: el / RAD, azimuth: ((az / RAD) % 360 + 360) % 360 }
}

export function utcFor(season: Season, hour: number) {
  const { y, m, d } = seasonDate(season)
  return Date.UTC(y, m, d, 0, 0) + (hour - UTC_OFFSET) * 3600_000
}

/** Sunrise / sunset (local hours) for the season, found by scanning the day. */
export function daylight(season: Season) {
  let rise: number | null = null
  let set: number | null = null
  let prev = solarPosition(utcFor(season, 0)).elevation
  for (let h = 0.1; h <= 24; h += 0.1) {
    const el = solarPosition(utcFor(season, h)).elevation
    if (prev < -0.83 && el >= -0.83 && rise === null) rise = h
    if (prev >= -0.83 && el < -0.83) set = h
    prev = el
  }
  return { rise, set }
}

export function sunState(hour: number, season: Season) {
  const { elevation: elDeg, azimuth: azDeg } = solarPosition(utcFor(season, hour))
  const el = Math.max(elDeg, -12) * RAD
  const az = azDeg * RAD
  // north on the drawing, rotated clockwise by northAngle from "up"
  const theta = (SPEC.northAngle ?? 0) * RAD
  const north = { x: Math.sin(theta), z: -Math.cos(theta) }
  const east = { x: Math.cos(theta), z: Math.sin(theta) }
  const hx = Math.cos(az) * north.x + Math.sin(az) * east.x
  const hz = Math.cos(az) * north.z + Math.sin(az) * east.z
  const R = 140
  const position = new Vector3(hx * Math.cos(el) * R, Math.sin(el) * R, hz * Math.cos(el) * R)
  const night = Math.min(Math.max(1 - (elDeg + 2) / 10, 0), 1) // 0 = full day, 1 = night
  return { position, elevation: el, elevationDeg: elDeg, night }
}
