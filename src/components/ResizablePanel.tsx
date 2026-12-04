import { createSignal, Show, type JSX } from 'solid-js';

interface ResizablePanelProps {
  open: boolean;
  onClose: () => void;
  header: JSX.Element;
  children: JSX.Element;
}

/**
 * Responsive collapsible & draggable panel:
 * - Mobile: top sheet that slides down to 100dvh or slides up to dismiss.
 * - Desktop: left sidebar that drags left/right (300px..760px) or slides left to dismiss.
 */
export function ResizablePanel(props: ResizablePanelProps) {
  const [mobileHeightDvh, setMobileHeightDvh] = createSignal(48);
  const [desktopWidthPx, setDesktopWidthPx] = createSignal(410);
  const [isDraggingMobile, setIsDraggingMobile] = createSignal(false);
  const [isDraggingDesktop, setIsDraggingDesktop] = createSignal(false);

  let asideRef: HTMLElement | undefined;
  let dragStartY = 0;
  let dragStartH = 0;
  let dragMobileMoved = false;
  let dragStartX = 0;
  let dragStartW = 0;
  let dragDesktopMoved = false;

  const onMobileDown = (e: PointerEvent) => {
    if (!asideRef) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStartY = e.clientY;
    dragStartH = asideRef.getBoundingClientRect().height;
    dragMobileMoved = false;
    setIsDraggingMobile(true);
  };

  const onMobileMove = (e: PointerEvent) => {
    if (!isDraggingMobile()) return;
    const dy = e.clientY - dragStartY;
    if (Math.abs(dy) > 5) dragMobileMoved = true;
    const vh = window.innerHeight || 1;
    const nextPx = Math.max(48, Math.min(vh, dragStartH + dy));
    setMobileHeightDvh((nextPx / vh) * 100);
  };

  const onMobileEnd = (e: PointerEvent) => {
    if (!isDraggingMobile()) return;
    setIsDraggingMobile(false);
    const vh = window.innerHeight || 1;
    const currentPx = (mobileHeightDvh() / 100) * vh;
    const dy = e.clientY - dragStartY;

    if (!dragMobileMoved || currentPx < Math.max(150, vh * 0.22) || (dy < -75 && currentPx < vh * 0.35)) {
      props.onClose();
      setMobileHeightDvh(48);
      return;
    }

    if (currentPx >= vh * 0.86 || (dy > 75 && currentPx >= vh * 0.72)) {
      setMobileHeightDvh(100);
      return;
    }

    setMobileHeightDvh(Math.max(28, Math.min(85, mobileHeightDvh())));
  };

  const onDesktopDown = (e: PointerEvent) => {
    if (!asideRef) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStartX = e.clientX;
    dragStartW = asideRef.getBoundingClientRect().width;
    dragDesktopMoved = false;
    setIsDraggingDesktop(true);
  };

  const onDesktopMove = (e: PointerEvent) => {
    if (!isDraggingDesktop()) return;
    const dx = e.clientX - dragStartX;
    if (Math.abs(dx) > 4) dragDesktopMoved = true;
    const maxW = Math.min(760, window.innerWidth * 0.72);
    const nextW = Math.max(120, Math.min(maxW, dragStartW + dx));
    setDesktopWidthPx(nextW);
  };

  const onDesktopEnd = (e: PointerEvent) => {
    if (!isDraggingDesktop()) return;
    setIsDraggingDesktop(false);
    const dx = e.clientX - dragStartX;
    const currentW = desktopWidthPx();

    if (dragDesktopMoved && (currentW < 230 || (dx < -90 && currentW < 290))) {
      props.onClose();
      setDesktopWidthPx(410);
      return;
    }

    const maxW = Math.min(760, window.innerWidth * 0.72);
    setDesktopWidthPx(Math.max(300, Math.min(maxW, currentW)));
  };

  return (
    <Show when={props.open}>
      <aside
        ref={asideRef}
        style={{
          '--sheet-h': `${mobileHeightDvh()}dvh`,
          '--sidebar-w': `${desktopWidthPx()}px`,
        }}
        class={`relative z-20 flex h-[var(--sheet-h)] w-full shrink-0 flex-col border-b border-slate-200 bg-white/95 shadow-md backdrop-blur dark:border-slate-800/90 dark:bg-slate-950/95 md:h-full md:w-[var(--sidebar-w)] md:border-b-0 md:border-r md:shadow-none ${
          isDraggingMobile() || isDraggingDesktop()
            ? 'select-none transition-none'
            : 'transition-[height,width] duration-150 ease-out'
        }`}
      >
        {props.header}

        <div class="flex-1 space-y-3 overflow-y-auto p-3 md:space-y-4 md:p-4">
          {props.children}
        </div>

        {/* Mobile bottom drag handle */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Drag to resize or slide up to hide panel"
          onPointerDown={onMobileDown}
          onPointerMove={onMobileMove}
          onPointerUp={onMobileEnd}
          onPointerCancel={onMobileEnd}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') props.onClose();
          }}
          class="flex w-full shrink-0 touch-none cursor-ns-resize items-center justify-center border-t border-slate-200/80 bg-slate-50/90 py-2.5 dark:border-slate-800/80 dark:bg-slate-900/90 md:hidden"
        >
          <span class="h-1.5 w-11 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Desktop right-edge resize handle */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Drag to resize sidebar or slide left to hide"
          onPointerDown={onDesktopDown}
          onPointerMove={onDesktopMove}
          onPointerUp={onDesktopEnd}
          onPointerCancel={onDesktopEnd}
          class="group absolute bottom-0 right-0 top-0 z-30 -mr-1.5 hidden w-3 touch-none cursor-ew-resize items-center justify-center md:flex"
        >
          <span
            class={`h-12 w-1 rounded-full transition-colors ${
              isDraggingDesktop()
                ? 'bg-sky-500'
                : 'bg-slate-300/70 group-hover:bg-sky-400 dark:bg-slate-700/70 dark:group-hover:bg-sky-400'
            }`}
          />
        </div>
      </aside>
    </Show>
  );
}
