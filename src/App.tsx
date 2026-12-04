import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  Show,
} from 'solid-js';
import {
  AlertTriangle,
  ChevronDown,
  PanelLeftOpen,
} from 'lucide-solid';
import type {
  CalibrationConfig,
  CalibrationObservation,
  CandidateRoute,
  LatLng,
  Place,
  PointOverride,
  PointType,
  RawStationInfo,
  RawStationStatus,
  RoutingOptions,
  Station,
} from './types';
import { fetchGbfsData } from './lib/gbfs';
import {
  buildStations,
  loadCalibration,
  loadObservations,
  loadOverrides,
  saveCalibration,
  saveObservations,
  saveOverrides,
} from './lib/estimator';
import {
  findMultiChainRoutes,
  findSingleRideRoutes,
  hydrateRouteGeometry,
} from './lib/routing';
import { readWindowUrlState, writeWindowUrlState } from './lib/urlState';
import { syncDocumentLocale, t } from './lib/i18n';
import { MapView } from './components/MapView';
import { StationCard } from './components/StationCard';
import { CalibrationDrawer } from './components/CalibrationDrawer';
import { ResizablePanel } from './components/ResizablePanel';
import { SidebarHeader } from './components/SidebarHeader';
import { RoutingControls } from './components/RoutingControls';
import { RouteList } from './components/RouteList';

