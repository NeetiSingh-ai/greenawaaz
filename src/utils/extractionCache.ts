import type {
  EmissionEntryInput,
  IntakeExtractionResponse,
} from '../engine/types.ts';

export const MAX_EXTRACTION_CACHE_SIZE = 20;

export interface ExtractionLruCache {
  get: (
    inputText: string,
    previousEntries?: readonly EmissionEntryInput[],
  ) => IntakeExtractionResponse | null;
  set: (
    inputText: string,
    data: IntakeExtractionResponse,
    previousEntries?: readonly EmissionEntryInput[],
  ) => void;
  size: () => number;
  clear: () => void;
}

/**
 * Normalizes typed input text and optional prior-entry context into a stable cache key.
 */
export function buildExtractionCacheKey(
  inputText: string,
  previousEntries?: readonly EmissionEntryInput[],
): string {
  const normalizedText = inputText.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!previousEntries || previousEntries.length === 0) {
    return normalizedText;
  }
  const contextKey = previousEntries
    .map((e) =>
      e && typeof e === 'object'
        ? `${String(e.source)}:${String(e.quantity)}:${String(e.unit)}:${String(e.basis)}`
        : 'invalid',
    )
    .join('|');
  return `${normalizedText}::${contextKey}`;
}

function cloneExtraction(
  data: IntakeExtractionResponse,
): IntakeExtractionResponse {
  return {
    ...data,
    entries: data.entries.map((entry) => ({
      ...entry,
      ...(entry.convertedFrom
        ? { convertedFrom: { ...entry.convertedFrom } }
        : {}),
    })),
    missing: [...data.missing],
  };
}

/**
 * Creates a bounded LRU cache (default 20 items) of successful text extractions.
 */
export function createExtractionCache(
  maxSize: number = MAX_EXTRACTION_CACHE_SIZE,
): ExtractionLruCache {
  const store = new Map<string, IntakeExtractionResponse>();

  return {
    get(inputText, previousEntries) {
      const key = buildExtractionCacheKey(inputText, previousEntries);
      if (!key) return null;
      const cached = store.get(key);
      if (!cached) return null;

      // Refresh LRU recency
      store.delete(key);
      store.set(key, cached);
      return cloneExtraction(cached);
    },

    set(inputText, data, previousEntries) {
      const key = buildExtractionCacheKey(inputText, previousEntries);
      if (!key || !Array.isArray(data.entries) || data.entries.length === 0) {
        return;
      }

      if (store.has(key)) {
        store.delete(key);
      }
      store.set(key, cloneExtraction(data));

      while (store.size > maxSize) {
        const oldestKey = store.keys().next().value;
        if (oldestKey === undefined) break;
        store.delete(oldestKey);
      }
    },

    size() {
      return store.size;
    },

    clear() {
      store.clear();
    },
  };
}

const defaultExtractionCache = createExtractionCache(MAX_EXTRACTION_CACHE_SIZE);

export function getCachedExtraction(
  inputText: string,
  previousEntries?: readonly EmissionEntryInput[],
): IntakeExtractionResponse | null {
  return defaultExtractionCache.get(inputText, previousEntries);
}

export function setCachedExtraction(
  inputText: string,
  data: IntakeExtractionResponse,
  previousEntries?: readonly EmissionEntryInput[],
): void {
  defaultExtractionCache.set(inputText, data, previousEntries);
}

export function getExtractionCacheSize(): number {
  return defaultExtractionCache.size();
}

export function clearExtractionCache(): void {
  defaultExtractionCache.clear();
}
