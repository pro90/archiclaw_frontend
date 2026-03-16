import Konva from 'konva'
import { Tool } from './BaseTool'
import { Point } from '../types'
import { state, pushUndo } from '../state'
import { interactionLayer, renderAll } from '../renderer'
import { snapPoint, snapAngle, genId } from '../utils/geometry'

export class WallTool implements Tool {
  name = 'wall'
  private startPoint: Point | null = null
  private ghostLine: Konva.Line | null = null
  private startDot: Konva.Circle | null = null
  private chainDots: Konva.Circle[] = []
  private lastClickTime = 0

  onMouseDown(worldPos: Point): void {
    const snapped = snapPoint(worldPos, state.floorplan.gridSize)
    const now = Date.now()
    const isDoubleClick = now - this.lastClickTime < 350
    this.lastClickTime = now

    if (!this.startPoint) {
      // First click: begin polyline
      pushUndo()
      this.startPoint = snapped
      this.startDot = new Konva.Circle({
        x: snapped.x,
        y: -snapped.y,
        radius: 0.08,
        fill: '#e94560',
      })
      interactionLayer.add(this.startDot)
      interactionLayer.batchDraw()
    } else {
      // Subsequent click: add wall segment and chain
      const end = snapPoint(snapAngle(this.startPoint, snapped), state.floorplan.gridSize)

      if (isDoubleClick) {
        // Double-click: finish polyline without adding zero-length segment
        this.cleanup()
        renderAll()
        return
      }

      if (end.x === this.startPoint.x && end.y === this.startPoint.y) return

      state.floorplan.walls.push({
        id: genId('w'),
        start: { ...this.startPoint },
        end: { ...end },
        thickness: 0.15,
      })
      renderAll()

      // Chain: end becomes next start
      this.startPoint = end
      // Add a dot at the chain point
      const dot = new Konva.Circle({
        x: end.x,
        y: -end.y,
        radius: 0.06,
        fill: '#e94560',
      })
      interactionLayer.add(dot)
      this.chainDots.push(dot)
      interactionLayer.batchDraw()
    }
  }

  onMouseMove(worldPos: Point): void {
    if (!this.startPoint) return
    const snapped = snapPoint(snapAngle(this.startPoint, worldPos), state.floorplan.gridSize)

    if (this.ghostLine) {
      this.ghostLine.destroy()
    }
    this.ghostLine = new Konva.Line({
      points: [this.startPoint.x, -this.startPoint.y, snapped.x, -snapped.y],
      stroke: '#e94560',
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
    }
  }

  deactivate(): void {
    this.cleanup()
  }

  private cleanup() {
    this.startPoint = null
    this.ghostLine?.destroy()
    this.ghostLine = null
    this.startDot?.destroy()
    this.startDot = null
    for (const dot of this.chainDots) dot.destroy()
    this.chainDots = []
    interactionLayer.batchDraw()
  }
}
