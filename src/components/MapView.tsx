import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js';
import maplibregl from 'maplibre-gl';
import { Box, Compass } from 'lucide-solid';
import type { CandidateRoute, LatLng, Place, Station } from '../types';
import { fetchNycBikeLanes, type BikeLaneGeoJson } from '../lib/bikeLanes';
import { t } from '../lib/i18n';

interface MapViewProps {
  theme: 'dark' | 'light';
  stations: Station[];
  origin: Place | null;
  destination: Place | null;
  userLocation: LatLng | null;
  selectedRoute: CandidateRoute | null;
  selectedStationId: string | null;
  pickMode: 'origin' | 'destination' | null;
  onSelectStation: (station: Station) => void;
  onPickCoordinate: (coord: LatLng) => void;
}

const STYLE_URLS: Record<'dark' | 'light', string> = {
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/positron',
};

function stationsToGeoJson(stations: Station[]) {
  return {
    type: 'FeatureCollection' as const,
    features: stations.map((s) => ({
      type: 'Feature' as const,
      geometry: {
        type: 'Point' as const,
        coordinates: [s.lng, s.lat],
      },
      properties: {
        id: s.id,
        type: s.estimate.type,
        points: s.estimate.points,
      },
    })),
  };
}

type RouteFeature = {
  type: 'Feature';
  geometry:
    | { type: 'LineString'; coordinates: [number, number][] }
    | { type: 'Point'; coordinates: [number, number] };
  properties: Record<string, unknown>;
};

function routeToGeoJson(route: CandidateRoute | null) {
  if (!route) {
    return {
      walk: { type: 'FeatureCollection' as const, features: [] as RouteFeature[] },
      bike: { type: 'FeatureCollection' as const, features: [] as RouteFeature[] },
      stops: { type: 'FeatureCollection' as const, features: [] as RouteFeature[] },
    };
  }

  const walkFeatures: RouteFeature[] = [];
  const bikeFeatures: RouteFeature[] = [];
  const stopFeatures: RouteFeature[] = [];

  let bikeStep = 0;
  for (const leg of route.legs) {
    const coords: [number, number][] =
      leg.geometry && leg.geometry.length >= 2
        ? leg.geometry
        : [
            [leg.from.lng, leg.from.lat],
            [leg.to.lng, leg.to.lat],
          ];

    const feature: RouteFeature = {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: coords,
      },
      properties: {
        mode: leg.mode,
        earnedPoints: leg.earnedPoints,
      },
    };

    if (leg.mode === 'walk') {
      walkFeatures.push(feature);
    } else {
      bikeStep++;
      bikeFeatures.push(feature);
      if (leg.fromStation) {
        stopFeatures.push({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [leg.fromStation.lng, leg.fromStation.lat],
          },
          properties: {
            role: 'pickup',
            step: `${bikeStep}P`,
            name: leg.fromStation.name,
          },
        });
      }
      if (leg.toStation) {
        stopFeatures.push({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [leg.toStation.lng, leg.toStation.lat],
          },
          properties: {
            role: 'dropoff',
            step: `${bikeStep}D`,
            name: leg.toStation.name,
          },
        });
      }
    }
  }

  return {
    walk: { type: 'FeatureCollection' as const, features: walkFeatures },
    bike: { type: 'FeatureCollection' as const, features: bikeFeatures },
    stops: { type: 'FeatureCollection' as const, features: stopFeatures },
  };
}

function makePinElement(letter: 'A' | 'B', bgClass: string): HTMLDivElement {
  const el = document.createElement('div');
  el.className = `flex h-8 w-8 items-center justify-center rounded-full border-2 border-slate-950 text-xs font-extrabold text-slate-950 shadow-lg ${bgClass}`;
  el.textContent = letter;
  return el;
}

