// Optional React wrapper for <gf-dev-console> (GemsForge/ui#80). Plain createElement, no JSX build step.
import { createElement, useEffect, useRef } from 'react';
import { defineDevConsole } from './index.js';

/**
 * Renders the dev console and wires its session event and signed-in check to React props.
 * @param {{ prefix?: string, pollInterval?: number, isSignedIn?: () => boolean,
 *   onSession?: (detail: { token: string, client: { id: string, label: string } }) => void }} props
 */
export function DevConsole({ prefix, pollInterval, isSignedIn, onSession }) {
  const ref = useRef(null);
  defineDevConsole();
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    node.isSignedIn = isSignedIn ?? (() => false);
    const listener = (event) => onSession?.(event.detail);
    node.addEventListener('gf-dev-session', listener);
    return () => node.removeEventListener('gf-dev-session', listener);
  }, [isSignedIn, onSession]);
  return createElement('gf-dev-console', { ref, prefix, 'poll-interval': pollInterval });
}
