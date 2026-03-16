import Konva from 'konva'
import { state } from './state'
import { wallPolygon, pointOnWall, wallAngle, wallLength, wallNormal, distance } from './utils/geometry'
import { WallData, DoorData, WindowData, StairsData } from './types'

const BASE_SCALE = 50

export let stage: Konva.Stage
export let gridLayer: Konva.Layer
export let wallLayer: Konva.Layer
export let openingLayer: Konva.Layer
export let labelLayer: Konva.Layer
export let interactionLayer: Konva.Layer

export function initRenderer(container: HTMLDivElement) {
  const rect = container.getBoundingClientRect()

  stage = new Konva.Stage({
    container,
    width: rect.width,
    height: rect.height,
    draggable: true,
  })

  stage.x(rect.width / 2)
  stage.y(rect.height / 2)
  stage.scaleX(BASE_SCALE)
  stage.scaleY(BASE_SCALE)

  gridLayer = new Konva.Layer({ listening: false })
  wallLayer = new Konva.Layer({ listening: false })
  openingLayer = new Konva.Layer({ listening: false })
  labelLayer = new Konva.Layer({ listening: false })
  interactionLayer = new Konva.Layer()

  stage.add(gridLayer)
  stage.add(wallLayer)
  stage.add(openingLayer)
  stage.add(labelLayer)
  stage.add(interactionLayer)

  stage.on('wheel', (e) => {
    e.evt.preventDefault()
    const oldScale = stage.scaleX()
    const pointer = stage.getPointerPosition()!
    const factor = e.evt.deltaY < 0 ? 1.1 : 0.9
    const newScale = oldScale * factor
    if (newScale < 5 || newScale > 500) return

    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    }
    stage.scaleX(newScale)
    stage.scaleY(newScale)
    stage.x(pointer.x - mousePointTo.x * newScale)
    stage.y(pointer.y - mousePointTo.y * newScale)
    drawGrid()
  })

  const observer = new ResizeObserver(() => {
    const r = container.getBoundingClientRect()
    stage.width(r.width)
    stage.height(r.height)
    drawGrid()
  })
  observer.observe(container)
  drawGrid()
}

export function stageToWorld(px: number, py: number) {
  const transform = stage.getAbsoluteTransform().copy().invert()
  const p = transform.point({ x: px, y: py })
  return { x: p.x, y: -p.y }
}

export function drawGrid() {
  gridLayer.destroyChildren()
  const scale = stage.scaleX()
  const topLeft = stageToWorld(0, 0)
  const bottomRight = stageToWorld(stage.width(), stage.height())

  let gridSize = state.floorplan.gridSize
  while (gridSize * scale < 15) gridSize *= 2
  while (gridSize * scale > 80) gridSize /= 2

  const minX = Math.floor(Math.min(topLeft.x, bottomRight.x) / gridSize) * gridSize
  const maxX = Math.ceil(Math.max(topLeft.x, bottomRight.x) / gridSize) * gridSize
  const minY = Math.floor(Math.min(topLeft.y, bottomRight.y) / gridSize) * gridSize
  const maxY = Math.ceil(Math.max(topLeft.y, bottomRight.y) / gridSize) * gridSize

  const dotSize = 1.5 / scale
  for (let x = minX; x <= maxX; x += gridSize) {
    for (let y = minY; y <= maxY; y += gridSize) {
      gridLayer.add(new Konva.Circle({ x, y: -y, radius: dotSize, fill: '#374151' }))
    }
  }

  const crossSize = 0.3
  const lineWidth = 1.5 / scale
  gridLayer.add(new Konva.Line({ points: [-crossSize, 0, crossSize, 0], stroke: '#4b5563', strokeWidth: lineWidth }))
  gridLayer.add(new Konva.Line({ points: [0, -crossSize, 0, crossSize], stroke: '#4b5563', strokeWidth: lineWidth }))
  gridLayer.batchDraw()
}

// ─── Wall rendering with opening gaps ──────────────────────────────

