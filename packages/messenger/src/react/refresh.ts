import { useEffect, useRef } from 'react';

/** After errors the wait doubles, up to this many times: 1, 2, 4, then 8 times as long. */
const MAX_DOUBLES = 3;

/**
 * Runs `check` every `seconds` while the page is visible, and at once when the owner comes back to it. It never runs while
 * the page is hidden, and slows down while checks fail or get no answer. `isLatest` turns false once a newer check started.
 */
export function useRefresh(seconds: number, check: (isLatest: () => boolean) => Promise<void>): void {
  const latest = useRef(check);
  latest.current = check;
  useEffect(() => {
    if (!(seconds > 0)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let runs = 0;
    let failures = 0;
    let waiting = false;
    const plan = () => {
      clearTimeout(timer);
      if (document.visibilityState !== 'hidden') timer = setTimeout(() => void run(), seconds * 1000 * 2 ** Math.min(failures, MAX_DOUBLES));
    };
    const run = async () => {
      const id = ++runs;
      if (waiting) failures++;
      waiting = true;
      // Planned now as well as afterwards, so a check that never gets an answer can't stop the ones after it.
      plan();
      try {
        await latest.current(() => id === runs);
        if (id === runs) failures = 0;
      } catch {
        if (id === runs) failures++;
      }
      if (id !== runs) return;
      waiting = false;
      plan();
    };
    const onVisibility = () => {
      clearTimeout(timer);
      if (document.visibilityState === 'hidden') return;
      waiting = false;
      void run();
    };
    plan();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      runs++;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [seconds]);
}