export function App() {
  syncDocumentLocale();

  // Overall Light / Dark theme: defaults to system preference until user explicitly toggles
  const getSavedTheme = (): 'dark' | 'light' | null => {
    try {
      const saved = localStorage.getItem('angelroute_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore
    }
    return null;
  };

  const getSystemTheme = (): 'dark' | 'light' =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';

  const [theme, setTheme] = createSignal<'dark' | 'light'>(
    getSavedTheme() ?? getSystemTheme()
  );
  const [panelOpen, setPanelOpen] = createSignal(true);

  const handleToggleTheme = () => {
    const next = theme() === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('angelroute_theme', next);
    } catch {
      // ignore
    }
  };

  createEffect(() => {
    document.documentElement.classList.toggle('dark', theme() === 'dark');
  });

  onMount(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const onSystemChange = (e: MediaQueryListEvent) => {
      if (!getSavedTheme()) {
        setTheme(e.matches ? 'dark' : 'light');
      }
    };
    mq.addEventListener('change', onSystemChange);
    onCleanup(() => mq.removeEventListener('change', onSystemChange));
  });

  // Raw GBFS state
  const [rawInfo, setRawInfo] = createSignal<RawStationInfo[]>([]);
  const [rawStatus, setRawStatus] = createSignal<RawStationStatus[]>([]);
  const [velocities, setVelocities] = createSignal<Map<string, number>>(new Map());
  const [historyDepthMin, setHistoryDepthMin] = createSignal(0);
  const [loadingFeed, setLoadingFeed] = createSignal(true);
  const [feedError, setFeedError] = createSignal<string | null>(null);

  // Calibration & overrides
  const [calibration, setCalibration] = createSignal<CalibrationConfig>(loadCalibration());
  const [overrides, setOverrides] = createSignal<Record<string, PointOverride>>(loadOverrides());
  const [observations, setObservations] = createSignal<CalibrationObservation[]>(loadObservations());
  const [calibrationOpen, setCalibrationOpen] = createSignal(false);

  // Initial route & filters from URL query params (defaults to blank A/B)
  const initialUrl = readWindowUrlState();

  // Origin / Destination & map interaction
  const [origin, setOrigin] = createSignal<Place | null>(initialUrl.origin);
  const [destination, setDestination] = createSignal<Place | null>(initialUrl.destination);
  const [pickMode, setPickMode] = createSignal<'origin' | 'destination' | null>(null);
  const [selectedStationId, setSelectedStationId] = createSignal<string | null>(null);
  const [userLocation, setUserLocation] = createSignal<LatLng | null>(null);
  const [locating, setLocating] = createSignal(false);

  const handleLocateMe = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: LatLng = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setUserLocation(coords);
        setOrigin({ ...coords, label: 'Current Location' });
        setPickMode(null);
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Routing options (default: single-ride optimization)
  const [mode, setMode] = createSignal<'single' | 'chain'>(initialUrl.mode);
  const [maxWalkM, setMaxWalkM] = createSignal(initialUrl.maxWalkM);
  const [timeBudgetMin, setTimeBudgetMin] = createSignal(initialUrl.timeBudgetMin);
  const [maxLegs, setMaxLegs] = createSignal(initialUrl.maxLegs);
  const [currentMultiplier, setCurrentMultiplier] = createSignal<1 | 2 | 3>(
    initialUrl.currentMultiplier
  );
  const [protectStreak, setProtectStreak] = createSignal(initialUrl.protectStreak);
  const [preferEbikes, setPreferEbikes] = createSignal(initialUrl.preferEbikes);
  const [preferBikeLanes, setPreferBikeLanes] = createSignal(initialUrl.preferBikeLanes);

  // Keep URL query params synced for easy link sharing
  createEffect(() => {
    writeWindowUrlState({
      origin: origin(),
      destination: destination(),
      mode: mode(),
      maxWalkM: maxWalkM(),
      timeBudgetMin: timeBudgetMin(),
      maxLegs: maxLegs(),
      currentMultiplier: currentMultiplier(),
      protectStreak: protectStreak(),
      preferEbikes: preferEbikes(),
      preferBikeLanes: preferBikeLanes(),
    });
  });

  // Selected route + hydrated OSRM geometry
  const [selectedRouteId, setSelectedRouteId] = createSignal<string | null>(null);
  const [hydratedRoute, setHydratedRoute] = createSignal<CandidateRoute | null>(null);

  const loadFeed = async () => {
    setLoadingFeed(true);
    setFeedError(null);
    try {
      const payload = await fetchGbfsData();
      setRawInfo(payload.info);
      setRawStatus(payload.status);
      setVelocities(payload.velocities);
      setHistoryDepthMin(payload.historyDepthMin);
    } catch (err) {
      setFeedError(
        err instanceof Error
          ? err.message
          : 'Failed to load live Citi Bike GBFS feed.'
      );
    } finally {
      setLoadingFeed(false);
    }
  };

  onMount(() => {
    loadFeed();
    const interval = window.setInterval(loadFeed, 60 * 1000);
    onCleanup(() => clearInterval(interval));
  });

  // Derived stations with live Bike Angels point estimates
  const stations = createMemo<Station[]>(() => {
    if (rawInfo().length === 0 || rawStatus().length === 0) return [];
    return buildStations(rawInfo(), rawStatus(), velocities(), calibration(), overrides());
  });

  const selectedStation = createMemo<Station | null>(() => {
    const id = selectedStationId();
    if (!id) return null;
    return stations().find((s) => s.id === id) ?? null;
  });

  // Compute candidate routes reactively
  const routingOptions = createMemo<RoutingOptions>(() => ({
    mode: mode(),
    maxWalkM: maxWalkM(),
    timeBudgetMin: timeBudgetMin(),
    currentMultiplier: currentMultiplier(),
    protectStreak: protectStreak(),
    minBikeBuffer: 2,
    minDockBuffer: 2,
    preferEbikes: preferEbikes(),
    maxLegs: maxLegs(),
  }));

  const routes = createMemo<CandidateRoute[]>(() => {
    const a = origin();
    const b = destination();
    const list = stations();
    if (!a || !b || list.length === 0) return [];
    const opts = routingOptions();
    return opts.mode === 'chain'
      ? findMultiChainRoutes(a, b, list, opts)
      : findSingleRideRoutes(a, b, list, opts);
  });

  createEffect(() => {
    const list = routes();
    if (list.length === 0) {
      setSelectedRouteId(null);
      setHydratedRoute(null);
      return;
    }
    const currentId = selectedRouteId();
    const match = list.find((r) => r.id === currentId) ?? list[0];
    setSelectedRouteId(match.id);
  });

  const activeRoute = createMemo<CandidateRoute | null>(() => {
    const list = routes();
    const id = selectedRouteId();
    return list.find((r) => r.id === id) ?? list[0] ?? null;
  });

  createEffect(() => {
    const r = activeRoute();
    const useBikeLanes = preferBikeLanes();
    if (!r) {
      setHydratedRoute(null);
      return;
    }
    setHydratedRoute(r);
    const ctrl = new AbortController();
    hydrateRouteGeometry(r, useBikeLanes, ctrl.signal).then((hydrated) => {
      if (!ctrl.signal.aborted) {
        setHydratedRoute(hydrated);
      }
    });
    onCleanup(() => ctrl.abort());
  });

  const handleUpdateCalibration = (cfg: CalibrationConfig) => {
    setCalibration(cfg);
    saveCalibration(cfg);
  };

  const handleSaveOverride = (
    st: Station,
    type: PointType,
    points: number,
    logSighting: boolean
  ) => {
    const nextOverrides = {
      ...overrides(),
      [st.id]: { type, points, updatedAt: Date.now() },
    };
    setOverrides(nextOverrides);
    saveOverrides(nextOverrides);

    if (logSighting) {
      const now = new Date();
      const day = now.getDay();
      const obs: CalibrationObservation = {
        id: `${st.id}-${now.getTime()}`,
        stationId: st.id,
        stationName: st.name,
        timestamp: now.getTime(),
        actualType: type,
        actualPoints: points,
        estimatedType: st.estimate.type,
        estimatedPoints: st.estimate.points,
        fillRatio: st.fillRatio,
        neighborFillRatio: st.neighborFillRatio,
        velocityPer15m: st.velocityPer15m,
        capacity: st.capacity,
        hourOfDay: now.getHours(),
        isWeekday: day >= 1 && day <= 5,
      };
      const nextObs = [obs, ...observations()];
      setObservations(nextObs);
      saveObservations(nextObs);
    }
  };

  const handleClearOverride = (stationId: string) => {
    const copy = { ...overrides() };
    delete copy[stationId];
    setOverrides(copy);
    saveOverrides(copy);
  };

  const handlePickCoordinate = (coord: LatLng) => {
    const label = `${coord.lat.toFixed(4)}, ${coord.lng.toFixed(4)}`;
    if (pickMode() === 'origin') {
      setOrigin({ ...coord, label: `Pin (${label})` });
    } else if (pickMode() === 'destination') {
      setDestination({ ...coord, label: `Pin (${label})` });
    }
    setPickMode(null);
  };

  const swapEndpoints = () => {
    const a = origin();
    const b = destination();
    setOrigin(b);
    setDestination(a);
  };

  return (
    <div class="relative flex h-dvh w-screen flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 md:flex-row">
      <ResizablePanel
        open={panelOpen()}
        onClose={() => setPanelOpen(false)}
        header={
          <SidebarHeader
            theme={theme()}
            stationCount={stations().length}
            loadingFeed={loadingFeed()}
            feedError={feedError()}
            onToggleTheme={handleToggleTheme}
            onRefresh={loadFeed}
            onOpenCalibration={() => setCalibrationOpen(true)}
            onCollapse={() => setPanelOpen(false)}
          />
        }
      >
        <Show when={feedError()}>
          <div
            role="alert"
            class="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-200"
          >
            <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0 text-rose-500 dark:text-rose-400" />
            <div>
              <div class="font-semibold">{t('gbfsFetchFailed')}</div>
              <div class="mt-0.5 opacity-80">{feedError()}</div>
            </div>
          </div>
        </Show>

        <RoutingControls
          origin={origin()}
          destination={destination()}
          pickMode={pickMode()}
          mode={mode()}
          maxWalkM={maxWalkM()}
          timeBudgetMin={timeBudgetMin()}
          maxLegs={maxLegs()}
          currentMultiplier={currentMultiplier()}
          protectStreak={protectStreak()}
          preferEbikes={preferEbikes()}
          preferBikeLanes={preferBikeLanes()}
          locating={locating()}
          onLocateMe={handleLocateMe}
          onSelectOrigin={(p) => {
            setOrigin(p);
            setPickMode(null);
          }}
          onSelectDestination={(p) => {
            setDestination(p);
            setPickMode(null);
          }}
          onSwapEndpoints={swapEndpoints}
          onTogglePickMode={(target) =>
            setPickMode(pickMode() === target ? null : target)
          }
          onChangeMode={setMode}
          onChangeMaxWalkM={setMaxWalkM}
          onChangeTimeBudgetMin={setTimeBudgetMin}
          onChangeMaxLegs={setMaxLegs}
          onChangeMultiplier={setCurrentMultiplier}
          onChangeProtectStreak={setProtectStreak}
          onChangePreferEbikes={setPreferEbikes}
          onChangePreferBikeLanes={setPreferBikeLanes}
        />

        <RouteList
          routes={routes()}
          selectedRouteId={selectedRouteId()}
          hasEndpoints={Boolean(origin() && destination())}
          mode={mode()}
          maxWalkM={maxWalkM()}
          timeBudgetMin={timeBudgetMin()}
          onSelectRoute={setSelectedRouteId}
        />
      </ResizablePanel>

      {/* Main Interactive Map */}
      <main class="relative flex-1">
        <MapView
          theme={theme()}
          stations={stations()}
          origin={origin()}
          destination={destination()}
          userLocation={userLocation()}
          selectedRoute={hydratedRoute()}
          selectedStationId={selectedStationId()}
          pickMode={pickMode()}
          onSelectStation={(st) => setSelectedStationId(st.id)}
          onPickCoordinate={handlePickCoordinate}
        />

        {/* Floating Re-open Panel pill when full-screen map is active */}
        <Show when={!panelOpen()}>
          <button
            type="button"
            aria-label={t('showPanel')}
            onClick={() => setPanelOpen(true)}
            class="absolute left-4 top-4 z-20 inline-flex items-center gap-2 rounded-xl border border-slate-300/90 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-900 shadow-lg backdrop-blur transition-colors hover:bg-slate-100 dark:border-slate-700/80 dark:bg-slate-950/90 dark:text-slate-100 dark:hover:bg-slate-900"
          >
            <ChevronDown class="h-4 w-4 text-sky-500 md:hidden" />
            <PanelLeftOpen class="hidden h-4 w-4 text-sky-500 md:block" />
            <Show when={activeRoute()} fallback={<span>{t('routes')}</span>}>
              {(r) => (
                <span class="flex items-center gap-1.5">
                  <span
                    class={
                      r().totalPoints > 0
                        ? 'font-bold text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }
                  >
                    +{r().totalPoints} {t('pts')}
                  </span>
                  <span class="text-slate-400">•</span>
                  <span>{Math.round(r().totalDurationMin)} min</span>
                </span>
              )}
            </Show>
          </button>
        </Show>

        {/* Contextual banner only while picking A/B on map */}
        <Show when={pickMode()}>
          <div
            class={`pointer-events-none absolute left-4 z-20 rounded-xl border border-sky-400/60 bg-slate-950/90 px-3 py-2 text-xs font-semibold text-sky-300 shadow-lg backdrop-blur ${
              panelOpen() ? 'top-4' : 'top-16'
            }`}
          >
            {pickMode() === 'origin' ? t('clickMapToSetOrigin') : t('clickMapToSetDest')}
          </div>
        </Show>

        <StationCard
          station={selectedStation()}
          onClose={() => setSelectedStationId(null)}
          onSetOrigin={(st) => {
            setOrigin({ lat: st.lat, lng: st.lng, label: st.name });
            setSelectedStationId(null);
          }}
          onSetDestination={(st) => {
            setDestination({ lat: st.lat, lng: st.lng, label: st.name });
            setSelectedStationId(null);
          }}
          onSaveOverride={handleSaveOverride}
          onClearOverride={handleClearOverride}
        />
      </main>

      <CalibrationDrawer
        open={calibrationOpen()}
        config={calibration()}
        observations={observations()}
        overrideCount={Object.keys(overrides()).length}
        historyDepthMin={historyDepthMin()}
        onClose={() => setCalibrationOpen(false)}
        onUpdateConfig={handleUpdateCalibration}
        onClearOverrides={() => {
          setOverrides({});
          saveOverrides({});
        }}
        onClearObservations={() => {
          setObservations([]);
          saveObservations([]);
        }}
      />
    </div>
  );
}
