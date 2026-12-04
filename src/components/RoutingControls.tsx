import { Show } from 'solid-js';
import {
  ArrowUpDown,
  Bike,
  Flame,
  GitBranch,
  ShieldCheck,
  Zap,
} from 'lucide-solid';
import type { Place } from '../types';
import { t } from '../lib/i18n';
import { PlaceInput } from './PlaceInput';
import { SegmentedTabs } from './ui/SegmentedTabs';
import { UiSlider } from './ui/Slider';
import { UiSwitch } from './ui/Switch';

interface RoutingControlsProps {
  origin: Place | null;
  destination: Place | null;
  pickMode: 'origin' | 'destination' | null;
  mode: 'single' | 'chain';
  maxWalkM: number;
  timeBudgetMin: number;
  maxLegs: number;
  currentMultiplier: 1 | 2 | 3;
  protectStreak: boolean;
  preferEbikes: boolean;
  preferBikeLanes: boolean;
  locating?: boolean;
  onLocateMe?: () => void;
  onSelectOrigin: (place: Place | null) => void;
  onSelectDestination: (place: Place | null) => void;
  onSwapEndpoints: () => void;
  onTogglePickMode: (target: 'origin' | 'destination') => void;
  onChangeMode: (mode: 'single' | 'chain') => void;
  onChangeMaxWalkM: (m: number) => void;
  onChangeTimeBudgetMin: (min: number) => void;
  onChangeMaxLegs: (legs: number) => void;
  onChangeMultiplier: (m: 1 | 2 | 3) => void;
  onChangeProtectStreak: (v: boolean) => void;
  onChangePreferEbikes: (v: boolean) => void;
  onChangePreferBikeLanes: (v: boolean) => void;
}

export function RoutingControls(props: RoutingControlsProps) {
  return (
    <div class="space-y-3 md:space-y-4">
      {/* A -> B Inputs + Swap button */}
      <div class="flex items-center gap-1.5">
        <div class="min-w-0 flex-1 space-y-2">
          <PlaceInput
            badge="A"
            badgeColor="bg-emerald-400"
            placeholder={t('originPlaceholder')}
            value={props.origin}
            pickingOnMap={props.pickMode === 'origin'}
            locating={props.locating}
            onLocateMe={props.onLocateMe}
            onSelect={props.onSelectOrigin}
            onToggleMapPick={() => props.onTogglePickMode('origin')}
          />

          <PlaceInput
            badge="B"
            badgeColor="bg-rose-400"
            placeholder={t('destPlaceholder')}
            value={props.destination}
            pickingOnMap={props.pickMode === 'destination'}
            onSelect={props.onSelectDestination}
            onToggleMapPick={() => props.onTogglePickMode('destination')}
          />
        </div>

        <button
          type="button"
          onClick={props.onSwapEndpoints}
          title={t('swapEndpoints')}
          aria-label={t('swapEndpoints')}
          class="shrink-0 rounded-xl border border-slate-300 bg-white p-2 text-slate-600 shadow-sm hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <ArrowUpDown class="h-4 w-4" />
        </button>
      </div>

      {/* Routing Mode Toggle (Kobalte Tabs) */}
      <SegmentedTabs
        value={props.mode}
        onChange={props.onChangeMode}
        items={[
          {
            value: 'single',
            label: t('singleRide'),
            icon: <Bike class="h-3.5 w-3.5" />,
          },
          {
            value: 'chain',
            label: t('multiChain'),
            icon: <GitBranch class="h-3.5 w-3.5" />,
          },
        ]}
      />

      {/* Sliders & Options (Kobalte Sliders + Switches) */}
      <div class="space-y-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800/80 dark:bg-slate-900/50">
        <UiSlider
          label={t('maxWalk')}
          valueLabel={`${props.maxWalkM}m (~${Math.round(props.maxWalkM / 78)} min)`}
          value={props.maxWalkM}
          min={200}
          max={850}
          step={50}
          accent="sky"
          onChange={props.onChangeMaxWalkM}
        />

        <Show when={props.mode === 'chain'}>
          <div class="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800/80">
            <UiSlider
              label={t('totalTimeBudget')}
              valueLabel={`${props.timeBudgetMin} min`}
              value={props.timeBudgetMin}
              min={15}
              max={75}
              step={5}
              accent="sky"
              onChange={props.onChangeTimeBudgetMin}
            />

            <div class="flex items-center justify-between text-xs">
              <span class="text-slate-600 dark:text-slate-300">{t('maxBikeLegs')}</span>
              <div class="flex gap-1">
                {[2, 3, 4].map((n) => (
                  <button
                    type="button"
                    aria-pressed={props.maxLegs === n}
                    onClick={() => props.onChangeMaxLegs(n)}
                    class={`rounded-md px-2.5 py-0.5 text-xs font-semibold transition-colors ${
                      props.maxLegs === n
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Show>

        <div class="space-y-2.5 border-t border-slate-200 pt-3 dark:border-slate-800/80">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-1.5">
              <Flame class="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />
              <span class="text-xs text-slate-600 dark:text-slate-300">
                {t('currentStreak')}
              </span>
            </div>
            <div class="flex gap-1">
              {([1, 2, 3] as const).map((m) => (
                <button
                  type="button"
                  aria-pressed={props.currentMultiplier === m}
                  onClick={() => props.onChangeMultiplier(m)}
                  class={`rounded-md px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                    props.currentMultiplier === m
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {m}x
                </button>
              ))}
            </div>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <UiSwitch
              checked={props.protectStreak}
              onChange={props.onChangeProtectStreak}
              label={t('streakSafe')}
              accent="emerald"
              title={t('streakSafeTip')}
              icon={<ShieldCheck class="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />}
            />
            <UiSwitch
              checked={props.preferBikeLanes}
              onChange={props.onChangePreferBikeLanes}
              label={t('bikeLanes')}
              accent="sky"
              title={t('bikeLanesTip')}
              icon={<Bike class="h-3.5 w-3.5 text-sky-500 dark:text-sky-400" />}
            />
            <UiSwitch
              checked={props.preferEbikes}
              onChange={props.onChangePreferEbikes}
              label={t('ebikeOnly')}
              accent="amber"
              icon={<Zap class="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
