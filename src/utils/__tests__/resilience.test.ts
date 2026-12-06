import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApiApp } from '../../../server.ts';
import { getRecommendedMeasures } from '../../advisor/advisor.ts';
import { calculateEmissions } from '../../engine/calculator.ts';
import { DEMO_SCENARIOS } from '../../engine/samples.ts';
import type { IntakeExtractionResponse } from '../../engine/types.ts';
import type { GeminiRawExtractor } from '../../server/intake.ts';
import {
  clearExtractionCache,
  createExtractionCache,
  getCachedExtraction,
  getExtractionCacheSize,
  MAX_EXTRACTION_CACHE_SIZE,
  setCachedExtraction,
} from '../extractionCache.ts';
import { parseTypedTextOffline } from '../offlineParser.ts';

function makeSampleExtraction(qty: number): IntakeExtractionResponse {
  return {
    entries: [
      {
        source: 'diesel',
        quantity: qty,
        unit: 'litres',
        basis: 'measured',
      },
    ],
    missing: [],
    followUpQuestion: '',
    detectedLanguage: 'en',
    transcript: `${qty} litres diesel`,
  };
}

describe('Offline rule-based text parser (EN / Hindi / Hinglish)', () => {
  it('parses the Hinglish diesel + bijli example accurately', () => {
    const res = parseTypedTextOffline(
      'Is mahine 650 litre diesel aur 14500 unit bijli',
      'en',
    );
    expect(res.detectedLanguage).toBe('hi');
    expect(res.entries).toHaveLength(2);
    expect(res.entries[0]).toMatchObject({
      source: 'diesel',
      quantity: 650,
      unit: 'litres',
    });
    expect(res.entries[1]).toMatchObject({
      source: 'grid_electricity',
      quantity: 14500,
      unit: 'kWh',
    });
  });

  it('parses English coal in tonnes with deterministic conversion to kg', () => {
    const res = parseTypedTextOffline('We used 18 tonnes of coal', 'en');
    expect(res.detectedLanguage).toBe('en');
    expect(res.entries).toHaveLength(1);
    expect(res.entries[0]).toMatchObject({
      source: 'coal',
      quantity: 18000,
      unit: 'kg',
      convertedFrom: { quantity: 18, unit: 'tonnes' },
    });
  });

  it('parses Hindi Devanagari sentences in both word orders and Devanagari digits', () => {
    const res1 = parseTypedTextOffline(
      'डीज़ल 500 लीटर और बिजली 8000 यूनिट',
      'hi',
    );
    expect(res1.detectedLanguage).toBe('hi');
    expect(res1.entries).toHaveLength(2);
    expect(res1.entries[0]).toMatchObject({
      source: 'diesel',
      quantity: 500,
      unit: 'litres',
    });
    expect(res1.entries[1]).toMatchObject({
      source: 'grid_electricity',
      quantity: 8000,
      unit: 'kWh',
    });

    const res2 = parseTypedTextOffline(
      'हमने 18 टन कोयला इस्तेमाल किया',
      'hi',
    );
    expect(res2.entries).toHaveLength(1);
    expect(res2.entries[0]).toMatchObject({
      source: 'coal',
      quantity: 18000,
      unit: 'kg',
      convertedFrom: { quantity: 18, unit: 'tonnes' },
    });

    const res3 = parseTypedTextOffline(
      '६५० लीटर डीज़ल और १४,५०० यूनिट बिजली बिल',
      'hi',
    );
    expect(res3.entries).toHaveLength(2);
    expect(res3.entries[0]).toMatchObject({
      source: 'diesel',
      quantity: 650,
      unit: 'litres',
      basis: 'measured',
    });
    expect(res3.entries[1]).toMatchObject({
      source: 'grid_electricity',
      quantity: 14500,
      unit: 'kWh',
      basis: 'measured',
    });
  });

  it('parses LPG, petrol, coal, and glued unit forms', () => {
    const res = parseTypedTextOffline(
      'LPG 600 kg, petrol 120L, 9000kWh electricity',
      'en',
    );
    expect(res.entries).toHaveLength(3);
    expect(res.entries[0]).toMatchObject({
      source: 'lpg',
      quantity: 600,
      unit: 'kg',
    });
    expect(res.entries[1]).toMatchObject({
      source: 'petrol',
      quantity: 120,
      unit: 'litres',
    });
    expect(res.entries[2]).toMatchObject({
      source: 'grid_electricity',
      quantity: 9000,
      unit: 'kWh',
    });
  });

  it('preserves previousEntries when merging follow-up text offline', () => {
    const res = parseTypedTextOffline('600 kg LPG', 'en', [
      {
        source: 'grid_electricity',
        quantity: 3500,
        unit: 'kWh',
        basis: 'measured',
      },
    ]);
    expect(res.entries).toHaveLength(2);
    expect(res.entries[0]).toMatchObject({
      source: 'grid_electricity',
      quantity: 3500,
    });
    expect(res.entries[1]).toMatchObject({
      source: 'lpg',
      quantity: 600,
    });
  });
});