function wallOpenings(wall: WallData) {
  const len = wallLength(wall)
  if (len === 0) return []

  const openings: { tStart: number; tEnd: number }[] = []

  for (const d of state.floorplan.doors) {
    if (d.wallId !== wall.id) continue
    const halfT = (d.width / 2) / len
    openings.push({ tStart: Math.max(0, d.position - halfT), tEnd: Math.min(1, d.position + halfT) })
  }
  for (const w of state.floorplan.windows) {
    if (w.wallId !== wall.id) continue
    const halfT = (w.width / 2) / len
    openings.push({ tStart: Math.max(0, w.position - halfT), tEnd: Math.min(1, w.position + halfT) })
  }

  openings.sort((a, b) => a.tStart - b.tStart)
  return openings
}

function drawWallSegment(layer: Konva.Layer, wall: WallData, t0: number, t1: number) {
  const s = pointOnWall(wall, t0)
  const e = pointOnWall(wall, t1)
  const seg: WallData = { id: '', start: s, end: e, thickness: wall.thickness }
  const pts = wallPolygon(seg)
  layer.add(new Konva.Line({
    points: pts.map((v, i) => i % 2 === 1 ? -v : v),
    closed: true,
    fill: '#e5e7eb',
    stroke: '#9ca3af',
    strokeWidth: 0.02,
  }))
}

function drawWall(layer: Konva.Layer, w: WallData) {
  const openings = wallOpenings(w)
  if (openings.length === 0) {
    drawWallSegment(layer, w, 0, 1)
    return
  }
  let cursor = 0
  for (const o of openings) {
    if (o.tStart > cursor) drawWallSegment(layer, w, cursor, o.tStart)
    cursor = o.tEnd
  }
  if (cursor < 1) drawWallSegment(layer, w, cursor, 1)
}

// ─── BIM Door Symbols ──────────────────────────────────────────────

const DOOR_STROKE = '#1e3a5f'
const DOOR_STROKE_WIDTH = 0.025

function drawDoor(layer: Konva.Layer, d: DoorData) {
  const wall = state.floorplan.walls.find(w => w.id === d.wallId)
  if (!wall) return

  const pos = pointOnWall(wall, d.position)
  const angle = wallAngle(wall)
  const halfW = d.width / 2
  const sideSign = d.side === 'left' ? 1 : -1

  const group = new Konva.Group({
    x: pos.x,
    y: -pos.y,
    rotation: -angle * 180 / Math.PI,
  })

  switch (d.type) {
    case 'single':
      drawSingleDoor(group, halfW, sideSign)
      break
    case 'double':
      drawDoubleDoor(group, halfW, sideSign)
      break
    case 'sliding':
      drawSlidingDoor(group, halfW)
      break
    case 'pocket':
      drawPocketDoor(group, halfW)
      break
    case 'bifold':
      drawBifoldDoor(group, halfW, sideSign)
      break
  }

  layer.add(group)
}

/** Standard single swing door: hinge dot + leaf line + 90° arc */
function drawSingleDoor(g: Konva.Group, halfW: number, sideSign: number) {
  const w = halfW * 2

  // Hinge point (at one edge of the opening)
  const hx = -halfW
  // Door leaf: line from hinge perpendicular into the room
  g.add(new Konva.Line({
    points: [hx, 0, hx, -w * sideSign],
    stroke: DOOR_STROKE,
    strokeWidth: DOOR_STROKE_WIDTH,
  }))

  // 90° swing arc from open (perpendicular) to closed (along wall)
  g.add(new Konva.Arc({
    x: hx, y: 0,
    innerRadius: w,
    outerRadius: w,
    angle: 90,
    rotation: sideSign === 1 ? -90 : 0,
    stroke: DOOR_STROKE,
    strokeWidth: 0.015,
    dash: [0.06, 0.04],
  }))

  // Hinge dot
  g.add(new Konva.Circle({
    x: hx, y: 0,
    radius: 0.04,
    fill: DOOR_STROKE,
  }))
}

