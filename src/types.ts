export interface Point {
  x: number
  y: number
}

export interface WallData {
  id: string
  start: Point
  end: Point
  thickness: number
}

export type DoorType = 'single' | 'double' | 'sliding' | 'pocket' | 'bifold'

export interface DoorData {
  id: string
  wallId: string
  position: number // 0-1 along wall
  width: number
  side: 'left' | 'right'
  type: DoorType
}

export type WindowType = 'casement' | 'fixed' | 'sliding' | 'awning'

export interface WindowData {
  id: string
  wallId: string
  position: number // 0-1 along wall
  width: number
  type: WindowType
}

export interface StairsData {
  id: string
  start: Point
  end: Point
  width: number
  direction: 'up' | 'down'
}

export interface LabelData {
  id: string
  text: string
  x: number
  y: number
  fontSize: number
}

export interface Floorplan {
  version: number
  name: string
  gridSize: number
  walls: WallData[]
  doors: DoorData[]
  windows: WindowData[]
  stairs: StairsData[]
  labels: LabelData[]
}

export type ToolName = 'select' | 'wall' | 'door' | 'window' | 'stairs'
