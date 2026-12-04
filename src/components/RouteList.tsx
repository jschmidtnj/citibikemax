import { For, Show } from 'solid-js';
import { Bike, Footprints, Sparkles } from 'lucide-solid';
import type { CandidateRoute } from '../types';
import { t } from '../lib/i18n';

interface RouteListProps {
  routes: CandidateRoute[];
  selectedRouteId: string | null;
  hasEndpoints: boolean;
  mode: 'single' | 'chain';
  maxWalkM: number;
  timeBudgetMin: number;
  onSelectRoute: (id: string) => void;
}

export function RouteList(props: RouteListProps) {
  return (
    <div class="space-y-2.5" aria-live="polite">
      <div class="flex items-center justify-between">
        <h2 class="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {t('recommendedRoutes')}
        </h2>
        <span class="text-[11px] text-slate-500">
          {t('estPointsHint')}
        </span>
      </div>

      <Show
        when={props.routes.length > 0}
        fallback={
          <div class="rounded-xl border border-dashed border-slate-300 p-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <Show
              when={props.hasEndpoints}
              fallback={t('chooseEndpoints')}
            >
              {props.mode === 'chain'
                ? t('noChainRoutesFound', {
                    walk: props.maxWalkM,
                    budget: props.timeBudgetMin,
                  })
                : t('noRoutesFound', { walk: props.maxWalkM })}
            </Show>
          </div>
        }
      >
        <For each={props.routes}>
          {(route) => {
            const isSelected = () => props.selectedRouteId === route.id;
            return (
              <button
                type="button"
                aria-expanded={isSelected()}
                onClick={() => props.onSelectRoute(route.id)}
                class={`w-full cursor-pointer rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isSelected()
                    ? 'border-sky-500 bg-sky-50/60 shadow-lg shadow-sky-500/10 dark:border-sky-400/80 dark:bg-slate-900'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-slate-700 dark:hover:bg-slate-900/80'
                }`}
              >
                <div class="flex items-start justify-between gap-2">
                  <div>
                    <div class="flex items-center gap-1.5">
                      <span class="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {route.tag}
                      </span>
                      <Show when={route.breaksStreak}>
                        <span class="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                          {t('breaksStreak')}
                        </span>
                      </Show>
                    </div>
                    <div class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {route.subtitle}
                    </div>
                  </div>

                  <div class="shrink-0 text-right">
                    <div
                      class={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-extrabold ${
                        route.totalPoints > 0
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      <Show when={route.totalPoints > 0}>
                        <Sparkles class="h-3.5 w-3.5" />
                      </Show>
                      +{route.totalPoints} {t('pts')}
                    </div>
                    <div class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {t('minTotal', { min: Math.round(route.totalDurationMin) })}
                    </div>
                  </div>
                </div>

                {/* Mini summary bar */}
                <div class="mt-2 flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <span class="inline-flex items-center gap-1">
                    <Footprints class="h-3 w-3 text-slate-600 dark:text-slate-300" />
                    {t('minWalk', { min: Math.round(route.totalWalkMin) })}
                  </span>
                  <span class="inline-flex items-center gap-1">
                    <Bike class="h-3 w-3 text-sky-600 dark:text-sky-400" />
                    {t('minBike', { min: Math.round(route.totalBikeMin) })}
                  </span>
                  <Show when={route.bikeLegsCount > 1}>
                    <span class="text-sky-600 dark:text-sky-300">
                      {t('bikeLegsCount', { count: route.bikeLegsCount })}
                    </span>
                  </Show>
                </div>

                {/* Expanded leg-by-leg breakdown for selected route */}
                <Show when={isSelected()}>
                  <div class="mt-3 space-y-1.5 border-t border-slate-200 pt-2.5 dark:border-slate-800">
                    <For each={route.legs}>
                      {(leg) => (
                        <div class="flex items-start justify-between gap-2 rounded-lg bg-slate-100/90 px-2.5 py-1.5 text-[11px] dark:bg-slate-950/60">
                          <div class="flex min-w-0 items-start gap-2">
                            <Show
                              when={leg.mode === 'bike'}
                              fallback={
                                <Footprints class="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                              }
                            >
                              <Bike class="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                            </Show>
                            <div class="min-w-0">
                              <div class="truncate font-medium text-slate-800 dark:text-slate-200">
                                {leg.mode === 'bike'
                                  ? `${leg.fromLabel} → ${leg.toLabel}`
                                  : t('walkTo', { place: leg.toLabel })}
                              </div>
                              <div class="text-[10px] text-slate-500 dark:text-slate-400">
                                {Math.round(leg.durationMin)} min •{' '}
                                {leg.distanceM >= 1000
                                  ? `${(leg.distanceM / 1000).toFixed(2)} km`
                                  : `${Math.round(leg.distanceM)} m`}
                                <Show when={leg.fromStation && leg.toStation}>
                                  {' '}
                                  •{' '}
                                  {t('bikesDocks', {
                                    bikes: leg.fromStation!.bikesAvailable,
                                    docks: leg.toStation!.docksAvailable,
                                  })}
                                </Show>
                              </div>
                            </div>
                          </div>

                          <Show when={leg.mode === 'bike'}>
                            <span
                              class={`shrink-0 font-mono font-bold ${
                                leg.earnedPoints > 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-400 dark:text-slate-500'
                              }`}
                            >
                              +{leg.earnedPoints}
                              <Show when={leg.multiplier > 1}>
                                <span class="ml-0.5 text-[9px] text-amber-600 dark:text-amber-300">
                                  ({leg.multiplier}x)
                                </span>
                              </Show>
                            </span>
                          </Show>
                        </div>
                      )}
                    </For>
                  </div>
                </Show>
              </button>
            );
          }}
        </For>
      </Show>
    </div>
  );
}
