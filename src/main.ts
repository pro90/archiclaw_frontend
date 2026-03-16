import { initRenderer, stage, stageToWorld, renderAll, drawGrid } from './renderer'
import { state, undo, redo } from './state'
import { Tool } from './tools/BaseTool'
import { WallTool } from './tools/WallTool'
import { DoorTool } from './tools/DoorTool'
import { WindowTool } from './tools/WindowTool'
import { StairsTool } from './tools/StairsTool'
import { SelectTool } from './tools/SelectTool'
import { ToolName } from './types'

// --- Init renderer ---
const container = document.getElementById('canvas-container') as HTMLDivElement
initRenderer(container)

// --- Tools ---
const tools: Record<ToolName, Tool> = {
  select: new SelectTool(),
  wall: new WallTool(),
  door: new DoorTool(),
  window: new WindowTool(),
  stairs: new StairsTool(),
}

let activeTool: Tool = tools.wall

function setTool(name: ToolName) {
  activeTool.deactivate()
  state.activeTool = name
  activeTool = tools[name]

  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-tool') === name)
  })

  container.style.cursor = name === 'select' ? 'default' : 'crosshair'

  const statusEl = document.getElementById('status')
  if (statusEl) {
    const hints: Record<ToolName, string> = {
      select: 'Click to select, Delete to remove',
      wall: 'Click to draw walls (polyline), Escape to finish',
      door: 'Click on wall to place door [T=cycle type, F=flip side]',
      window: 'Click on wall to place window [T=cycle type]',
      stairs: 'Click start and end of stairs [T=toggle up/down]',
    }
    statusEl.textContent = hints[name]
  }
}

// --- Stage events ---
stage.on('mousedown', (e) => {
  if (e.evt.button !== 0) return
  if (e.target !== stage) return
  const pos = stage.getPointerPosition()!
  const worldPos = stageToWorld(pos.x, pos.y)
  activeTool.onMouseDown(worldPos, e.evt)
})

stage.on('mousemove', (e) => {
  const pos = stage.getPointerPosition()
  if (!pos) return
  const worldPos = stageToWorld(pos.x, pos.y)
  activeTool.onMouseMove(worldPos, e.evt)

  const coordsEl = document.getElementById('coords')
  if (coordsEl) {
    coordsEl.textContent = `${worldPos.x.toFixed(2)}, ${worldPos.y.toFixed(2)}`
  }
})

stage.on('mouseup', (e) => {
  if (e.evt.button !== 0) return
  const pos = stage.getPointerPosition()!
  const worldPos = stageToWorld(pos.x, pos.y)
  activeTool.onMouseUp(worldPos, e.evt)
})

stage.on('dragstart', () => {
  if (state.activeTool !== 'select') {
    stage.stopDrag()
  }
})

// --- Keyboard ---
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'z') {
    e.preventDefault()
    if (e.shiftKey) { redo() } else { undo() }
    renderAll()
    return
  }

  switch (e.key) {
    case 'v': case 'V': setTool('select'); break
    case 'w': case 'W': setTool('wall'); break
    case 'd': case 'D': setTool('door'); break
    case 'n': case 'N': setTool('window'); break
    case 's': case 'S':
      if (!e.ctrlKey) setTool('stairs')
      break
    default: activeTool.onKeyDown(e)
  }
})

// --- Toolbar buttons ---
document.querySelectorAll('.tool-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tool = btn.getAttribute('data-tool') as ToolName
    if (tool) setTool(tool)
  })
})

document.getElementById('btn-save')?.addEventListener('click', () => {
  const json = JSON.stringify(state.floorplan, null, 2)
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${state.floorplan.name || 'floorplan'}.json`
  a.click()
  URL.revokeObjectURL(url)
})

document.getElementById('btn-load')?.addEventListener('click', () => {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return
    const text = await file.text()
    try {
      state.floorplan = JSON.parse(text)
      renderAll()
      drawGrid()
    } catch {
      alert('Invalid floorplan file')
    }
  }
  input.click()
})

// --- Init ---
setTool('wall')
renderAll()
