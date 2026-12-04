import { createEffect, createSignal, For, onCleanup, Show } from 'solid-js';
import { Crosshair, MapPin, X } from 'lucide-solid';
import type { Place } from '../types';
import { NYC_PRESETS, searchNycPlaces } from '../lib/geocoding';
import { t } from '../lib/i18n';

interface PlaceInputProps {
  badge: 'A' | 'B';
  badgeColor: string;
  placeholder: string;
  value: Place | null;
  pickingOnMap: boolean;
  onSelect: (place: Place | null) => void;
  onToggleMapPick: () => void;
}

export function PlaceInput(props: PlaceInputProps) {
  const [query, setQuery] = createSignal(props.value?.label ?? '');
  const [results, setResults] = createSignal<Place[]>(NYC_PRESETS.slice(0, 6));
  const [open, setOpen] = createSignal(false);
  const [loading, setLoading] = createSignal(false);

  let abortCtrl: AbortController | null = null;
  let timer: number | undefined;

  createEffect(() => {
    setQuery(props.value?.label ?? '');
  });

  onCleanup(() => {
    if (timer) clearTimeout(timer);
    abortCtrl?.abort();
  });

  const handleInput = (text: string) => {
    setQuery(text);
    setOpen(true);

    if (timer) clearTimeout(timer);
    abortCtrl?.abort();

    if (!text.trim()) {
      setResults(NYC_PRESETS.slice(0, 6));
      setLoading(false);
      return;
    }

    setLoading(true);
    timer = window.setTimeout(async () => {
      abortCtrl = new AbortController();
      const found = await searchNycPlaces(text, abortCtrl.signal);
      setResults(found);
      setLoading(false);
    }, 220);
  };

  const selectPlace = (place: Place) => {
    setQuery(place.label);
    setOpen(false);
    props.onSelect(place);
  };

  return (
    <div class="relative">
      <div
        class={`flex items-center gap-2 rounded-xl border bg-slate-50 px-2.5 py-2 transition-colors dark:bg-slate-900/90 ${
          props.pickingOnMap
            ? 'border-sky-500 ring-2 ring-sky-400/30 dark:border-sky-400'
            : 'border-slate-300 focus-within:border-sky-500 dark:border-slate-700/80 dark:focus-within:border-sky-500/80'
        }`}
      >
        <span
          class={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-slate-950 ${props.badgeColor}`}
        >
          {props.badge}
        </span>

        <input
          type="text"
          role="combobox"
          aria-label={props.badge === 'A' ? 'Origin' : 'Destination'}
          aria-expanded={open()}
          aria-autocomplete="list"
          value={query()}
          placeholder={props.pickingOnMap ? t('clickMapPlaceholder') : props.placeholder}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 160)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
          onInput={(e) => handleInput(e.currentTarget.value)}
          class="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:text-slate-100"
        />

        <Show when={query().length > 0}>
          <button
            type="button"
            title={t('clear')}
            aria-label={`Clear ${props.badge === 'A' ? 'origin' : 'destination'}`}
            onClick={() => {
              setQuery('');
              props.onSelect(null);
              setResults(NYC_PRESETS.slice(0, 6));
            }}
            class="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </Show>

        <button
          type="button"
          title={t('pickOnMap', { badge: props.badge })}
          aria-label={`Pick ${props.badge === 'A' ? 'origin' : 'destination'} on map`}
          aria-pressed={props.pickingOnMap}
          onClick={props.onToggleMapPick}
          class={`rounded-lg p-1.5 transition-colors ${
            props.pickingOnMap
              ? 'bg-sky-500 text-slate-950'
              : 'text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Crosshair class="h-3.5 w-3.5" />
        </button>
      </div>

      <Show when={open() && (results().length > 0 || loading())}>
        <div
          role="listbox"
          class="absolute left-0 right-0 top-full z-40 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white/98 p-1 shadow-2xl backdrop-blur dark:border-slate-700/90 dark:bg-slate-900/98"
        >
          <Show when={loading()}>
            <div class="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">{t('searchingNyc')}</div>
          </Show>
          <For each={results()}>
            {(place) => (
              <button
                type="button"
                role="option"
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectPlace(place);
                }}
                class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <MapPin class="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span class="truncate">{place.label}</span>
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}
