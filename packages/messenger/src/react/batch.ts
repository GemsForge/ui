import { LIMITS } from '../rules.js';
import type { BatchResult, BatchUndo } from '../types.js';
import { RequestError } from './client.js';
import { fill, type MessengerWords } from './words.js';

export interface BatchOutcome {
  done: string[];
  /** Why each one wasn't changed. */
  failed: { key: string; error: string }[];
  /** The ones no answer came for, so they may have changed after all. */
  unknown: string[];
  undo: BatchUndo[];
}

/** Sends a batch in parts the site accepts. After a part that got no answer nothing more is sent. */
export async function inParts<T>(items: readonly T[], keyOf: (item: T) => string, send: (part: T[]) => Promise<BatchResult>): Promise<BatchOutcome> {
  const all: BatchOutcome = { done: [], failed: [], unknown: [], undo: [] };
  for (let i = 0; i < items.length; i += LIMITS.batch) {
    const part = items.slice(i, i + LIMITS.batch);
    try {
      const { done, failed, undo } = await send(part);
      all.done.push(...done);
      all.failed.push(...failed);
      all.undo.push(...undo);
    } catch (error) {
      if (error instanceof RequestError && error.answered) {
        all.failed.push(...part.map((item) => ({ key: keyOf(item), error: error.message })));
        continue;
      }
      all.unknown.push(...part.map(keyOf));
      all.failed.push(...items.slice(i + LIMITS.batch).map((item) => ({ key: keyOf(item), error: '' })));
      break;
    }
  }
  return all;
}

const MOST_NAMES = 10;

/** What a batch did, in words, with the name of everyone it didn't work for. */
export function tellBatch({ done, failed, unknown }: BatchOutcome, doneWords: string, nameOf: (key: string) => string, words: MessengerWords): string {
  const names = (keys: string[]) => keys.slice(0, MOST_NAMES).map(nameOf).join(', ') + (keys.length > MOST_NAMES ? ` +${keys.length - MOST_NAMES}` : '');
  return [
    done.length > 0 && fill(doneWords, { count: done.length }),
    failed.length > 0 && fill(words.notChanged, { name: names(failed.map(({ key }) => key)) }),
    ...new Set(failed.map(({ error }) => error)),
    unknown.length > 0 && fill(words.maybeChanged, { name: names(unknown) }),
  ].filter(Boolean).join(' ');
}
