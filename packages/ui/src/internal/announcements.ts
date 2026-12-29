'use client';
import { useEffect, useRef } from 'react';

/** React Aria waits 100 ms before the first announcement on a page, so that one can come after the button has gone. The same wait, started later, ends later. */
const FIRST_ANNOUNCEMENT = 100;

/** Removes React Aria's hidden announcements that point only at elements no longer on the page, so have no name. */
function clearUnnamed(): void {
  // A test can take its page away before the wait is over.
  if (typeof document === 'undefined') return;
  for (const node of document.querySelectorAll('[data-live-announcer] [aria-labelledby]')) {
    const ids = node.getAttribute('aria-labelledby')!.split(/\s+/);
    if (!ids.some((id) => document.getElementById(id))) node.remove();
  }
}

/**
 * React Aria announces a loading button by pointing at it, and keeps that for 7 seconds. When a button that was loading leaves
 * the page sooner, this removes what is left of its announcements.
 */
export function useAnnouncementCleanup(loading: boolean): void {
  const wasLoading = useRef(false);
  useEffect(() => { if (loading) wasLoading.current = true; }, [loading]);
  // An effect's clean-up runs after the button has left the page.
  useEffect(() => () => {
    if (!wasLoading.current) return;
    clearUnnamed();
    setTimeout(clearUnnamed, FIRST_ANNOUNCEMENT);
  }, []);
}
