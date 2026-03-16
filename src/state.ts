import { Floorplan, ToolName } from './types'

export interface AppState {
  floorplan: Floorplan
  activeTool: ToolName
  selectedId: string | null
  undoStack: string[]
  redoStack: string[]
}

function emptyFloorplan(): Floorplan {
  return {
    version: 1,
    name: 'Untitled',
    gridSize: 0.25,
    walls: [],
    doors: [],
    windows: [],
    stairs: [],
    labels: [],
  }
}

export const state: AppState = {
  floorplan: emptyFloorplan(),
  activeTool: 'wall',
  selectedId: null,
  undoStack: [],
  redoStack: [],
}

export function pushUndo() {
  state.undoStack.push(JSON.stringify(state.floorplan))
  state.redoStack = []
  if (state.undoStack.length > 50) state.undoStack.shift()
}

export function undo() {
  if (state.undoStack.length === 0) return
  state.redoStack.push(JSON.stringify(state.floorplan))
  state.floorplan = JSON.parse(state.undoStack.pop()!)
}

export function redo() {
  if (state.redoStack.length === 0) return
  state.undoStack.push(JSON.stringify(state.floorplan))
  state.floorplan = JSON.parse(state.redoStack.pop()!)
}
