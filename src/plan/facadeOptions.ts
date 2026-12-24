import type { FacadeStyle } from './types'

export const FACADE_STYLES: FacadeStyle[] = ['panel', 'glass', 'metal', 'brick', 'concrete']
export const FACADE_COLORS: Record<FacadeStyle, string[]> = {
  panel: ['#e9d5bc', '#e6e1d8', '#b9b2a8', '#c7a88a'],
  glass: ['#7fa9b8', '#9aa4ad', '#4f6b78', '#b59a6a'],
  metal: ['#2f3338', '#b5653c', '#c9b48a', '#e8e6e1', '#3c5a73'],
  brick: ['#9a4b33', '#c9a27a', '#5a4a42'],
  concrete: ['#e4ded3', '#b8b4ad', '#d6c7ae'],
}
