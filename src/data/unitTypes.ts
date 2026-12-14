import type { UnitType } from './types'

// Sample layouts. Replace these with the developer's real floor plans (meters).
// Local coords: y = 0 is the window wall, y = depth is the corridor wall with the entry door.

export const TYPE_A: UnitType = {
  id: 'A',
  name: 'Type A · 2 өрөө',
  rooms: 2,
  width: 8,
  depth: 6,
  plan: [
    { id: 'living', name: 'Living + kitchen', kind: 'living', x: 0, y: 0, w: 5, d: 4 },
    { id: 'bed1', name: 'Bedroom', kind: 'bedroom', x: 5, y: 0, w: 3, d: 4 },
    { id: 'hall', name: 'Hall', kind: 'hall', x: 0, y: 4, w: 5, d: 2 },
    { id: 'bath', name: 'Bathroom', kind: 'bath', x: 5, y: 4, w: 3, d: 2 },
  ],
  openings: [
    { kind: 'door', axis: 'h', at: 6, from: 2, to: 3 }, // entry
    { kind: 'door', axis: 'h', at: 4, from: 0.6, to: 2.2 }, // hall -> living (wide)
    { kind: 'door', axis: 'v', at: 5, from: 3, to: 3.9 }, // living -> bedroom
    { kind: 'door', axis: 'v', at: 5, from: 4.5, to: 5.3 }, // hall -> bath
    { kind: 'window', axis: 'h', at: 0, from: 0.8, to: 4.2 },
    { kind: 'window', axis: 'h', at: 0, from: 5.6, to: 7.4 },
  ],
  furniture: [
    { kind: 'sofa', x: 0.2, y: 1.0, w: 0.9, d: 2.2, h: 0.8 },
    { kind: 'table', x: 1.5, y: 1.6, w: 0.6, d: 1.0, h: 0.4 },
    { kind: 'table', x: 2.9, y: 1.2, w: 1.2, d: 0.8, h: 0.75 },
    { kind: 'counter', x: 2.4, y: 3.3, w: 2.5, d: 0.6, h: 0.9 },
    { kind: 'bed', x: 6.0, y: 0.9, w: 1.9, d: 1.6, h: 0.5 },
    { kind: 'wardrobe', x: 7.2, y: 3.2, w: 0.7, d: 0.7, h: 2.1 },
    { kind: 'tub', x: 6.3, y: 4.1, w: 1.6, d: 0.75, h: 0.55 },
  ],
}

export const TYPE_B: UnitType = {
  id: 'B',
  name: 'Type B · 3 өрөө',
  rooms: 3,
  width: 12,
  depth: 6,
  plan: [
    { id: 'living', name: 'Living room', kind: 'living', x: 0, y: 0, w: 5, d: 4 },
    { id: 'bed1', name: 'Bedroom 1', kind: 'bedroom', x: 5, y: 0, w: 3.5, d: 4 },
    { id: 'bed2', name: 'Bedroom 2', kind: 'bedroom', x: 8.5, y: 0, w: 3.5, d: 4 },
    { id: 'kitchen', name: 'Kitchen', kind: 'kitchen', x: 0, y: 4, w: 3.5, d: 2 },
    { id: 'hall', name: 'Hall', kind: 'hall', x: 3.5, y: 4, w: 6, d: 2 },
    { id: 'bath', name: 'Bathroom', kind: 'bath', x: 9.5, y: 4, w: 2.5, d: 2 },
  ],
  openings: [
    { kind: 'door', axis: 'h', at: 6, from: 5, to: 6 }, // entry
    { kind: 'door', axis: 'v', at: 3.5, from: 4.4, to: 5.3 }, // hall -> kitchen
    { kind: 'door', axis: 'h', at: 4, from: 3.8, to: 4.8 }, // hall -> living
    { kind: 'door', axis: 'h', at: 4, from: 6.2, to: 7.1 }, // hall -> bed1
    { kind: 'door', axis: 'h', at: 4, from: 8.6, to: 9.4 }, // hall -> bed2
    { kind: 'door', axis: 'v', at: 9.5, from: 4.5, to: 5.3 }, // hall -> bath
    { kind: 'window', axis: 'h', at: 0, from: 0.8, to: 4.2 },
    { kind: 'window', axis: 'h', at: 0, from: 5.8, to: 7.7 },
    { kind: 'window', axis: 'h', at: 0, from: 9.3, to: 11.2 },
  ],
  furniture: [
    { kind: 'sofa', x: 0.2, y: 1.0, w: 0.9, d: 2.2, h: 0.8 },
    { kind: 'table', x: 1.5, y: 1.6, w: 0.6, d: 1.0, h: 0.4 },
    { kind: 'bed', x: 6.5, y: 0.9, w: 1.9, d: 1.6, h: 0.5 },
    { kind: 'bed', x: 10.0, y: 0.9, w: 1.9, d: 1.4, h: 0.5 },
    { kind: 'counter', x: 0.15, y: 5.3, w: 3.0, d: 0.6, h: 0.9 },
    { kind: 'tub', x: 10.3, y: 4.1, w: 1.6, d: 0.75, h: 0.55 },
  ],
}

export const UNIT_TYPES: Record<string, UnitType> = { A: TYPE_A, B: TYPE_B }
