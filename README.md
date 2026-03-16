# ArchiClaw Frontend

Konva.js-based 2D floorplan editor with BIM symbols for walls, doors, windows, and stairs.

## Setup

```bash
pnpm install
```

## Development

```bash
# Start the backend first (in ../archiclaw/)
uv run python -m archiclaude

# Then start the frontend dev server
pnpm dev
```

Open http://localhost:5173

## Build

```bash
pnpm build
```

## Keyboard Shortcuts

- **W** — Wall tool (polyline drawing)
- **D** — Door tool (T=cycle type, F=flip side)
- **N** — Window tool (T=cycle type)
- **S** — Stairs tool (T=toggle up/down)
- **V** — Select tool (Delete to remove)
- **Ctrl+Z** / **Ctrl+Shift+Z** — Undo / Redo
