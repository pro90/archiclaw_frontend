import { Tool } from './BaseTool'
import { Point } from '../types'
import { state, pushUndo } from '../state'
import { renderAll } from '../renderer'
import { distToWall } from '../utils/geometry'

export class SelectTool implements Tool {
  name = 'select'

  onMouseDown(worldPos: Point): void {
    // Find nearest element
    let bestDist = 0.3
    let bestId: string | null = null

    for (const w of state.floorplan.walls) {
      const d = distToWall(worldPos, w)
      if (d < bestDist) {
        bestDist = d
        bestId = w.id
      }
    }

    state.selectedId = bestId
    renderAll()
  }

  onMouseMove(): void {}
  onMouseUp(): void {}

  onKeyDown(e: KeyboardEvent): void {
    if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedId) {
      pushUndo()
      const id = state.selectedId
      state.floorplan.walls = state.floorplan.walls.filter(w => w.id !== id)
      // Remove doors/windows on deleted wall
      state.floorplan.doors = state.floorplan.doors.filter(d => d.wallId !== id)
      state.floorplan.windows = state.floorplan.windows.filter(w => w.wallId !== id)
      state.selectedId = null
      renderAll()
    }
  }

  deactivate(): void {
    state.selectedId = null
  }
}
