# AngelRoute NYC

**Live:** [citibikemax.nomnom.wiki](https://citibikemax.nomnom.wiki)

A static **SolidJS + MapLibre GL JS** PWA for navigating NYC from A to B while maximizing **Citi Bike Bike Angels** points—no backend or API keys required.

## Highlights

- **Live Citi Bike GBFS 2.3:** Auto-refreshes every 60s across ~2,400+ NYC stations (classic bikes, e-bikes, open docks).
- **Estimated Bike Angels Points:** Predicts pickup/drop-off points from station fill ratio, 350m neighborhood saturation, and rolling 15-min velocity, with per-station manual overrides and CSV sighting export for calibration.
- **Single-Ride & Multi-Chain Routing:** Defaults to single-ride Pareto optimization (**Max Points**, **Best Value**, **Quick Points**, **Fastest Direct**), with an optional time-budgeted multi-chain beam search that models `1x → 2x → 3x` streaks.
- **Vector Map & NYC Bike Lanes:** OpenFreeMap Dark/Light vector maps (defaults to system theme), toggleable **3D buildings**, live **NYC DOT bike lanes**, gesture rotation/tilt, and OSRM street routing.
- **Mobile-First PWA:** Installable offline-capable PWA with a draggable mobile sheet and resizable desktop sidebar.

## Development

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm test         # Vitest unit + SolidJS UI tests
pnpm build        # Type-check & build static PWA into dist/
```

## Stack & Data Sources

- **App:** SolidJS, TypeScript, Vite, Kobalte, Tailwind CSS v4, `vite-plugin-pwa`, Vitest
- **Map & Feeds:** MapLibre GL JS, OpenFreeMap, Citi Bike GBFS 2.3, NYC Open Data DOT Bike Routes, Photon, OSRM
- **Hosting:** Auto-deployed to GitHub Pages via `.github/workflows/deploy.yml`