describe('20-entry LRU text extraction cache', () => {
  it('caches up to 20 successful extractions and evicts the least recently used', () => {
    const cache = createExtractionCache(MAX_EXTRACTION_CACHE_SIZE);
    expect(MAX_EXTRACTION_CACHE_SIZE).toBe(20);

    for (let i = 1; i <= 20; i += 1) {
      cache.set(`${i} litres diesel`, makeSampleExtraction(i));
    }
    expect(cache.size()).toBe(20);

    // Access entry #1 so it becomes most recently used; entry #2 is now oldest
    const hit1 = cache.get('  1   LITRES   diesel ');
    expect(hit1?.entries[0]?.quantity).toBe(1);

    // Insert 21st entry -> should evict #2, keeping #1 and #21
    cache.set('21 litres diesel', makeSampleExtraction(21));
    expect(cache.size()).toBe(20);
    expect(cache.get('2 litres diesel')).toBeNull();
    expect(cache.get('1 litres diesel')?.entries[0]?.quantity).toBe(1);
    expect(cache.get('21 litres diesel')?.entries[0]?.quantity).toBe(21);
  });

  it('does not cache empty extractions and works via module helpers', () => {
    clearExtractionCache();
    setCachedExtraction('empty input', {
      entries: [],
      missing: ['quantity'],
      followUpQuestion: 'How much?',
      detectedLanguage: 'en',
      transcript: 'empty input',
    });
    expect(getExtractionCacheSize()).toBe(0);

    setCachedExtraction('500 litres diesel', makeSampleExtraction(500));
    expect(getExtractionCacheSize()).toBe(1);
    expect(getCachedExtraction('500 litres diesel')?.entries[0]?.quantity).toBe(
      500,
    );
    clearExtractionCache();
  });
});

describe('Server /api/intake repeat caching & Gemini-free demo scenarios', () => {
  let baseUrl = '';
  let closeServer: (() => Promise<void>) | null = null;
  const mockExtractor = vi.fn<GeminiRawExtractor>(async () =>
    JSON.stringify({
      entries: [
        { source: 'diesel', quantity: 650, unit: 'litres', basis: 'estimated' },
        {
          source: 'grid_electricity',
          quantity: 14500,
          unit: 'kWh',
          basis: 'estimated',
        },
      ],
      missing: [],
      followUpQuestion: '',
      detectedLanguage: 'hi',
      transcript: 'Is mahine 650 litre diesel aur 14500 unit bijli',
    }),
  );

  beforeAll(async () => {
    const app = createApiApp({
      intakeExtractor: mockExtractor,
      intakeRateLimit: { windowMs: 60_000, maxRequests: 20 },
    });
    await new Promise<void>((resolve) => {
      const server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}`;
        closeServer = () =>
          new Promise<void>((res, rej) =>
            server.close((err) => (err ? rej(err) : res())),
          );
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (closeServer) await closeServer();
  });

  it('serves repeated text extractions from the 20-entry cache without calling Gemini again', async () => {
    const payload = {
      mode: 'text',
      text: 'Is mahine 650 litre diesel aur 14500 unit bijli',
    };

    const r1 = await fetch(`${baseUrl}/api/intake`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    expect(r1.status).toBe(200);

    const r2 = await fetch(`${baseUrl}/api/intake`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'text',
        text: '  is mahine   650 litre diesel aur 14500 unit bijli ',
      }),
    });
    expect(r2.status).toBe(200);
    const data2 = (await r2.json()) as IntakeExtractionResponse;
    expect(data2.entries).toHaveLength(2);
    expect(mockExtractor).toHaveBeenCalledTimes(1);
  });

  it('evaluates all three demo scenarios deterministically without Gemini', () => {
    expect(DEMO_SCENARIOS.map((s) => s.id)).toEqual([
      'dyeing_unit',
      'foundry',
      'bakery',
    ]);

    for (const demo of DEMO_SCENARIOS) {
      const calc = calculateEmissions(demo.entries);
      expect(calc.totalKgCo2e).toBeGreaterThan(0);
      const recs = getRecommendedMeasures(calc);
      expect(recs.length).toBeGreaterThan(0);
    }
  });
});
