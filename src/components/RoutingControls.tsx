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
      {/* A -> B Inputs */}
      <div class="relative space-y-2">
        <PlaceInput
          badge="A"
          badgeColor="bg-emerald-400"
          placeholder="Origin (e.g. Washington Square Park)"
          value={props.origin}
          pickingOnMap={props.pickMode === 'origin'}
          onSelect={props.onSelectOrigin}
          onToggleMapPick={() => props.onTogglePickMode('origin')}
        />

        <button
          type="button"
          onClick={props.onSwapEndpoints}
          title="Swap origin and destination"
          aria-label="Swap origin and destination"
          class="absolute right-10 top-1/2 z-10 -translate-y-1/2 rounded-full border border-slate-300 bg-white p-1.5 text-slate-600 shadow hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <ArrowUpDown class="h-3.5 w-3.5" />
        </button>

        <PlaceInput
          badge="B"
          badgeColor="bg-rose-400"
          placeholder="Destination (e.g. Grand Central)"
          value={props.destination}
          pickingOnMap={props.pickMode === 'destination'}
          onSelect={props.onSelectDestination}
          onToggleMapPick={() => props.onTogglePickMode('destination')}
        />
      </div>

      {/* Routing Mode Toggle (Kobalte Tabs) */}
      <SegmentedTabs
        value={props.mode}
        onChange={props.onChangeMode}
        items={[
          {
            value: 'single',
            label: 'Single Ride',
            icon: <Bike class="h-3.5 w-3.5" />,
          },
          {
            value: 'chain',
            label: 'Multi-Chain',
            icon: <GitBranch class="h-3.5 w-3.5" />,
          },
        ]}
      />

      {/* Sliders & Options (Kobalte Sliders + Switches) */}
      <div class="space-y-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800/80 dark:bg-slate-900/50">
        <UiSlider
          label="Max walk to/from dock"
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
              label="Total time budget"
              valueLabel={`${props.timeBudgetMin} min`}
              value={props.timeBudgetMin}
              min={15}
              max={75}
              step={5}
              accent="sky"
              onChange={props.onChangeTimeBudgetMin}
            />

            <div class="flex items-center justify-between text-xs">
              <span class="text-slate-600 dark:text-slate-300">Max bike legs</span>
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
                Current Streak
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
              label="Streak Safe"
              accent="emerald"
              title="Avoid 0-point rides that reset your Bike Angels streak"
              icon={<ShieldCheck class="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />}
            />
            <UiSwitch
              checked={props.preferBikeLanes}
              onChange={props.onChangePreferBikeLanes}
              label="Bike lanes"
              accent="sky"
              title="Prioritize protected bike lanes & greenways when routing"
              icon={<Bike class="h-3.5 w-3.5 text-sky-500 dark:text-sky-400" />}
            />
            <UiSwitch
              checked={props.preferEbikes}
              onChange={props.onChangePreferEbikes}
              label="E-bike only"
              accent="amber"
              icon={<Zap class="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" />}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
