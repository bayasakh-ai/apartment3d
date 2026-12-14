import { Vector3 } from 'three'
import { SPEC } from '../data/building'
import { solarPosition, utcFor, type Season } from './solar'

export type { Season }
const RAD = Math.PI / 180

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
