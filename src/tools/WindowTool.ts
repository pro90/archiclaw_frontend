import Konva from 'konva'
import { Tool } from './BaseTool'
import { Point, WindowType } from '../types'
import { state, pushUndo } from '../state'
import { interactionLayer, renderAll } from '../renderer'
import { findNearestWall, projectOnWall, pointOnWall, genId } from '../utils/geometry'

const WINDOW_TYPES: WindowType[] = ['casement', 'fixed', 'sliding', 'awning']

export class WindowTool implements Tool {
  name = 'window'
  private highlight: Konva.Rect | null = null
  private typeIndex = 0

  get windowType(): WindowType { return WINDOW_TYPES[this.typeIndex] }

  onMouseDown(worldPos: Point): void {
    const wall = findNearestWall(worldPos, state.floorplan.walls, 0.5)
    if (!wall) return

    const t = projectOnWall(worldPos, wall)
    pushUndo()
    state.floorplan.windows.push({
      id: genId('win'),
      wallId: wall.id,
      position: t,
      width: 1.2,
      type: this.windowType,
    })
    renderAll()
  }

  onMouseMove(worldPos: Point): void {
    this.highlight?.destroy()
    const wall = findNearestWall(worldPos, state.floorplan.walls, 0.5)
    if (wall) {
      const t = projectOnWall(worldPos, wall)
      const pos = pointOnWall(wall, t)
      this.highlight = new Konva.Rect({
        x: pos.x - 0.08,
        y: -pos.y - 0.08,
        width: 0.16,
        height: 0.16,
        fill: '#34d399',
        opacity: 0.7,
      })
      interactionLayer.add(this.highlight)
    }
    interactionLayer.batchDraw()
  }

  onMouseUp(): void {}

  onKeyDown(e: KeyboardEvent): void {
    if (e.key === 't' || e.key === 'T') {
      this.typeIndex = (this.typeIndex + 1) % WINDOW_TYPES.length
      const el = document.getElementById('status')
      if (el) el.textContent = `Window: ${this.windowType} [T=cycle type]`
    }
  }

  deactivate(): void {
    this.highlight?.destroy()
    this.highlight = null
    interactionLayer.batchDraw()
  }
}
