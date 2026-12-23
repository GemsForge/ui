'use client';
// Shared by Field, FieldGroup and Form (GemsForge/ui#9). True inside a Form that shows an error summary:
// the summary is focused and announced on submit, so field errors don't also announce (no role=alert).
import { createContext, useContext } from 'react';

export const SummaryContext = createContext(false);

/** Whether field errors should announce themselves (role=alert). */
export function useAnnounceErrors(): boolean {
  return !useContext(SummaryContext);
}
