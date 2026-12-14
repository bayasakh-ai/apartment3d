import { create } from 'zustand'

export type View = 'building' | 'floor' | 'unit' | 'room'

type State = {
  view: View
  floor: number | null
  unitId: string | null
  roomId: string | null
  hour: number
  hoverFloor: number | null
  hoverUnit: string | null
  roomsFilter: number | null
  goBuilding: () => void
  goFloor: (floor: number) => void
  goUnit: (unitId: string, floor: number) => void
  goRoom: (roomId: string) => void
  back: () => void
  setHour: (h: number) => void
  setHoverFloor: (f: number | null) => void
  setHoverUnit: (u: string | null) => void
  setRoomsFilter: (n: number | null) => void
}

export const useStore = create<State>((set, get) => ({
  view: 'building',
  floor: null,
  unitId: null,
  roomId: null,
  hour: 14,
  hoverFloor: null,
  hoverUnit: null,
  roomsFilter: null,
  goBuilding: () => set({ view: 'building', floor: null, unitId: null, roomId: null }),
  goFloor: (floor) => set({ view: 'floor', floor, unitId: null, roomId: null, hoverFloor: null }),
  goUnit: (unitId, floor) => set({ view: 'unit', floor, unitId, roomId: null, hoverUnit: null }),
  goRoom: (roomId) => set({ view: 'room', roomId }),
  back: () => {
    const s = get()
    if (s.view === 'room') set({ view: 'unit', roomId: null })
    else if (s.view === 'unit') set({ view: 'floor', unitId: null })
    else if (s.view === 'floor') s.goBuilding()
  },
  setHour: (hour) => set({ hour }),
  setHoverFloor: (hoverFloor) => set({ hoverFloor }),
  setHoverUnit: (hoverUnit) => set({ hoverUnit }),
  setRoomsFilter: (roomsFilter) => set({ roomsFilter }),
}))
