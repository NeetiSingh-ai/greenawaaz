import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiApp } from '../../../server.ts';

let baseUrl = '';
let closeServer: (() => Promise<void>) | null = null;

beforeAll(async () => {
  const app = createApiApp();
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
  if (closeServer) {
    await closeServer();
  }
});

describe('Express API server (/api/calculate)', () => {
  it('returns deterministic emissions output for a valid request', async () => {
    const res = await fetch(`${baseUrl}/api/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entries: [
          { source: 'grid_electricity', quantity: 1000, unit: 'kWh', basis: 'measured' },
          { source: 'coal', quantity: 2000, unit: 'kg', basis: 'estimated' },
        ],
      }),
    });

    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.totalKgCo2e).toBe(4527);
    expect(data.totalTonnesCo2e).toBe(4.527);
    expect(data.bySource[0].source).toBe('coal');
    expect(data.bySource[1].source).toBe('grid_electricity');
    expect(data.hasNeedsReviewFactor).toBe(true);
  });

  it('rejects negative quantities, absurd values, unknown sources, mismatched units, and >50 entries with HTTP 400', async () => {
    const invalidPayloads = [
      { entries: [{ source: 'diesel', quantity: -1, unit: 'litres', basis: 'measured' }] },
      { entries: [{ source: 'diesel', quantity: 100_000_001, unit: 'litres', basis: 'measured' }] },
      { entries: [{ source: 'hydrogen', quantity: 10, unit: 'kg', basis: 'measured' }] },
      { entries: [{ source: 'diesel', quantity: 10, unit: 'kWh', basis: 'measured' }] },
      { entries: [{ source: 'diesel', quantity: 'abc', unit: 'litres', basis: 'measured' }] },
      {
        entries: Array.from({ length: 51 }, () => ({
          source: 'diesel',
          quantity: 1,
          unit: 'litres',
          basis: 'measured',
        })),
      },
    ];

    for (const payload of invalidPayloads) {
      const res = await fetch(`${baseUrl}/api/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(typeof body.error).toBe('string');
      expect(Array.isArray(body.fieldErrors)).toBe(true);
    }
  });

  it('handles malformed JSON gracefully with HTTP 400', async () => {
    const res = await fetch(`${baseUrl}/api/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not-valid-json',
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain('Invalid JSON');
  });
});
