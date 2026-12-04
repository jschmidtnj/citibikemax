import type { JSX } from 'solid-js';
import { Dialog as KDialog } from '@kobalte/core/dialog';
import { X } from 'lucide-solid';

interface UiDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  icon?: JSX.Element;
  children: JSX.Element;
}

export function UiDialog(props: UiDialogProps) {
  return (
    <KDialog open={props.open} onOpenChange={props.onOpenChange}>
      <KDialog.Portal>
        <KDialog.Overlay class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm" />
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
          <KDialog.Content class="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl focus:outline-none dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-100">
            <div class="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div class="flex items-center gap-2.5">
                {props.icon}
                <div>
                  <KDialog.Title class="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {props.title}
                  </KDialog.Title>
                  {props.description && (
                    <KDialog.Description class="text-xs text-slate-500 dark:text-slate-400">
                      {props.description}
                    </KDialog.Description>
                  )}
                </div>
              </div>
              <KDialog.CloseButton class="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 dark:hover:bg-slate-800 dark:hover:text-slate-100">
                <X class="h-4 w-4" />
              </KDialog.CloseButton>
            </div>
            <div class="flex-1 overflow-y-auto p-5">{props.children}</div>
          </KDialog.Content>
        </div>
      </KDialog.Portal>
    </KDialog>
  );
}
