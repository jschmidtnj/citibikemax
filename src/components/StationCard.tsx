import { createSignal, Show } from 'solid-js';
import { Bike, Check, MapPin, RotateCcw, X, Zap } from 'lucide-solid';
import type { PointType, Station } from '../types';
import { t } from '../lib/i18n';

interface StationCardProps {
  station: Station | null;
  onClose: () => void;
  onSetOrigin: (station: Station) => void;
  onSetDestination: (station: Station) => void;
  onSaveOverride: (
    station: Station,
    type: PointType,
    points: number,
    logSighting: boolean
  ) => void;
  onClearOverride: (stationId: string) => void;
}

export function StationCard(props: StationCardProps) {
  const [editing, setEditing] = createSignal(false);
  const [editType, setEditType] = createSignal<PointType>('pickup');
  const [editPoints, setEditPoints] = createSignal(2);
  const [logSighting, setLogSighting] = createSignal(true);

  const openEditor = (st: Station) => {
    setEditType(st.estimate.type);
    setEditPoints(st.estimate.points > 0 ? st.estimate.points : 2);
    setLogSighting(true);
    setEditing(true);
  };

  return (
    <Show when={props.station}>
      {(st) => {
        const badgeClass = () => {
          const t = st().estimate.type;
          if (t === 'pickup') return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
          if (t === 'dropoff') return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
          return 'bg-slate-700/60 text-slate-300 border-slate-600/60';
        };

        const badgeLabel = () => {
          const e = st().estimate;
          if (e.type === 'pickup') return t('pickupPts', { pts: e.points });
          if (e.type === 'dropoff') return t('dropoffPts', { pts: e.points });
          return t('neutralPts');
        };

        return (
          <div
            role="region"
            aria-label={`Station details for ${st().name}`}
            class="pointer-events-auto absolute inset-x-3 bottom-3 z-30 rounded-2xl border border-slate-200 bg-white/95 p-4 text-slate-900 shadow-2xl backdrop-blur-md dark:border-slate-700/90 dark:bg-slate-900/95 dark:text-slate-100 md:inset-x-auto md:bottom-5 md:right-5 md:w-80"
          >
            {/* Title & Close */}
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <h3 class="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {st().name}
                </h3>
                <p class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {st().estimate.reason}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('closeStation')}
                onClick={() => {
                  setEditing(false);
                  props.onClose();
                }}
                class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              >
                <X class="h-4 w-4" />
              </button>
            </div>

            {/* Points badge + confidence */}
            <div class="mt-3 flex items-center justify-between gap-2">
              <span
                class={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass()}`}
              >
                {badgeLabel()}
                <Show when={st().estimate.isOverride}>
                  <span class="text-[10px] opacity-80">{t('manual')}</span>
                </Show>
              </span>
              <span class="text-[11px] text-slate-400">
                {st().estimate.isOverride
                  ? t('pinned')
                  : t('confidence', { pct: Math.round(st().estimate.confidence * 100) })}
              </span>
            </div>

            {/* Availability stats */}
            <div class="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-2.5 text-center dark:bg-slate-950/70">
              <div>
                <div class="flex items-center justify-center gap-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Bike class="h-3.5 w-3.5 text-sky-500 dark:text-sky-400" />
                  {st().classicBikesAvailable}
                </div>
                <div class="text-[10px] text-slate-500 dark:text-slate-400">{t('classic')}</div>
              </div>
              <div>
                <div class="flex items-center justify-center gap-1 text-sm font-bold text-slate-900 dark:text-slate-100">
                  <Zap class="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
                  {st().ebikesAvailable}
                </div>
                <div class="text-[10px] text-slate-500 dark:text-slate-400">{t('ebikes')}</div>
              </div>
              <div>
                <div class="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {st().docksAvailable}
                </div>
                <div class="text-[10px] text-slate-500 dark:text-slate-400">{t('openDocks')}</div>
              </div>
            </div>

            {/* Set as A / B */}
            <div class="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => props.onSetOrigin(st())}
                class="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <MapPin class="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />
                {t('setAsOrigin')}
              </button>
              <button
                type="button"
                onClick={() => props.onSetDestination(st())}
                class="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <MapPin class="h-3.5 w-3.5 text-rose-500 dark:text-rose-400" />
                {t('setAsDest')}
              </button>
            </div>

            {/* Override / Log Sighting */}
            <div class="mt-3 border-t border-slate-800 pt-3">
              <Show
                when={editing()}
                fallback={
                  <div class="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openEditor(st())}
                      class="text-xs font-medium text-sky-400 hover:text-sky-300"
                    >
                      {t('logOverridePts')}
                    </button>
                    <Show when={st().estimate.isOverride}>
                      <button
                        type="button"
                        onClick={() => props.onClearOverride(st().id)}
                        class="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200"
                      >
                        <RotateCcw class="h-3 w-3" />
                        {t('reset')}
                      </button>
                    </Show>
                  </div>
                }
              >
                <div class="space-y-2.5">
                  <div class="grid grid-cols-3 gap-1">
                    {(['pickup', 'neutral', 'dropoff'] as PointType[]).map((pt) => (
                      <button
                        type="button"
                        aria-pressed={editType() === pt}
                        onClick={() => setEditType(pt)}
                        class={`rounded-lg py-1 text-[11px] font-semibold capitalize transition-colors ${
                          editType() === pt
                            ? pt === 'pickup'
                              ? 'bg-emerald-500 text-slate-950'
                              : pt === 'dropoff'
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {t(pt)}
                      </button>
                    ))}
                  </div>

                  <Show when={editType() !== 'neutral'}>
                    <div class="flex items-center justify-between gap-1">
                      {[1, 2, 3, 4, 6].map((pts) => (
                        <button
                          type="button"
                          aria-pressed={editPoints() === pts}
                          onClick={() => setEditPoints(pts)}
                          class={`flex-1 rounded-lg py-1 text-xs font-bold ${
                            editPoints() === pts
                              ? 'bg-sky-500 text-slate-950'
                              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          }`}
                        >
                          +{pts}
                        </button>
                      ))}
                    </div>
                  </Show>

                  <label class="flex items-center gap-2 text-[11px] text-slate-300">
                    <input
                      type="checkbox"
                      checked={logSighting()}
                      onChange={(e) => setLogSighting(e.currentTarget.checked)}
                      class="rounded accent-sky-500"
                    />
                    {t('saveToCsvLog')}
                  </label>

                  <div class="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      class="rounded-lg px-2.5 py-1 text-xs text-slate-400 hover:text-slate-200"
                    >
                      {t('cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        props.onSaveOverride(
                          st(),
                          editType(),
                          editType() === 'neutral' ? 0 : editPoints(),
                          logSighting()
                        );
                        setEditing(false);
                      }}
                      class="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                    >
                      <Check class="h-3.5 w-3.5" />
                      {t('apply')}
                    </button>
                  </div>
                </div>
              </Show>
            </div>
          </div>
        );
      }}
    </Show>
  );
}
