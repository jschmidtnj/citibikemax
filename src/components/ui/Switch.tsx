import type { JSX } from 'solid-js';
import { Switch as KSwitch } from '@kobalte/core/switch';

interface UiSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  title?: string;
  icon?: JSX.Element;
  accent?: 'emerald' | 'amber' | 'sky';
}

const CHECKED_BG = {
  emerald: 'data-[checked]:bg-emerald-500',
  amber: 'data-[checked]:bg-amber-500',
  sky: 'data-[checked]:bg-sky-500',
};

export function UiSwitch(props: UiSwitchProps) {
  const checkedClass = () => CHECKED_BG[props.accent ?? 'sky'];

  return (
    <KSwitch
      checked={props.checked}
      onChange={props.onChange}
      title={props.title}
      class="inline-flex cursor-pointer select-none items-center gap-2"
    >
      <KSwitch.Input class="peer sr-only" />
      <KSwitch.Control
        class={`inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-transparent bg-slate-300 p-0.5 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-sky-400/60 dark:bg-slate-700 ${checkedClass()}`}
      >
        <KSwitch.Thumb class="h-4 w-4 rounded-full bg-white shadow transition-transform data-[checked]:translate-x-4" />
      </KSwitch.Control>
      <KSwitch.Label class="inline-flex items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300">
        {props.icon}
        {props.label}
      </KSwitch.Label>
    </KSwitch>
  );
}
