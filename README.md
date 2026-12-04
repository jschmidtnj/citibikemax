# AngelRoute NYC — Citi Bike Bike Angels Route Optimizer

A static **SolidJS + Vite + MapLibre GL JS** progressive web app (PWA) for navigating NYC from point A to point B while maximizing **Citi Bike Bike Angels** points.

## Features

- **Live Citi Bike GBFS 2.3 Feed:** Auto-refreshes every 60 seconds with real-time classic bike, e-bike, and open dock counts across ~2,400+ NYC stations.
- **Modular Bike Angels Points Estimator:** Since Lyft's public GBFS feed omits live Bike Angels point values, points are estimated from:
  - Station fill ratio (`bikes / active capacity`)
  - 350m neighborhood saturation (local rebalancing pressure via spatial hash grid)
  - Rolling 15-minute fill/drain velocity (built locally in `localStorage` as the tab runs)
  - Per-station manual overrides and ground-truth app sighting logging (exportable to CSV for future model calibration)
- **Single-Ride Optimization (Default):** Evaluates all valid `(pickup, drop-off)` dock pairs within your max walking radius, respects Bike Angels 0-point / streak-break rules, and surfaces **Max Points**, **Best Value**, **Quick Points**, and **Fastest Direct** routes.
- **Multi-Chain Routing (Optional):** Time-budgeted beam search across the A → B corridor that chains multiple `(pickup → drop-off)` bike legs separated by short transfer walks while modeling `1x → 2x → 3x` streak multipliers.
- **Interactive Vector Map (OpenFreeMap + NYC DOT Bike Lanes):**
  - Free vector basemaps (Dark & Light themes synced with the UI) with **3D buildings** toggle.
  - Live **NYC DOT Bike Lanes** overlay (Protected Class I, Painted Class II, Signed Class III).
  - Gesture rotation & tilt (**Cmd/Option + drag** or right-click drag on desktop; two-finger twist/tilt on mobile) with a contextual North-reset compass.
  - Street-level bike & walk route geometry via OSRM, and NYC place search via Photon.
- **Mobile-First & Installable PWA:** Draggable top sheet on mobile (slide down to 100% full screen or slide up to hide for a full-screen map), horizontally resizable desktop sidebar, and offline-capable service worker via `vite-plugin-pwa`.

## Tech Stack

- **Framework:** [SolidJS](https://www.solidjs.com/) + TypeScript + [Vite](https://vitejs.dev/)
- **UI Primitives & Styling:** [Kobalte](https://kobalte.dev/) (`@kobalte/core`) + [Tailwind CSS v4](https://tailwindcss.com/) + `lucide-solid`
- **Mapping & Routing:** [MapLibre GL JS](https://maplibre.org/), [OpenFreeMap](https://openfreemap.org/) vector tiles, NYC Open Data DOT Bike Routes GeoJSON, OSRM, Photon
- **PWA & Testing:** `vite-plugin-pwa` (Workbox), [Vitest](https://vitest.dev/), `@solidjs/testing-library`

## Getting Started

```bash
pnpm install
pnpm dev
```

Open **http://localhost:5173/** in your browser.

### Scripts

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Start Vite dev server |
| `pnpm test` | Run unit + UI component tests (Vitest) |
| `pnpm test:watch` | Run Vitest in watch mode |
| `pnpm build` | Type-check (`tsc --noEmit`) and build static PWA bundle into `dist/` |
| `pnpm preview` | Preview the production static build locally |

## Deploying (Static Hosting)

`pnpm build` outputs a pure static bundle in `dist/` (configured with `base: './'`), ready to deploy directly to GitHub Pages, Cloudflare Pages, Netlify, or Vercel with zero backend required.

## Data Sources

- **Citi Bike GBFS 2.3:** `https://gbfs.lyft.com/gbfs/2.3/bkn/en/{station_information,station_status}.json`
- **NYC DOT Bike Routes:** `https://data.cityofnewyork.us/resource/mzxg-pwib.geojson` (with `7vsa-caz7` fallback)
- **Basemap Vector Tiles:** OpenFreeMap (`https://tiles.openfreemap.org/styles/{dark,positron}`)
- **Geocoding & Street Routing:** Photon (`photon.komoot.io`) and OSRM (`router.project-osrm.org`)
