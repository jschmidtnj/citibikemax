import { createEffect, createMemo, createSignal, For, onCleanup, Show } from 'solid-js';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  LocateFixed,
  MapPin,
  Star,
  Trash2,
  X,
} from 'lucide-solid';
import type { Place } from '../types';
import { NYC_PRESETS, searchNycPlaces } from '../lib/geocoding';
import {
  addSavedPlace,
  isPlaceSaved,
  moveSavedPlace,
  removeSavedPlace,
  savedPlaces,
  type SavedPlace,
} from '../lib/savedPlaces';
import { t } from '../lib/i18n';

interface PlaceInputProps {
  badge: 'A' | 'B';
  badgeColor: string;
  placeholder: string;
  value: Place | null;
  pickingOnMap: boolean;
  locating?: boolean;
  onLocateMe?: () => void;
  onSelect: (place: Place | null) => void;
  onToggleMapPick: () => void;
}

export function PlaceInput(props: PlaceInputProps) {
  const [query, setQuery] = createSignal(props.value?.label ?? '');
  const [results, setResults] = createSignal<Place[]>(NYC_PRESETS.slice(0, 6));
  const [open, setOpen] = createSignal(false);
  const [loading, setLoading] = createSignal(false);
  const [saving, setSaving] = createSignal(false);
  const [customLabel, setCustomLabel] = createSignal('');

  let abortCtrl: AbortController | null = null;
  let timer: number | undefined;

  createEffect(() => {
    setQuery(props.value?.label ?? '');
    if (!props.value) setSaving(false);
  });

  onCleanup(() => {
    if (timer) clearTimeout(timer);
    abortCtrl?.abort();
  });

  const matchingSaved = createMemo<SavedPlace[]>(() => {
    const q = query().trim().toLowerCase();
    const list = savedPlaces();
    if (!q || q === props.value?.label.toLowerCase()) return list;
    return list.filter(
      (p) =>
        p.label.toLowerCase().includes(q) ||
        (p.address && p.address.toLowerCase().includes(q))
    );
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
    setSaving(false);
    props.onSelect(place);
  };

  const handleSaveCurrent = (e: Event) => {
    e.preventDefault();
    if (!props.value) return;
    const saved = addSavedPlace(customLabel(), props.value);
    setCustomLabel('');
    setSaving(false);
    props.onSelect(saved);
  };

  const savedNow = () => isPlaceSaved(props.value);

  return (
    <div class="relative">
      <div
        class={`flex items-center gap-1.5 rounded-xl border bg-slate-50 px-2.5 py-2 transition-colors dark:bg-slate-900/90 ${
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
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
          onInput={(e) => handleInput(e.currentTarget.value)}
          class="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:text-slate-100"
        />

        <Show when={props.value}>
          <button
            type="button"
            title="Save labeled location"
            aria-label="Save labeled location"
            aria-pressed={saving() || savedNow()}
            onClick={() => {
              setCustomLabel('');
              setSaving(!saving());
            }}
            class={`rounded-md p-1 transition-colors ${
              savedNow() || saving()
                ? 'text-amber-500 hover:bg-amber-500/15 dark:text-amber-400'
                : 'text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Bookmark class="h-3.5 w-3.5" />
          </button>
        </Show>

        <Show when={query().length > 0}>
          <button
            type="button"
            title={t('clear')}
            aria-label={`Clear ${props.badge === 'A' ? 'origin' : 'destination'}`}
            onClick={() => {
              setQuery('');
              setSaving(false);
              props.onSelect(null);
              setResults(NYC_PRESETS.slice(0, 6));
            }}
            class="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </Show>

        <Show when={props.onLocateMe}>
          <button
            type="button"
            disabled={props.locating}
            title="Use current GPS location"
            aria-label="Use current GPS location"
            onClick={props.onLocateMe}
            class="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200 hover:text-sky-600 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-sky-400"
          >
            <LocateFixed class={`h-3.5 w-3.5 ${props.locating ? 'animate-pulse text-sky-500' : ''}`} />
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

      {/* Inline Save Labeled Location form */}
      <Show when={saving() && props.value}>
        <form
          onSubmit={handleSaveCurrent}
          class="mt-1.5 flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-50/80 px-2.5 py-1.5 dark:bg-amber-950/30"
        >
          <Star class="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
          <input
            type="text"
            value={customLabel()}
            onInput={(e) => setCustomLabel(e.currentTarget.value)}
            placeholder="Label (e.g. Home, Work, Gym)"
            aria-label="Custom location label"
            class="w-full bg-transparent text-xs text-slate-900 placeholder-slate-500 focus:outline-none dark:text-slate-100 dark:placeholder-slate-400"
          />
          <button
            type="submit"
            class="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
          >
            <Check class="h-3 w-3" />
            Save
          </button>
        </form>
      </Show>

      {/* Dropdown: Saved Places + NYC Presets / Search Results */}
      <Show when={open() && (matchingSaved().length > 0 || results().length > 0 || loading())}>
        <div
          role="listbox"
          class="absolute left-0 right-0 top-full z-40 mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white/98 p-1 shadow-2xl backdrop-blur dark:border-slate-700/90 dark:bg-slate-900/98"
        >
          <Show when={matchingSaved().length > 0}>
            <div class="px-2.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Saved Places
            </div>
            <For each={matchingSaved()}>
              {(saved, index) => (
                <div class="flex items-center gap-0.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                  <button
                    type="button"
                    role="option"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      selectPlace(saved);
                    }}
                    class="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left text-xs text-slate-900 dark:text-slate-100"
                  >
                    <Star class="h-3.5 w-3.5 shrink-0 text-amber-500 dark:text-amber-400" />
                    <div class="min-w-0">
                      <div class="truncate font-semibold">{saved.label}</div>
                      <Show when={saved.address}>
                        <div class="truncate text-[10px] text-slate-500 dark:text-slate-400">
                          {saved.address}
                        </div>
                      </Show>
                    </div>
                  </button>

                  <Show when={matchingSaved().length > 1}>
                    <button
                      type="button"
                      disabled={index() === 0}
                      title={`Move ${saved.label} up`}
                      aria-label={`Move ${saved.label} up`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        moveSavedPlace(saved.id, 'up');
                      }}
                      class="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-800 disabled:opacity-25 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                    >
                      <ChevronUp class="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={index() === matchingSaved().length - 1}
                      title={`Move ${saved.label} down`}
                      aria-label={`Move ${saved.label} down`}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        moveSavedPlace(saved.id, 'down');
                      }}
                      class="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-800 disabled:opacity-25 dark:hover:bg-slate-700 dark:hover:text-slate-100"
                    >
                      <ChevronDown class="h-3 w-3" />
                    </button>
                  </Show>

                  <button
                    type="button"
                    title={`Delete ${saved.label}`}
                    aria-label={`Delete ${saved.label}`}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      removeSavedPlace(saved.id);
                    }}
                    class="mr-1 rounded-md p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
                  >
                    <Trash2 class="h-3 w-3" />
                  </button>
                </div>
              )}
            </For>
            <div class="my-1 border-t border-slate-200 dark:border-slate-800" />
          </Show>

          <Show when={loading()}>
            <div class="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
              {t('searchingNyc')}
            </div>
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
