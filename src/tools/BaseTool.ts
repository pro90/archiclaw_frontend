import { Point } from '../types'

export interface Tool {
  name: string
  onMouseDown(worldPos: Point, e: MouseEvent): void
  onMouseMove(worldPos: Point, e: MouseEvent): void
  onMouseUp(worldPos: Point, e: MouseEvent): void
  onKeyDown(e: KeyboardEvent): void
  deactivate(): void
}
