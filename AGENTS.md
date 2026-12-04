# AGENTS.md — AngelRoute NYC

Guidance for AI coding agents working in this repository.

## Project Overview

**AngelRoute NYC** is a 100% static **SolidJS + TypeScript + Vite + MapLibre GL JS** PWA that optimizes point A → point B Citi Bike trips in NYC for maximum **Bike Angels** points. There is no backend server; all GBFS polling, points estimation, spatial indexing, and route optimization run client-side.

## Toolchain & Commands

- **Package manager:** Always use **`pnpm`** (do not use `npm` or `yarn`).
- **Verify changes before finishing:**
  ```bash
  pnpm test && pnpm build
  ```
- **Dev server:** `pnpm dev`
- **Watch tests:** `pnpm test:watch`

## Architecture & Directory Map

```text
src/
├── App.tsx                       # Top-level state coordinator (GBFS polling, routing memos, layout)
├── index.tsx                     # SolidJS root mount
├── index.css                     # Tailwind CSS v4 + class-based dark mode (@custom-variant dark)
├── types.ts                      # Shared domain types (Station, PointEstimate, CandidateRoute, etc.)
├── lib/
│   ├── gbfs.ts                   # Live Citi Bike GBFS 2.3 client + localStorage rolling velocity buffer
│   ├── estimator.ts              # Modular Bike Angels points estimator, Bike Angels scoring rules, CSV export
│   ├── routing.ts                # Single-ride Pareto optimizer, multi-chain beam search, OSRM hydration
│   ├── geo.ts                    # Haversine/NYC street distance, walk/bike speeds, SpatialGrid
│   ├── geocoding.ts              # NYC presets + Photon geocoder
│   ├── bikeLanes.ts              # NYC DOT Bike Routes GeoJSON fetcher & in-memory cache
│   └── __tests__/                # Fast Node-environment unit tests (geo, estimator, routing)
└── components/
    ├── MapView.tsx               # MapLibre GL JS map, OpenFreeMap styles, 3D buildings, bike lanes, gestures
    ├── ResizablePanel.tsx        # Draggable mobile top sheet (0..100dvh) + resizable desktop sidebar
    ├── SidebarHeader.tsx         # Brand bike-angel logo, live feed status, theme/refresh/tune/collapse buttons
    ├── RoutingControls.tsx       # A/B inputs, mode tabs, walk/time sliders, streak & e-bike toggles
    ├── RouteList.tsx             # Recommended route cards + expandable leg-by-leg breakdowns
    ├── PlaceInput.tsx            # Autocomplete input + NYC presets + map-pick toggle
    ├── StationCard.tsx           # Floating station inspector + manual point override / sighting logger
    ├── CalibrationDrawer.tsx     # Kobalte dialog for tuning estimator weights & exporting CSV sightings
    ├── ui/                       # Reusable Kobalte (@kobalte/core) + Tailwind primitives
    │   ├── Dialog.tsx
    │   ├── SegmentedTabs.tsx
    │   ├── Slider.tsx
    │   └── Switch.tsx
    └── __tests__/                # SolidJS UI component tests (@vitest-environment jsdom)
```

## Key Conventions & Gotchas

1. **SolidJS & Kobalte Compatibility:**
   - The project uses `solid-js@^1.9.x` and `@kobalte/core@0.13.x`. Do **not** upgrade `@kobalte/core` to `2.x` unless upgrading `solid-js` to `2.x` at the same time.
   - Keep reactive reads inside JSX expressions or `createMemo`/`createEffect` — avoid destructuring props in Solid components.
2. **Dark Mode:**
   - Uses Tailwind v4 class-based dark mode (`@custom-variant dark (&:where(.dark, .dark *));` in `src/index.css`), synced with `document.documentElement.classList` and OpenFreeMap `dark` / `positron` map styles.
3. **MapLibre GL JS Specifics (`MapView.tsx`):**
   - Custom sources/layers (`custom-3d-buildings`, `bike-lanes-*`, `stations-*`, `route-*`) must be re-added inside `map.on('style.load', ...)` because `map.setStyle()` clears custom layers.
   - Insert bike lanes and 3D buildings *before* the basemap's first `symbol` layer (`firstSymbolLayerId`) so street labels always stay readable above them.
   - MapLibre v5 handles desktop panning via `PointerEvent` (`pointerdown`). Custom modifier gestures (macOS `Cmd+drag` / `Option+drag`) must intercept `pointerdown` in the capture phase and temporarily disable `map.dragPan`.
   - `ResizeObserver` on the map container keeps MapLibre sized cleanly when `ResizablePanel` is dragged or collapsed.
4. **Testing:**
   - Default Vitest environment in `vite.config.ts` is `node` for fast logic tests (`src/lib/__tests__/`).
   - UI component tests in `src/components/__tests__/` must include `// @vitest-environment jsdom` at line 1 and `afterEach(cleanup)` from `@solidjs/testing-library`.
5. **Static / No-API-Key Constraint:**
   - Keep the app 100% static (`base: './'`) with zero required API keys. Avoid paid/keyed tile or routing providers.
   - Only use documented public endpoints (GBFS, NYC Open Data, OpenFreeMap, Photon, OSRM).
