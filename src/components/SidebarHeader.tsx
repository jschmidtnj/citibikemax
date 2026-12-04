import { Show } from 'solid-js';
import {
  ChevronUp,
  Moon,
  PanelLeftClose,
  RefreshCw,
  Sliders,
  Sun,
} from 'lucide-solid';

interface SidebarHeaderProps {
  theme: 'dark' | 'light';
  stationCount: number;
  lastUpdated: number | null;
  loadingFeed: boolean;
  feedError: string | null;
  onToggleTheme: () => void;
  onRefresh: () => void;
  onOpenCalibration: () => void;
  onCollapse: () => void;
}

export function SidebarHeader(props: SidebarHeaderProps) {
  return (
    <div class="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5 dark:border-slate-800/90 md:px-4 md:py-3">
      <div class="flex min-w-0 flex-1 items-center gap-2.5">
        <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-500 text-slate-950 shadow-md shadow-sky-500/20 md:h-9 md:w-9">
          <svg
            viewBox="0 0 32 32"
            class="h-5 w-5 md:h-6 md:w-6"
            fill="none"
            stroke="currentColor"
            stroke-width="2.2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <ellipse cx="16" cy="5.5" rx="5" ry="1.7" />
            <circle cx="9.5" cy="22" r="4" />
            <circle cx="22.5" cy="22" r="4" />
            <path d="M9.5 22l4.5-8h5.5l3 8" />
            <path d="M14 14l2.5 8" />
            <path d="M12.5 11.5h3.5" />
            <path d="M19.5 14l1-2.5h2" />
          </svg>
        </div>
        <div class="min-w-0">
          <h1 class="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50">
            AngelRoute NYC
          </h1>
          <div class="flex items-center gap-1.5 whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">
            <span
              class={`h-1.5 w-1.5 shrink-0 rounded-full ${
                props.feedError
                  ? 'bg-rose-400'
                  : props.loadingFeed
                    ? 'animate-pulse bg-amber-400'
                    : 'bg-emerald-500 dark:bg-emerald-400'
              }`}
            />
            <Show
              when={!props.feedError}
              fallback={<span class="text-rose-500 dark:text-rose-400">GBFS error</span>}
            >
              <span class="truncate">
                {props.stationCount.toLocaleString()} stations
                <Show when={props.lastUpdated}>
                  {' '}
                  •{' '}
                  {new Date(props.lastUpdated! * 1000).toLocaleTimeString([], {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </Show>
              </span>
            </Show>
          </div>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={props.onToggleTheme}
          title={props.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-label={props.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          class="rounded-lg border border-slate-200 bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 md:p-2"
        >
          <Show when={props.theme === 'dark'} fallback={<Moon class="h-3.5 w-3.5" />}>
            <Sun class="h-3.5 w-3.5 text-amber-400" />
          </Show>
        </button>
        <button
          type="button"
          onClick={props.onRefresh}
          disabled={props.loadingFeed}
          title="Refresh live GBFS feed"
          aria-label="Refresh live GBFS feed"
          class="rounded-lg border border-slate-200 bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200 disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 md:p-2"
        >
          <RefreshCw class={`h-3.5 w-3.5 ${props.loadingFeed ? 'animate-spin' : ''}`} />
        </button>
        <button
          type="button"
          onClick={props.onOpenCalibration}
          title="Calibrate points estimator"
          aria-label="Calibrate points estimator"
          class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 md:px-2.5"
        >
          <Sliders class="h-3.5 w-3.5 text-sky-500 dark:text-sky-400" />
          <span class="hidden sm:inline">Tune</span>
        </button>
        <button
          type="button"
          onClick={props.onCollapse}
          title="Hide panel for full-screen map"
          aria-label="Hide panel for full-screen map"
          class="rounded-lg border border-slate-200 bg-slate-100 p-1.5 text-slate-700 hover:bg-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 md:p-2"
        >
          <ChevronUp class="h-3.5 w-3.5 md:hidden" />
          <PanelLeftClose class="hidden h-3.5 w-3.5 md:block" />
        </button>
      </div>
    </div>
  );
}