export function MapView(props: MapViewProps) {
  let containerRef: HTMLDivElement | undefined;
  let map: maplibregl.Map | null = null;
  let styleReady = false;
  let appliedTheme: 'dark' | 'light' = props.theme;
  let originMarker: maplibregl.Marker | null = null;
  let destMarker: maplibregl.Marker | null = null;
  let userMarker: maplibregl.Marker | null = null;
  let lastFittedRouteId: string | null = null;

  const [showBikeLanes, setShowBikeLanes] = createSignal(true);
  const [bikeLanesLoading, setBikeLanesLoading] = createSignal(false);
  const [enable3D, setEnable3D] = createSignal(false);
  const [bearing, setBearing] = createSignal(0);
  let bikeLanesData: BikeLaneGeoJson | null = null;
  const stationLookup = new Map<string, Station>();

  const syncStations = () => {
    stationLookup.clear();
    for (const s of props.stations) stationLookup.set(s.id, s);
    if (!map || !styleReady) return;
    const src = map.getSource('stations') as maplibregl.GeoJSONSource | undefined;
    if (src) {
      src.setData(stationsToGeoJson(props.stations));
    }
  };

  const syncSelectedHighlight = () => {
    if (!map || !styleReady) return;
    const selId = props.selectedStationId ?? '';
    const isDark = props.theme === 'dark';
    if (map.getLayer('stations-points')) {
      map.setPaintProperty('stations-points', 'circle-stroke-width', [
        'case',
        ['==', ['get', 'id'], selId],
        3,
        1.5,
      ]);
      map.setPaintProperty('stations-points', 'circle-stroke-color', [
        'case',
        ['==', ['get', 'id'], selId],
        isDark ? '#ffffff' : '#0f172a',
        isDark ? '#020617' : '#ffffff',
      ]);
    }
    if (map.getLayer('stations-neutral')) {
      map.setPaintProperty('stations-neutral', 'circle-stroke-width', [
        'case',
        ['==', ['get', 'id'], selId],
        2.5,
        1,
      ]);
      map.setPaintProperty('stations-neutral', 'circle-stroke-color', [
        'case',
        ['==', ['get', 'id'], selId],
        isDark ? '#ffffff' : '#0f172a',
        isDark ? '#0f172a' : '#ffffff',
      ]);
    }
  };

  const syncRoute = (allowFit = true) => {
    if (!map || !styleReady) return;
    const { walk, bike, stops } = routeToGeoJson(props.selectedRoute);
    (map.getSource('route-walk') as maplibregl.GeoJSONSource | undefined)?.setData(walk);
    (map.getSource('route-bike') as maplibregl.GeoJSONSource | undefined)?.setData(bike);
    (map.getSource('route-stops') as maplibregl.GeoJSONSource | undefined)?.setData(stops);

    if (allowFit && props.selectedRoute && props.selectedRoute.id !== lastFittedRouteId) {
      lastFittedRouteId = props.selectedRoute.id;
      const bounds = new maplibregl.LngLatBounds();
      for (const leg of props.selectedRoute.legs) {
        bounds.extend([leg.from.lng, leg.from.lat]);
        bounds.extend([leg.to.lng, leg.to.lat]);
      }
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, {
          padding: { top: 80, bottom: 80, left: 80, right: 80 },
          maxZoom: 15.2,
          duration: 650,
        });
      }
    } else if (!props.selectedRoute) {
      lastFittedRouteId = null;
    }
  };

  const addCustomLayers = () => {
    if (!map) return;
    const isDark = props.theme === 'dark';
    const style = map.getStyle();
    const styleLayers = style?.layers ?? [];

    // Find the first symbol (label) layer so bike lanes and 3D buildings render beneath street names,
    // and brighten street/place labels in Dark mode for crisp readability.
    let firstSymbolLayerId: string | undefined;
    for (const layer of styleLayers) {
      if (layer.type === 'symbol') {
        if (!firstSymbolLayerId) firstSymbolLayerId = layer.id;
        if (isDark) {
          const idLower = layer.id.toLowerCase();
          const isRoadOrPlace =
            idLower.includes('road') ||
            idLower.includes('street') ||
            idLower.includes('highway') ||
            idLower.includes('label') ||
            idLower.includes('place') ||
            idLower.includes('water');
          try {
            map.setPaintProperty(
              layer.id,
              'text-color',
              isRoadOrPlace ? '#e2e8f0' : '#cbd5e1'
            );
            map.setPaintProperty(layer.id, 'text-halo-color', '#020617');
            map.setPaintProperty(layer.id, 'text-halo-width', 1.6);
            map.setPaintProperty(layer.id, 'text-halo-blur', 0.5);
            map.setPaintProperty(layer.id, 'text-opacity', 0.95);
          } catch {
            // Some symbol layers are icon-only
          }
        }
      }
    }

    // Detect the OpenFreeMap vector source (e.g. "openmaptiles" or "openfreemap") for 3D buildings
    const vectorSourceId = Object.entries(style?.sources ?? {}).find(
      ([, src]) => src.type === 'vector'
    )?.[0];

    if (vectorSourceId && !map.getLayer('custom-3d-buildings')) {
      map.addLayer(
        {
          id: 'custom-3d-buildings',
          source: vectorSourceId,
          'source-layer': 'building',
          type: 'fill-extrusion',
          minzoom: 14.2,
          filter: ['!=', ['get', 'hide_3d'], true],
          layout: {
            visibility: enable3D() ? 'visible' : 'none',
          },
          paint: {
            'fill-extrusion-color': isDark
              ? [
                  'interpolate',
                  ['linear'],
                  ['coalesce', ['get', 'render_height'], 10],
                  0,
                  '#1e293b',
                  60,
                  '#334155',
                  180,
                  '#475569',
                ]
              : [
                  'interpolate',
                  ['linear'],
                  ['coalesce', ['get', 'render_height'], 10],
                  0,
                  '#e2e8f0',
                  60,
                  '#cbd5e1',
                  180,
                  '#94a3b8',
                ],
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 10],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
            'fill-extrusion-opacity': isDark ? 0.8 : 0.78,
          },
        },
        firstSymbolLayerId
      );
    }

    if (!map.getSource('bike-lanes')) {
      map.addSource('bike-lanes', {
        type: 'geojson',
        maxzoom: 14,
        tolerance: 1.5,
        data: (bikeLanesData ?? {
          type: 'FeatureCollection',
          features: [],
        }) as Parameters<maplibregl.GeoJSONSource['setData']>[0],
      });
    }

    const bikeLaneVis = showBikeLanes() ? 'visible' : 'none';

    // Signed / Shared bike routes (Class III) — placed beneath street labels
    if (!map.getLayer('bike-lanes-class3')) {
      map.addLayer(
        {
          id: 'bike-lanes-class3',
          type: 'line',
          source: 'bike-lanes',
          filter: ['in', ['get', 'facilitycl'], ['literal', ['III', '3']]],
          layout: {
            visibility: bikeLaneVis,
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': isDark ? '#2dd4bf' : '#0f766e',
            'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.8, 14, 1.6, 16, 2.2],
            'line-dasharray': [2, 2],
            'line-opacity': isDark ? 0.32 : 0.4,
          },
        },
        firstSymbolLayerId
      );
    }

    // Standard painted bike lanes (Class II)
    if (!map.getLayer('bike-lanes-class2')) {
      map.addLayer(
        {
          id: 'bike-lanes-class2',
          type: 'line',
          source: 'bike-lanes',
          filter: ['in', ['get', 'facilitycl'], ['literal', ['II', '2']]],
          layout: {
            visibility: bikeLaneVis,
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': isDark ? '#14b8a6' : '#0d9488',
            'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.0, 14, 2.2, 16, 3.0],
            'line-opacity': isDark ? 0.55 : 0.65,
          },
        },
        firstSymbolLayerId
      );
    }

    // Protected bike lanes & greenways (Class I)
    if (!map.getLayer('bike-lanes-class1')) {
      map.addLayer(
        {
          id: 'bike-lanes-class1',
          type: 'line',
          source: 'bike-lanes',
          filter: ['in', ['get', 'facilitycl'], ['literal', ['I', '1']]],
          layout: {
            visibility: bikeLaneVis,
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': isDark ? '#4ade80' : '#16a34a',
            'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.4, 14, 2.8, 16, 3.8],
            'line-opacity': isDark ? 0.72 : 0.8,
          },
        },
        firstSymbolLayerId
      );
    }

    if (!map.getSource('stations')) {
      map.addSource('stations', {
        type: 'geojson',
        maxzoom: 14,
        data: stationsToGeoJson(props.stations),
      });
    }
    if (!map.getSource('route-walk')) {
      map.addSource('route-walk', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getSource('route-bike')) {
      map.addSource('route-bike', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getSource('route-stops')) {
      map.addSource('route-stops', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }

    // Neutral stations (subtle dots)
    if (!map.getLayer('stations-neutral')) {
      map.addLayer({
        id: 'stations-neutral',
        type: 'circle',
        source: 'stations',
        filter: ['==', ['get', 'type'], 'neutral'],
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 2, 14, 4.5, 16, 6],
          'circle-color': isDark ? '#64748b' : '#475569',
          'circle-opacity': isDark ? 0.5 : 0.45,
          'circle-stroke-width': 1,
          'circle-stroke-color': isDark ? '#0f172a' : '#ffffff',
        },
      });
    }

    // Point stations (pickup = emerald, dropoff = amber)
    if (!map.getLayer('stations-points')) {
      map.addLayer({
        id: 'stations-points',
        type: 'circle',
        source: 'stations',
        filter: ['!=', ['get', 'type'], 'neutral'],
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            10,
            ['+', 2.5, ['*', ['get', 'points'], 0.4]],
            13,
            ['+', 5, ['*', ['get', 'points'], 0.8]],
            16,
            ['+', 8, ['*', ['get', 'points'], 1.1]],
          ],
          'circle-color': [
            'match',
            ['get', 'type'],
            'pickup',
            '#10b981',
            'dropoff',
            '#f59e0b',
            '#64748b',
          ],
          'circle-opacity': 0.92,
          'circle-stroke-width': 1.5,
          'circle-stroke-color': isDark ? '#020617' : '#ffffff',
        },
      });
    }

    // Walk route (dashed line)
    if (!map.getLayer('route-walk-line')) {
      map.addLayer({
        id: 'route-walk-line',
        type: 'line',
        source: 'route-walk',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': isDark ? '#e2e8f0' : '#0f172a',
          'line-width': 3.5,
          'line-dasharray': [1.5, 2],
          'line-opacity': 0.9,
        },
      });
    }

    // Bike route glow / casing
    if (!map.getLayer('route-bike-glow')) {
      map.addLayer({
        id: 'route-bike-glow',
        type: 'line',
        source: 'route-bike',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': isDark ? '#38bdf8' : '#ffffff',
          'line-width': isDark ? 10 : 8.5,
          'line-opacity': isDark ? 0.3 : 0.9,
        },
      });
    }

    // Bike route main line
    if (!map.getLayer('route-bike-line')) {
      map.addLayer({
        id: 'route-bike-line',
        type: 'line',
        source: 'route-bike',
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': isDark ? '#38bdf8' : '#0284c7',
          'line-width': 4.5,
          'line-opacity': 0.98,
        },
      });
    }

    // Route station stops (highlighted rings)
    if (!map.getLayer('route-stops-circle')) {
      map.addLayer({
        id: 'route-stops-circle',
        type: 'circle',
        source: 'route-stops',
        paint: {
          'circle-radius': 10,
          'circle-color': [
            'match',
            ['get', 'role'],
            'pickup',
            '#10b981',
            'dropoff',
            '#f59e0b',
            '#38bdf8',
          ],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff',
        },
      });
    }

    styleReady = true;
    syncStations();
    syncSelectedHighlight();
    syncRoute(false);
  };

  onMount(() => {
    if (!containerRef) return;
    appliedTheme = props.theme;
    map = new maplibregl.Map({
      container: containerRef,
      style: STYLE_URLS[props.theme],
      center: [-73.988, 40.733],
      zoom: 12.8,
      maxPitch: 0, // Locked flat in 2D mode; unlocked to 70° in 3D mode
      dragRotate: true,
      pitchWithRotate: true,
      touchZoomRotate: true,
      touchPitch: false,
      attributionControl: false,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

    map.on('rotate', () => {
      if (map) setBearing(map.getBearing());
    });

    // Support macOS Command+drag and Option+drag via PointerEvents in capture phase
    // (MapLibre v5 listens to pointerdown, so intercepting pointerdown prevents dragPan from fighting rotation)
    const onModifierPointerDown = (e: PointerEvent) => {
      if (!map || e.pointerType !== 'mouse') return;
      if (!(e.metaKey || e.altKey) || e.button !== 0) return;

      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      const target = containerRef!;
      try {
        target.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      map.dragPan.disable();
      const startX = e.clientX;
      const startY = e.clientY;
      const startBearing = map.getBearing();
      const startPitch = map.getPitch();
      map.getCanvas().style.cursor = 'grabbing';

      const onPointerMove = (moveEvent: PointerEvent) => {
        if (!map) return;
        moveEvent.preventDefault();
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        map.setBearing(startBearing + dx * 0.45);
        setBearing(map.getBearing());
        if (enable3D()) {
          const nextPitch = Math.max(0, Math.min(70, startPitch - dy * 0.35));
          map.setPitch(nextPitch);
        }
      };

      const onPointerEnd = (endEvent: PointerEvent) => {
        try {
          target.releasePointerCapture(endEvent.pointerId);
        } catch {
          // ignore
        }
        map?.dragPan.enable();
        if (map) map.getCanvas().style.cursor = props.pickMode ? 'crosshair' : '';
        window.removeEventListener('pointermove', onPointerMove, true);
        window.removeEventListener('pointerup', onPointerEnd, true);
        window.removeEventListener('pointercancel', onPointerEnd, true);
      };

      window.addEventListener('pointermove', onPointerMove, true);
      window.addEventListener('pointerup', onPointerEnd, true);
      window.addEventListener('pointercancel', onPointerEnd, true);
    };

    containerRef.addEventListener('pointerdown', onModifierPointerDown, true);
    onCleanup(() => containerRef?.removeEventListener('pointerdown', onModifierPointerDown, true));

    map.on('style.load', () => {
      addCustomLayers();
    });

    // Load NYC DOT bike lanes GeoJSON once
    setBikeLanesLoading(true);
    fetchNycBikeLanes().then((data) => {
      setBikeLanesLoading(false);
      if (!data) return;
      bikeLanesData = data;
      if (map && styleReady) {
        const src = map.getSource('bike-lanes') as maplibregl.GeoJSONSource | undefined;
        if (src) src.setData(data as Parameters<maplibregl.GeoJSONSource['setData']>[0]);
      }
    });

    // Lightweight layer-scoped hover cursors (avoids per-frame queryRenderedFeatures on mousemove)
    const onStationEnter = () => {
      if (map && !props.pickMode) map.getCanvas().style.cursor = 'pointer';
    };
    const onStationLeave = () => {
      if (map) map.getCanvas().style.cursor = props.pickMode ? 'crosshair' : '';
    };
    map.on('mouseenter', 'stations-points', onStationEnter);
    map.on('mouseleave', 'stations-points', onStationLeave);
    map.on('mouseenter', 'stations-neutral', onStationEnter);
    map.on('mouseleave', 'stations-neutral', onStationLeave);

    // Click handler
    map.on('click', (e) => {
      if (!map) return;
      if (props.pickMode) {
        props.onPickCoordinate({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        return;
      }
      if (!styleReady) return;
      const features = map.queryRenderedFeatures(e.point, {
        layers: ['stations-points', 'stations-neutral'].filter((id) => Boolean(map?.getLayer(id))),
      });
      if (features.length > 0) {
        const id = features[0].properties?.id as string | undefined;
        if (id) {
          const found = stationLookup.get(id);
          if (found) props.onSelectStation(found);
        }
      }
    });

    // Coalesce ResizeObserver calls into 1 map.resize() per animation frame
    let resizeRaf: number | null = null;
    const resizeObserver = new ResizeObserver(() => {
      if (resizeRaf !== null) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        map?.resize();
      });
    });
    resizeObserver.observe(containerRef);
    onCleanup(() => {
      if (resizeRaf !== null) cancelAnimationFrame(resizeRaf);
      resizeObserver.disconnect();
    });
  });

  // React to overall Light/Dark theme switch
  createEffect(() => {
    const next = props.theme;
    if (!map || next === appliedTheme) return;
    appliedTheme = next;
    styleReady = false;
    map.setStyle(STYLE_URLS[next]);
  });

  const toggleBikeLanes = () => {
    const next = !showBikeLanes();
    setShowBikeLanes(next);
    if (!map || !styleReady) return;
    const vis = next ? 'visible' : 'none';
    for (const id of ['bike-lanes-class1', 'bike-lanes-class2', 'bike-lanes-class3']) {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', vis);
      }
    }
  };

  const toggle3D = () => {
    const next = !enable3D();
    setEnable3D(next);
    if (!map || !styleReady) return;
    if (map.getLayer('custom-3d-buildings')) {
      map.setLayoutProperty('custom-3d-buildings', 'visibility', next ? 'visible' : 'none');
    }
    if (next) {
      map.setMaxPitch(70);
      map.touchPitch.enable();
      map.easeTo({
        pitch: 52,
        bearing: map.getBearing() === 0 ? -16 : map.getBearing(),
        zoom: Math.max(map.getZoom(), 14.3),
        duration: 650,
      });
    } else {
      map.touchPitch.disable();
      map.easeTo({
        pitch: 0,
        duration: 500,
      });
      window.setTimeout(() => {
        if (!enable3D() && map) map.setMaxPitch(0);
      }, 520);
    }
  };

  const resetNorth = () => {
    if (!map) return;
    map.easeTo({
      bearing: 0,
      duration: 420,
    });
  };

  createEffect(() => {
    void props.stations;
    syncStations();
  });

  createEffect(() => {
    void props.selectedStationId;
    void props.theme;
    syncSelectedHighlight();
  });

  createEffect(() => {
    void props.selectedRoute;
    syncRoute(true);
  });

  createEffect(() => {
    if (!map) return;
    map.getCanvas().style.cursor = props.pickMode ? 'crosshair' : '';
  });

  // Sync Origin Marker (A)
  createEffect(() => {
    const orig = props.origin;
    if (!map) return;
    if (orig) {
      if (!originMarker) {
        originMarker = new maplibregl.Marker({
          element: makePinElement('A', 'bg-emerald-400'),
        })
          .setLngLat([orig.lng, orig.lat])
          .addTo(map);
      } else {
        originMarker.setLngLat([orig.lng, orig.lat]);
      }
    } else if (originMarker) {
      originMarker.remove();
      originMarker = null;
    }
  });

  // Sync Destination Marker (B)
  createEffect(() => {
    const dest = props.destination;
    if (!map) return;
    if (dest) {
      if (!destMarker) {
        destMarker = new maplibregl.Marker({
          element: makePinElement('B', 'bg-rose-400'),
        })
          .setLngLat([dest.lng, dest.lat])
          .addTo(map);
      } else {
        destMarker.setLngLat([dest.lng, dest.lat]);
      }
    } else if (destMarker) {
      destMarker.remove();
      destMarker = null;
    }
  });

  // Sync User GPS Location Marker (blue dot)
  createEffect(() => {
    const loc = props.userLocation;
    if (!map) return;
    if (loc) {
      if (!userMarker) {
        const el = document.createElement('div');
        el.className = 'relative flex h-4 w-4 items-center justify-center';
        el.innerHTML =
          '<span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-60"></span>' +
          '<span class="relative inline-flex h-3.5 w-3.5 rounded-full border-2 border-white bg-sky-500 shadow"></span>';
        userMarker = new maplibregl.Marker({ element: el })
          .setLngLat([loc.lng, loc.lat])
          .addTo(map);
      } else {
        userMarker.setLngLat([loc.lng, loc.lat]);
      }
    } else if (userMarker) {
      userMarker.remove();
      userMarker = null;
    }
  });

  onCleanup(() => {
    originMarker?.remove();
    destMarker?.remove();
    userMarker?.remove();
    map?.remove();
  });

  return (
    <div
      role="region"
      aria-label={t('mapRegionLabel')}
      class="relative h-full w-full"
    >
      <div ref={containerRef} class="h-full w-full" />

      {/* Map overlay toggles: Compass (when rotated), Bike Lanes & 3D Buildings */}
      <div class="absolute right-4 top-4 z-20 flex items-center gap-2">
        <Show when={Math.abs(bearing()) > 1}>
          <button
            type="button"
            onClick={resetNorth}
            title={t('resetNorth')}
            aria-label={t('resetNorth')}
            class="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-300/90 bg-white/92 text-slate-700 shadow-lg backdrop-blur transition-colors hover:text-slate-950 dark:border-slate-700/80 dark:bg-slate-950/88 dark:text-slate-200 dark:hover:text-white"
          >
            <Compass
              class="h-4 w-4 text-sky-500 dark:text-sky-400"
              style={{ transform: `rotate(${-bearing()}deg)` }}
            />
          </button>
        </Show>

        <button
          type="button"
          aria-pressed={showBikeLanes()}
          onClick={toggleBikeLanes}
          title="Toggle NYC DOT bike lanes (Protected, Standard, Signed)"
          class={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur transition-colors ${
            showBikeLanes()
              ? 'border-emerald-500/50 bg-emerald-50/90 text-emerald-800 dark:bg-emerald-950/85 dark:text-emerald-300'
              : 'border-slate-300/90 bg-white/90 text-slate-600 hover:text-slate-900 dark:border-slate-700/80 dark:bg-slate-950/85 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <span
            class={`h-2 w-2 rounded-full ${
              bikeLanesLoading()
                ? 'animate-pulse bg-amber-400'
                : showBikeLanes()
                  ? 'bg-emerald-500 dark:bg-emerald-400'
                  : 'bg-slate-400 dark:bg-slate-600'
            }`}
          />
          {t('mapBikeLanes')}
        </button>

        <button
          type="button"
          aria-pressed={enable3D()}
          onClick={toggle3D}
          title={t('map3D')}
          class={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur transition-colors ${
            enable3D()
              ? 'border-sky-500/60 bg-sky-500 text-slate-950'
              : 'border-slate-300/90 bg-white/90 text-slate-700 hover:text-slate-950 dark:border-slate-700/80 dark:bg-slate-950/85 dark:text-slate-300 dark:hover:text-white'
          }`}
        >
          <Box class="h-3.5 w-3.5" />
          {t('map3D')}
        </button>
      </div>
    </div>
  );
}
