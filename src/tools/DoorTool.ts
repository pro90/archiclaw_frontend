import Konva from 'konva'
import { Tool } from './BaseTool'
import { Point, DoorType } from '../types'
import { state, pushUndo } from '../state'
import { interactionLayer, renderAll } from '../renderer'
import { findNearestWall, projectOnWall, pointOnWall, genId } from '../utils/geometry'

const DOOR_TYPES: DoorType[] = ['single', 'double', 'sliding', 'pocket', 'bifold']

export class DoorTool implements Tool {
  name = 'door'
  private highlight: Konva.Circle | null = null
  private typeIndex = 0
  private sideLeft = true

  get doorType(): DoorType { return DOOR_TYPES[this.typeIndex] }

  onMouseDown(worldPos: Point): void {
    const wall = findNearestWall(worldPos, state.floorplan.walls, 0.5)
    if (!wall) return

    const t = projectOnWall(worldPos, wall)
    pushUndo()
    state.floorplan.doors.push({
      id: genId('d'),
      wallId: wall.id,
      position: t,
      width: 0.9,
      side: this.sideLeft ? 'left' : 'right',
      type: this.doorType,
    })
    renderAll()
  }

  onMouseMove(worldPos: Point): void {
    this.highlight?.destroy()
    const wall = findNearestWall(worldPos, state.floorplan.walls, 0.5)
    if (wall) {
      const t = projectOnWall(worldPos, wall)
      const pos = pointOnWall(wall, t)
      this.highlight = new Konva.Circle({
        x: pos.x,
        y: -pos.y,
        radius: 0.1,
        fill: '#60a5fa',
        opacity: 0.7,
      })
      interactionLayer.add(this.highlight)
    }
    interactionLayer.batchDraw()
  }

  onMouseUp(): void {}

  onKeyDown(e: KeyboardEvent): void {
    if (e.key === 't' || e.key === 'T') {
      // Cycle door type
      this.typeIndex = (this.typeIndex + 1) % DOOR_TYPES.length
      this.broadcastType()
    } else if (e.key === 'f' || e.key === 'F') {
      // Flip side
      this.sideLeft = !this.sideLeft
      this.broadcastSide()
    }
  }

  deactivate(): void {
    this.highlight?.destroy()
    this.highlight = null
    interactionLayer.batchDraw()
  }

  private broadcastType() {
    const el = document.getElementById('status')
    if (el) el.textContent = `Door: ${this.doorType} [T=cycle type, F=flip side]`
  }

  private broadcastSide() {
    const el = document.getElementById('status')
    if (el) el.textContent = `Door: ${this.doorType}, side=${this.sideLeft ? 'left' : 'right'} [T=cycle type, F=flip side]`
  }
}