/** Double swing door: two leaves mirrored from center */
function drawDoubleDoor(g: Konva.Group, halfW: number, sideSign: number) {
  // Left leaf
  g.add(new Konva.Line({
    points: [-halfW, 0, -halfW, -halfW * sideSign],
    stroke: DOOR_STROKE,
    strokeWidth: DOOR_STROKE_WIDTH,
  }))
  g.add(new Konva.Arc({
    x: -halfW, y: 0,
    innerRadius: halfW,
    outerRadius: halfW,
    angle: 90,
    rotation: sideSign === 1 ? -90 : 0,
    stroke: DOOR_STROKE,
    strokeWidth: 0.015,
    dash: [0.06, 0.04],
  }))
  g.add(new Konva.Circle({ x: -halfW, y: 0, radius: 0.04, fill: DOOR_STROKE }))

  // Right leaf (mirrored)
  g.add(new Konva.Line({
    points: [halfW, 0, halfW, -halfW * sideSign],
    stroke: DOOR_STROKE,
    strokeWidth: DOOR_STROKE_WIDTH,
  }))
  g.add(new Konva.Arc({
    x: halfW, y: 0,
    innerRadius: halfW,
    outerRadius: halfW,
    angle: 90,
    rotation: sideSign === 1 ? -180 : 90,
    stroke: DOOR_STROKE,
    strokeWidth: 0.015,
    dash: [0.06, 0.04],
  }))
  g.add(new Konva.Circle({ x: halfW, y: 0, radius: 0.04, fill: DOOR_STROKE }))
}

/** Sliding door: two overlapping panels with arrow */
function drawSlidingDoor(g: Konva.Group, halfW: number) {
  const t = 0.04 // panel offset from center

  // Fixed panel (top)
  g.add(new Konva.Line({
    points: [-halfW, -t, halfW * 0.1, -t],
    stroke: DOOR_STROKE,
    strokeWidth: DOOR_STROKE_WIDTH,
  }))
  // Sliding panel (bottom)
  g.add(new Konva.Line({
    points: [-halfW * 0.1, t, halfW, t],
    stroke: DOOR_STROKE,
    strokeWidth: DOOR_STROKE_WIDTH,
  }))

  // Arrow showing slide direction
  const arrowY = 0
  g.add(new Konva.Arrow({
    points: [halfW * 0.3, arrowY, -halfW * 0.3, arrowY],
    stroke: DOOR_STROKE,
    strokeWidth: 0.015,
    pointerLength: 0.06,
    pointerWidth: 0.05,
    fill: DOOR_STROKE,
  }))
}

/** Pocket door: panel slides into wall cavity */
function drawPocketDoor(g: Konva.Group, halfW: number) {
  // Panel (shown partially retracted into wall)
  g.add(new Konva.Line({
    points: [-halfW, 0, halfW * 0.3, 0],
    stroke: DOOR_STROKE,
    strokeWidth: DOOR_STROKE_WIDTH,
  }))

  // Dashed line showing pocket cavity in wall
  g.add(new Konva.Line({
    points: [halfW * 0.3, 0, halfW, 0],
    stroke: DOOR_STROKE,
    strokeWidth: 0.015,
    dash: [0.04, 0.04],
  }))

  // Arrow
  g.add(new Konva.Arrow({
    points: [-halfW * 0.2, 0.08, halfW * 0.5, 0.08],
    stroke: DOOR_STROKE,
    strokeWidth: 0.012,
    pointerLength: 0.05,
    pointerWidth: 0.04,
    fill: DOOR_STROKE,
  }))
}

/** Bifold door: two hinged panels folding */
function drawBifoldDoor(g: Konva.Group, halfW: number, sideSign: number) {
  const panelW = halfW // each panel is half the opening
  const foldAngle = Math.PI / 6 // 30° fold
  const foldOffset = panelW * Math.sin(foldAngle)
  const foldDepth = panelW * Math.cos(foldAngle) * sideSign

  // Panel 1: from hinge at -halfW, angled into room
  g.add(new Konva.Line({
    points: [-halfW, 0, -halfW + foldOffset, -foldDepth],
    stroke: DOOR_STROKE,
    strokeWidth: DOOR_STROKE_WIDTH,
  }))

  // Panel 2: from fold point back toward wall
  g.add(new Konva.Line({
    points: [-halfW + foldOffset, -foldDepth, -halfW + foldOffset * 2, 0],
    stroke: DOOR_STROKE,
    strokeWidth: DOOR_STROKE_WIDTH,
  }))

  // Hinge dots
  g.add(new Konva.Circle({ x: -halfW, y: 0, radius: 0.03, fill: DOOR_STROKE }))
  g.add(new Konva.Circle({ x: -halfW + foldOffset, y: -foldDepth, radius: 0.03, fill: DOOR_STROKE }))

  // Dashed arc showing swing path
  g.add(new Konva.Arc({
    x: -halfW, y: 0,
    innerRadius: halfW * 2 * Math.cos(foldAngle),
    outerRadius: halfW * 2 * Math.cos(foldAngle),
    angle: 30,
    rotation: sideSign === 1 ? -30 : 0,
    stroke: DOOR_STROKE,
    strokeWidth: 0.012,
    dash: [0.04, 0.04],
  }))
}

