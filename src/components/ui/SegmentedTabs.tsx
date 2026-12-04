import { For, type JSX } from 'solid-js';
import { Tabs as KTabs } from '@kobalte/core/tabs';

export interface SegmentedTabItem<T extends string> {
  value: T;
  label: string;
  icon?: JSX.Element;
}

interface SegmentedTabsProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  items: SegmentedTabItem<T>[];
}

export function SegmentedTabs<T extends string>(props: SegmentedTabsProps<T>) {
  return (
    <KTabs
      value={props.value}
      onChange={(v) => props.onChange(v as T)}
      class="w-full"
    >
      <KTabs.List class="relative grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900/70">
        <For each={props.items}>
          {(item) => (
            <KTabs.Trigger
              value={item.value}
              class="relative z-10 flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 data-[selected]:text-slate-950 dark:text-slate-300 dark:hover:text-white dark:data-[selected]:text-slate-950"
            >
              {item.icon}
              {item.label}
            </KTabs.Trigger>
          )}
        </For>
        <KTabs.Indicator class="absolute bottom-1 top-1 rounded-lg bg-sky-500 shadow transition-all duration-200" />
      </KTabs.List>
    </KTabs>
  );
}
