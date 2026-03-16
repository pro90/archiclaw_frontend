# ArchiClaw Frontend

Konva.js-based 2D floorplan editor for drawing walls, doors, windows, and stairs with BIM symbols.

## Commands

- `pnpm install` — install dependencies
- `pnpm dev` — start Vite dev server (proxies /api to backend at localhost:8000)
- `pnpm build` — production build to dist/

## Architecture

- `src/main.ts` — entry point, tool wiring, keyboard shortcuts, save/load
- `src/renderer.ts` — Konva stage, layers, grid, BIM symbol rendering
- `src/state.ts` — app state with undo/redo
- `src/types.ts` — floorplan JSON schema (WallData, DoorData, WindowData, StairsData)
- `src/tools/` — BaseTool interface + WallTool, DoorTool, WindowTool, StairsTool, SelectTool
- `src/utils/geometry.ts` — snapping, wall math, projection utilities

## Backend

The backend is a separate project at `../archiclaw/`.
During development, Vite proxies `/api` requests to `http://127.0.0.1:8000`.