// ─── BIM Window Symbols ────────────────────────────────────────────

const WIN_STROKE = '#1a5c3a'
const WIN_STROKE_WIDTH = 0.025

function drawWindow(layer: Konva.Layer, win: WindowData) {
  const wall = state.floorplan.walls.find(w => w.id === win.wallId)
  if (!wall) return

  const pos = pointOnWall(wall, win.position)
  const angle = wallAngle(wall)
  const halfW = win.width / 2
  const t = wall.thickness / 2

  const group = new Konva.Group({
    x: pos.x,
    y: -pos.y,
    rotation: -angle * 180 / Math.PI,
  })

  switch (win.type) {
    case 'casement':
      drawCasementWindow(group, halfW, t)
      break
    case 'fixed':
      drawFixedWindow(group, halfW, t)
      break
    case 'sliding':
      drawSlidingWindow(group, halfW, t)
      break
    case 'awning':
      drawAwningWindow(group, halfW, t)
      break
  }

  layer.add(group)
}

/** Casement window: frame + glass line + opening arc */
function drawCasementWindow(g: Konva.Group, halfW: number, t: number) {
  // Frame outer lines (at wall faces)
  g.add(new Konva.Line({ points: [-halfW, -t, halfW, -t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))
  g.add(new Konva.Line({ points: [-halfW, t, halfW, t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))

  // Frame end caps
  g.add(new Konva.Line({ points: [-halfW, -t, -halfW, t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))
  g.add(new Konva.Line({ points: [halfW, -t, halfW, t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))

  // Glass pane (single line at center)
  g.add(new Konva.Line({ points: [-halfW, 0, halfW, 0], stroke: WIN_STROKE, strokeWidth: 0.015 }))

  // Opening triangle (shows it swings open) — standard BIM casement symbol
  g.add(new Konva.Line({
    points: [-halfW, -t, 0, -t - halfW * 0.6, halfW, -t],
    stroke: WIN_STROKE,
    strokeWidth: 0.012,
  }))
}

/** Fixed window: frame + X cross (non-operable) */
function drawFixedWindow(g: Konva.Group, halfW: number, t: number) {
  // Frame
  g.add(new Konva.Line({ points: [-halfW, -t, halfW, -t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))
  g.add(new Konva.Line({ points: [-halfW, t, halfW, t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))
  g.add(new Konva.Line({ points: [-halfW, -t, -halfW, t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))
  g.add(new Konva.Line({ points: [halfW, -t, halfW, t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))

  // Cross (indicates fixed/non-operable)
  g.add(new Konva.Line({ points: [-halfW, -t, halfW, t], stroke: WIN_STROKE, strokeWidth: 0.012 }))
  g.add(new Konva.Line({ points: [-halfW, t, halfW, -t], stroke: WIN_STROKE, strokeWidth: 0.012 }))
}

/** Sliding window: two panels with arrows */
function drawSlidingWindow(g: Konva.Group, halfW: number, t: number) {
  // Frame outer
  g.add(new Konva.Line({ points: [-halfW, -t, halfW, -t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))
  g.add(new Konva.Line({ points: [-halfW, t, halfW, t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))
  g.add(new Konva.Line({ points: [-halfW, -t, -halfW, t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))
  g.add(new Konva.Line({ points: [halfW, -t, halfW, t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))

  // Center divider
  g.add(new Konva.Line({ points: [0, -t, 0, t], stroke: WIN_STROKE, strokeWidth: 0.015 }))

  // Two glass panes offset
  g.add(new Konva.Line({ points: [-halfW, -t * 0.3, 0, -t * 0.3], stroke: WIN_STROKE, strokeWidth: 0.012 }))
  g.add(new Konva.Line({ points: [0, t * 0.3, halfW, t * 0.3], stroke: WIN_STROKE, strokeWidth: 0.012 }))

  // Slide arrows
  g.add(new Konva.Arrow({
    points: [-halfW * 0.8, 0, -halfW * 0.2, 0],
    stroke: WIN_STROKE, strokeWidth: 0.01,
    pointerLength: 0.04, pointerWidth: 0.03, fill: WIN_STROKE,
  }))
  g.add(new Konva.Arrow({
    points: [halfW * 0.8, 0, halfW * 0.2, 0],
    stroke: WIN_STROKE, strokeWidth: 0.01,
    pointerLength: 0.04, pointerWidth: 0.03, fill: WIN_STROKE,
  }))
}

/** Awning window: frame + arc showing bottom-hinged swing */
function drawAwningWindow(g: Konva.Group, halfW: number, t: number) {
  // Frame
  g.add(new Konva.Line({ points: [-halfW, -t, halfW, -t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))
  g.add(new Konva.Line({ points: [-halfW, t, halfW, t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))
  g.add(new Konva.Line({ points: [-halfW, -t, -halfW, t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))
  g.add(new Konva.Line({ points: [halfW, -t, halfW, t], stroke: WIN_STROKE, strokeWidth: WIN_STROKE_WIDTH }))

  // Glass
  g.add(new Konva.Line({ points: [-halfW, 0, halfW, 0], stroke: WIN_STROKE, strokeWidth: 0.015 }))

  // Awning opening triangle (hinged at top, opens at bottom outward)
  g.add(new Konva.Line({
    points: [-halfW, t, 0, t + halfW * 0.4, halfW, t],
    stroke: WIN_STROKE,
    strokeWidth: 0.012,
  }))
}

// ─── BIM Stairs Symbol ─────────────────────────────────────────────

function drawStairs(layer: Konva.Layer, s: StairsData) {
  const dx = s.end.x - s.start.x
  const dy = s.end.y - s.start.y
  const len = Math.hypot(dx, dy)
  if (len === 0) return

  const angle = Math.atan2(dy, dx)
  const halfW = s.width / 2
  const numSteps = Math.max(3, Math.round(len / 0.28)) // ~280mm per step

  const group = new Konva.Group({
    x: s.start.x,
    y: -s.start.y,
    rotation: -angle * 180 / Math.PI,
  })

  // Outline
  group.add(new Konva.Line({
    points: [0, -halfW, len, -halfW, len, halfW, 0, halfW],
    closed: true,
    stroke: '#6b7280',
    strokeWidth: 0.02,
  }))

  // Step lines
  const stepDepth = len / numSteps
  for (let i = 1; i < numSteps; i++) {
    const x = i * stepDepth
    group.add(new Konva.Line({
      points: [x, -halfW, x, halfW],
      stroke: '#6b7280',
      strokeWidth: 0.015,
    }))
  }

  // Direction arrow (center line with arrow)
  const arrowStart = len * 0.1
  const arrowEnd = len * 0.9
  group.add(new Konva.Arrow({
    points: [arrowStart, 0, arrowEnd, 0],
    stroke: '#6b7280',
    strokeWidth: 0.02,
    pointerLength: 0.12,
    pointerWidth: 0.1,
    fill: '#6b7280',
  }))

  // "UP" or "DN" label
  group.add(new Konva.Text({
    x: len * 0.3,
    y: -halfW * 0.3,
    text: s.direction === 'up' ? 'UP' : 'DN',
    fontSize: 0.15,
    fill: '#6b7280',
    fontStyle: 'bold',
  }))

  // Break line (diagonal at midpoint — standard BIM convention)
  const mid = len / 2
  group.add(new Konva.Line({
    points: [mid - 0.1, -halfW, mid + 0.1, halfW],
    stroke: '#6b7280',
    strokeWidth: 0.025,
  }))

  layer.add(group)
}

// ─── Render all ────────────────────────────────────────────────────

export function renderAll() {
  const fp = state.floorplan

  wallLayer.destroyChildren()
  openingLayer.destroyChildren()
  labelLayer.destroyChildren()

  for (const w of fp.walls) drawWall(wallLayer, w)
  for (const d of fp.doors) drawDoor(openingLayer, d)
  for (const win of fp.windows) drawWindow(openingLayer, win)
  for (const s of fp.stairs) drawStairs(openingLayer, s)

  for (const lbl of fp.labels) {
    labelLayer.add(new Konva.Text({
      x: lbl.x,
      y: -lbl.y,
      text: lbl.text,
      fontSize: lbl.fontSize,
      fill: '#9ca3af',
      align: 'center',
    }))
  }

  wallLayer.batchDraw()
  openingLayer.batchDraw()
  labelLayer.batchDraw()
}
