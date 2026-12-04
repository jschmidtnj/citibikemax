import { Slider as KSlider } from '@kobalte/core/slider';

interface UiSliderProps {
  label: string;
  valueLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  accent?: 'sky' | 'emerald' | 'amber';
  onChange: (value: number) => void;
}

const ACCENT_CLASSES = {
  sky: {
    fill: 'bg-sky-500 dark:bg-sky-400',
    thumb: 'border-sky-500 dark:border-sky-400 focus-visible:ring-sky-400/50',
    text: 'text-sky-600 dark:text-sky-400',
  },
  emerald: {
    fill: 'bg-emerald-500 dark:bg-emerald-400',
    thumb: 'border-emerald-500 dark:border-emerald-400 focus-visible:ring-emerald-400/50',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
  amber: {
    fill: 'bg-amber-500 dark:bg-amber-400',
    thumb: 'border-amber-500 dark:border-amber-400 focus-visible:ring-amber-400/50',
    text: 'text-amber-600 dark:text-amber-400',
  },
};

export function UiSlider(props: UiSliderProps) {
  const accent = () => ACCENT_CLASSES[props.accent ?? 'sky'];

  return (
    <KSlider
      value={[props.value]}
      minValue={props.min}
      maxValue={props.max}
      step={props.step}
      onChange={(vals) => {
        if (vals.length > 0) props.onChange(vals[0]);
      }}
      class="relative flex w-full select-none flex-col gap-2"
    >
      <div class="flex items-center justify-between text-xs">
        <KSlider.Label class="text-slate-600 dark:text-slate-300">
          {props.label}
        </KSlider.Label>
        <span class={`font-mono font-medium ${accent().text}`}>
          {props.valueLabel}
        </span>
      </div>
      <KSlider.Track class="relative h-1.5 w-full cursor-pointer rounded-full bg-slate-200 dark:bg-slate-800">
        <KSlider.Fill class={`absolute h-full rounded-full ${accent().fill}`} />
        <KSlider.Thumb
          class={`-top-1.5 block h-4 w-4 cursor-grab rounded-full border-2 bg-white shadow transition-transform active:scale-110 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-4 dark:bg-slate-950 ${accent().thumb}`}
        >
          <KSlider.Input />
        </KSlider.Thumb>
      </KSlider.Track>
    </KSlider>
  );
}
