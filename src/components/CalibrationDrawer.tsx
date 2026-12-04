import { For, Show } from 'solid-js';
import { Download, RotateCcw, Sliders, Trash2 } from 'lucide-solid';
import type { CalibrationConfig, CalibrationObservation } from '../types';
import { DEFAULT_CALIBRATION, observationsToCsv } from '../lib/estimator';
import { locale, t } from '../lib/i18n';
import { UiDialog } from './ui/Dialog';
import { UiSlider } from './ui/Slider';

interface CalibrationDrawerProps {
  open: boolean;
  config: CalibrationConfig;
  observations: CalibrationObservation[];
  overrideCount: number;
  historyDepthMin: number;
  onClose: () => void;
  onUpdateConfig: (cfg: CalibrationConfig) => void;
  onClearOverrides: () => void;
  onClearObservations: () => void;
}

export function CalibrationDrawer(props: CalibrationDrawerProps) {
  const downloadCsv = () => {
    const csv = observationsToCsv(props.observations);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `citibike-angel-observations-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const update = <K extends keyof CalibrationConfig>(key: K, value: CalibrationConfig[K]) => {
    props.onUpdateConfig({ ...props.config, [key]: value });
  };

  return (
    <UiDialog
      open={props.open}
      onOpenChange={(open) => {
        if (!open) props.onClose();
      }}
      title={t('calModalTitle')}
      description={t('calModalDesc')}
      icon={
        <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
          <Sliders class="h-4 w-4" />
        </div>
      }
    >
      <div class="space-y-5">
        <div class="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
          {t('calIntro')}
        </div>

        {/* Kobalte Sliders */}
        <div class="space-y-4">
          <UiSlider
            label={t('pickupThreshold')}
            valueLabel={`≥ ${Math.round(props.config.pickupThreshold * 100)}%`}
            value={props.config.pickupThreshold}
            min={0.6}
            max={0.92}
            step={0.02}
            accent="emerald"
            onChange={(v) => update('pickupThreshold', v)}
          />

          <UiSlider
            label={t('dropoffThreshold')}
            valueLabel={`≤ ${Math.round(props.config.dropoffThreshold * 100)}%`}
            value={props.config.dropoffThreshold}
            min={0.08}
            max={0.46}
            step={0.01}
            accent="amber"
            onChange={(v) => update('dropoffThreshold', v)}
          />

          <UiSlider
            label={t('neighborWeight')}
            valueLabel={`${Math.round(props.config.neighborWeight * 100)}%`}
            value={props.config.neighborWeight}
            min={0}
            max={0.6}
            step={0.05}
            accent="sky"
            onChange={(v) => update('neighborWeight', v)}
          />

          <UiSlider
            label={t('velocityWeight')}
            valueLabel={`${Math.round(props.config.velocityWeight * 100)}%`}
            value={props.config.velocityWeight}
            min={0}
            max={0.6}
            step={0.05}
            accent="sky"
            onChange={(v) => update('velocityWeight', v)}
          />

          <div class="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => props.onUpdateConfig({ ...DEFAULT_CALIBRATION })}
              class="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw class="h-3.5 w-3.5" />
              {t('resetDefaults')}
            </button>

            <Show when={props.overrideCount > 0}>
              <button
                type="button"
                onClick={props.onClearOverrides}
                class="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-500/20 dark:text-rose-300"
              >
                <Trash2 class="h-3.5 w-3.5" />
                {t('clearOverrides', { count: props.overrideCount })}
              </button>
            </Show>
          </div>
        </div>

        {/* Ground-truth observations log */}
        <div class="border-t border-slate-200 pt-4 dark:border-slate-800">
          <div class="mb-2.5 flex items-center justify-between">
            <div>
              <h3 class="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                {t('loggedSightings', { count: props.observations.length })}
              </h3>
              <p class="text-[11px] text-slate-500 dark:text-slate-400">
                {t('exportCsvDesc')}
              </p>
            </div>
            <Show when={props.observations.length > 0}>
              <div class="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={downloadCsv}
                  class="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                >
                  <Download class="h-3.5 w-3.5" />
                  {t('exportCsv')}
                </button>
                <button
                  type="button"
                  onClick={props.onClearObservations}
                  class="rounded-lg border border-slate-300 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-rose-300"
                  title={t('clear')}
                  aria-label={t('clear')}
                >
                  <Trash2 class="h-3.5 w-3.5" />
                </button>
              </div>
            </Show>
          </div>

          <Show
            when={props.observations.length > 0}
            fallback={
              <div class="rounded-xl border border-dashed border-slate-300 py-5 text-center text-xs text-slate-500 dark:border-slate-800">
                {t('noSightings')}
              </div>
            }
          >
            <div class="max-h-44 space-y-1.5 overflow-y-auto pr-1">
              <For each={props.observations.slice(0, 30)}>
                {(obs) => (
                  <div class="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2 text-xs dark:bg-slate-950/70">
                    <div class="min-w-0">
                      <div class="truncate font-medium text-slate-800 dark:text-slate-200">
                        {obs.stationName}
                      </div>
                      <div class="text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(obs.timestamp).toLocaleTimeString(locale(), {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        • {t('fullPct', { pct: Math.round(obs.fillRatio * 100) })}
                      </div>
                    </div>
                    <div class="ml-3 shrink-0 text-right font-mono text-[11px]">
                      <div class="text-slate-800 dark:text-slate-200">
                        {t('actualLabel')}: {obs.actualType === 'neutral' ? '0' : `${obs.actualType[0].toUpperCase()}+${obs.actualPoints}`}
                      </div>
                      <div class="text-slate-500 dark:text-slate-400">
                        {t('estLabel')}: {obs.estimatedType === 'neutral' ? '0' : `${obs.estimatedType[0].toUpperCase()}+${obs.estimatedPoints}`}
                      </div>
                    </div>
                  </div>
                )}
              </For>
            </div>
          </Show>
        </div>
      </div>
    </UiDialog>
  );
}
