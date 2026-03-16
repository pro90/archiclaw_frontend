import Konva from 'konva'
import { Tool } from './BaseTool'
import { Point } from '../types'
import { state, pushUndo } from '../state'
import { interactionLayer, renderAll } from '../renderer'
import { snapPoint, snapAngle, genId } from '../utils/geometry'

export class StairsTool implements Tool {
  name = 'stairs'
  private startPoint: Point | null = null
  private ghostLine: Konva.Line | null = null
  private direction: 'up' | 'down' = 'up'

  onMouseDown(worldPos: Point): void {
    const snapped = snapPoint(worldPos, state.floorplan.gridSize)

    if (!this.startPoint) {
      this.startPoint = snapped
    } else {
      const end = snapPoint(snapAngle(this.startPoint, snapped), state.floorplan.gridSize)
      if (end.x !== this.startPoint.x || end.y !== this.startPoint.y) {
        pushUndo()
        state.floorplan.stairs.push({
          id: genId('st'),
          start: { ...this.startPoint },
          end: { ...end },
          width: 1.0,
          direction: this.direction,
        })
        renderAll()
      }
      this.cleanup()
    }
  }

  onMouseMove(worldPos: Point): void {
    if (!this.startPoint) return
    const snapped = snapPoint(snapAngle(this.startPoint, worldPos), state.floorplan.gridSize)
    this.ghostLine?.destroy()
    this.ghostLine = new Konva.Line({
      points: [this.startPoint.x, -this.startPoint.y, snapped.x, -snapped.y],
      stroke: '#6b7280',
      strokeWidth: 0.04,
      dash: [0.1, 0.1],
    })
    interactionLayer.add(this.ghostLine)
    interactionLayer.batchDraw()
  }

  onMouseUp(): void {}

  onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      this.cleanup()
    } else if (e.key === 't' || e.key === 'T') {
      this.direction = this.direction === 'up' ? 'down' : 'up'
      const el = document.getElementById('status')
      if (el) el.textContent = `Stairs: ${this.direction} [T=toggle direction]`
    }
  }

  deactivate(): void {
    this.cleanup()
  }

  private cleanup() {
    this.startPoint = null
    this.ghostLine?.destroy()
    this.ghostLine = null
    interactionLayer.batchDraw()
  }
}
