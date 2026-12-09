import { DestroyRef, inject, signal } from '@angular/core';

/** How long a confirmation stays on screen. */
export const STATUS_NOTICE_DURATION_MS = 3000;
/** How long it takes to fade out; matches the transition duration in StatusToast. */
export const STATUS_NOTICE_FADE_MS = 300;

export type StatusNotice = ReturnType<typeof statusNotice>;

/**
 * A short confirmation such as "Pizza added.", shown by <app-status-toast>: screen readers
 * announce it, and it fades out after a few seconds. `visible` turns false first so the toast
 * can fade, then `text` empties once the fade is over. Call from an injection context (a field
 * initializer or constructor), so the timers stop when the component is destroyed.
 */
export function statusNotice(durationMs = STATUS_NOTICE_DURATION_MS, fadeMs = STATUS_NOTICE_FADE_MS) {
  const text = signal('');
  const visible = signal(false);
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let clearTimer: ReturnType<typeof setTimeout> | undefined;

  const stopTimers = () => {
    clearTimeout(hideTimer);
    clearTimeout(clearTimer);
  };
  inject(DestroyRef).onDestroy(stopTimers);

  return {
    text: text.asReadonly(),
    visible: visible.asReadonly(),
    show(message: string): void {
      stopTimers();
      text.set(message);
      visible.set(true);
      hideTimer = setTimeout(() => {
        visible.set(false);
        clearTimer = setTimeout(() => text.set(''), fadeMs);
      }, durationMs);
    },
    clear(): void {
      stopTimers();
      visible.set(false);
      text.set('');
    },
  };
}
