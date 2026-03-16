import { Point, WallData } from '../types'

export function snapToGrid(val: number, gridSize: number): number {
  return Math.round(val / gridSize) * gridSize
}

export function snapPoint(p: Point, gridSize: number): Point {
  return { x: snapToGrid(p.x, gridSize), y: snapToGrid(p.y, gridSize) }
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

export function wallLength(w: WallData): number {
  return distance(w.start, w.end)
}

export function wallAngle(w: WallData): number {
  return Math.atan2(w.end.y - w.start.y, w.end.x - w.start.x)
}

export function wallNormal(w: WallData): Point {
  const angle = wallAngle(w)
  return { x: -Math.sin(angle), y: Math.cos(angle) }
}

/** Get the 4 corners of a wall polygon given centerline + thickness */
export function wallPolygon(w: WallData): number[] {
  const n = wallNormal(w)
  const half = w.thickness / 2
  return [
    w.start.x + n.x * half, w.start.y + n.y * half,
    w.end.x + n.x * half, w.end.y + n.y * half,
    w.end.x - n.x * half, w.end.y - n.y * half,
    w.start.x - n.x * half, w.start.y - n.y * half,
  ]
}

/** Project a point onto a wall segment, returning 0-1 parameter */
export function projectOnWall(p: Point, w: WallData): number {
  const dx = w.end.x - w.start.x
  const dy = w.end.y - w.start.y
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return 0
  const t = ((p.x - w.start.x) * dx + (p.y - w.start.y) * dy) / len2
  return Math.max(0, Math.min(1, t))
}

/** Get world position at parameter t along a wall */
export function pointOnWall(w: WallData, t: number): Point {
  return {
    x: w.start.x + (w.end.x - w.start.x) * t,
    y: w.start.y + (w.end.y - w.start.y) * t,
  }
}

/** Distance from a point to the nearest point on a wall segment */
export function distToWall(p: Point, w: WallData): number {
  const t = projectOnWall(p, w)
  const closest = pointOnWall(w, t)
  return distance(p, closest)
}

/** Find nearest wall within maxDist (in world units) */
export function findNearestWall(
  p: Point,
  walls: WallData[],
  maxDist: number
): WallData | null {
  let best: WallData | null = null
  let bestDist = maxDist
  for (const w of walls) {
    const d = distToWall(p, w)
    if (d < bestDist) {
      bestDist = d
      best = w
    }
  }
  return best
}

/** Snap angle to nearest 90° if within threshold (radians) */
export function snapAngle(
  start: Point,
  end: Point,
  threshold = 0.1
): Point {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const angle = Math.atan2(dy, dx)
  const snapped = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2)
  if (Math.abs(angle - snapped) < threshold) {
    const len = Math.hypot(dx, dy)
    return {
      x: start.x + len * Math.cos(snapped),
      y: start.y + len * Math.sin(snapped),
    }
  }
  return end
}

let _nextId = 1
export function genId(prefix: string): string {
  return `${prefix}_${_nextId++}`
}
