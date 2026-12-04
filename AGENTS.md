# AGENTS.md — BikeMax

Guidance for AI coding agents working in this repository.

## Project Overview

**BikeMax** (`https://citibikemax.nomnom.wiki`) is a 100% static **SolidJS + TypeScript + Vite + MapLibre GL JS** PWA that optimizes point A → point B Citi Bike trips in NYC for maximum **Bike Angels** points. There is no backend server; all GBFS polling, points estimation, spatial indexing, and route optimization run client-side.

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
├── App.tsx                       # Top-level state coordinator (GBFS polling, routing memos, GPS, URL sync)
├── index.tsx                     # SolidJS root mount
├── index.css                     # Tailwind CSS v4 + class-based dark mode (@custom-variant dark)
├── types.ts                      # Shared domain types (Station, PointEstimate, CandidateRoute, etc.)
├── lib/
│   ├── gbfs.ts                   # Live Citi Bike GBFS 2.3 client + localStorage rolling velocity buffer
│   ├── estimator.ts              # Modular Bike Angels points estimator, scoring rules, CSV export
│   ├── routing.ts                # Single-ride Pareto optimizer, multi-chain beam search, Valhalla + OSRM hydration
│   ├── geo.ts                    # Haversine/NYC street distance, walk/bike speeds, SpatialGrid
│   ├── geocoding.ts              # NYC presets + Photon geocoder
│   ├── bikeLanes.ts              # NYC DOT Bike Routes GeoJSON fetcher & in-memory cache
│   ├── savedPlaces.ts            # localStorage-backed labeled places (add/remove/reorder)
│   ├── urlState.ts               # Shareable URL query-param parser & serializer
│   ├── i18n.ts                   # Typed SolidJS i18n engine (19 Google P0/P1 languages + RTL)
│   ├── locales/                  # en.ts, p0.ts, p1.ts translation dictionaries
│   └── __tests__/                # Fast Node-environment unit tests
└── components/
    ├── MapView.tsx               # MapLibre GL JS map, OpenFreeMap styles, 3D buildings, bike lanes, gestures
    ├── ResizablePanel.tsx        # Draggable mobile top sheet (0..100dvh) + resizable desktop sidebar
    ├── SidebarHeader.tsx         # Brand bike-angel logo, live feed status, share/lang/theme/refresh/tune/collapse
    ├── RoutingControls.tsx       # A/B inputs, GPS locate, mode tabs, sliders, streak/bike-lane/e-bike toggles
    ├── RouteList.tsx             # Recommended route cards + expandable leg-by-leg breakdowns
    ├── PlaceInput.tsx            # Autocomplete input + saved/reorderable places + presets + GPS/map-pick
    ├── StationCard.tsx           # Floating station inspector + manual point override / sighting logger
    ├── CalibrationDrawer.tsx     # Kobalte dialog for tuning estimator weights & exporting CSV sightings
    ├── ui/                       # Reusable Kobalte (@kobalte/core) + Tailwind primitives
    └── __tests__/                # SolidJS UI component tests (@vitest-environment jsdom)
```

## Key Conventions & Gotchas

1. **SolidJS & Kobalte Compatibility:**
   - The project uses `solid-js@^1.9.x` and `@kobalte/core@0.13.x`. Do **not** upgrade `@kobalte/core` to `2.x` unless upgrading `solid-js` to `2.x` at the same time.
   - Keep reactive reads inside JSX expressions or `createMemo`/`createEffect` — avoid destructuring props in Solid components.
2. **Dark Mode:**
   - Defaults to OS `prefers-color-scheme: dark` until the user explicitly toggles, synced with `document.documentElement.classList` and OpenFreeMap `dark` / `positron` styles.
3. **MapLibre GL JS Specifics (`MapView.tsx`):**
   - Custom sources/layers (`custom-3d-buildings`, `bike-lanes-*`, `stations-*`, `route-*`) must be re-added inside `map.on('style.load', ...)` because `map.setStyle()` clears custom layers.
   - Insert bike lanes and 3D buildings *before* the basemap's first `symbol` layer (`firstSymbolLayerId`) so street labels always stay readable above them.
   - Use layer-scoped `mouseenter`/`mouseleave` (never `queryRenderedFeatures` on `mousemove`), update selected station rings via `setPaintProperty` (never rebuild the 2,400+ station GeoJSON on click), and keep `maxzoom: 14` on GeoJSON sources.
   - MapLibre v5 handles desktop panning via `PointerEvent` (`pointerdown`). Custom modifier gestures (macOS `Cmd+drag` / `Option+drag`) must intercept `pointerdown` in the capture phase and temporarily disable `map.dragPan`.
   - `ResizeObserver` on the map container coalesces `map.resize()` via `requestAnimationFrame`.
4. **Testing & i18n:**
   - Default Vitest environment in `vite.config.ts` is `node` for fast logic tests (`src/lib/__tests__/`).
   - UI component tests in `src/components/__tests__/` must include `// @vitest-environment jsdom` at line 1 and `afterEach(cleanup)` from `@solidjs/testing-library`.
   - When adding a new translation key to `src/lib/locales/en.ts`, add it to all locales in `p0.ts` and `p1.ts` (enforced by `i18n.test.ts`).
5. **Static / No-API-Key Constraint:**
   - Keep the app 100% static (`base: './'`) with zero required API keys. Only use documented public endpoints (GBFS, NYC Open Data, OpenFreeMap, Photon, Valhalla, OSRM).
