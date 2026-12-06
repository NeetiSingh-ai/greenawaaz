import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiApp } from '../../../server.ts';
import { VETTED_MEASURES } from '../../advisor/library.ts';
import type { ValidationFieldError } from '../../engine/types.ts';
import {
  buildBilingualError,
  buildScenarioSummaryFromTemplate,
  formatNumber,
  formatTemplate,
  localizeErrorKey,
  localizeValidationError,
  TRANSLATIONS,
  type ServerErrorKey,
} from '../translations.ts';

/**
 * Pure technical unit symbols that intentionally stay in Latin script in Hindi mode.
 */
const ALLOWED_LATIN_ONLY_HINDI_SYMBOLS = new Set([
  'CO₂e',
  'CO₂',
  'kg CO₂e',
  'kWh',
  'kg',
  'kWp',
  'SCM',
  'MWh',
  'MB',
  'LPG',
  'PNG',
]);

/**
 * Allowed technical symbols and factor-citation source names that may appear
 * inside Hindi sentences alongside Devanagari explanatory words.
 */
const ALLOWED_LATIN_TOKENS_IN_HINDI_TEXT: readonly RegExp[] = [
  /CEA CO2 Baseline Database v20\.0/g,
  /India GHG Program/g,
  /IPCC 2006/g,
  /CEA v20\.0/g,
  /\b(?:CO2e|CO2|kWh|kg|kWp|SCM|MWh|MB|LPG|PNG|VFD|LED|HT|DISCOM|CGD|IPCC|CEA|GHG|MSME)\b/g,
  /CO₂e|CO₂/g,
];

const DEVANAGARI_RE = /[\u0900-\u097F]/;
const DEVANAGARI_DIGITS_RE = /[\u0966-\u096F]/;
const LATIN_WORD_RE = /[A-Za-z]{2,}/g;
const UNRESOLVED_PLACEHOLDER_RE = /\{[a-zA-Z0-9_]+\}/;

/**
 * Sample template values used to render every i18n template in both EN and HI.
 */
const SAMPLE_PLACEHOLDER_VALUES: Record<
  'en' | 'hi',
  Record<string, string | number>
> = {
  en: {
    row: 1,
    index: 1,
    count: 52,
    max: 50,
    source: 'LPG',
    oldSource: 'Coal',
    newSource: 'Piped natural gas (PNG)',
    unit: 'kg',
    percent: '15.5',
    tonnes: '12.45',
    kg: '253.73',
    kwh: '1,200',
    seconds: '1.4',
    items: '650 litres diesel',
    summary: 'Grid electricity 86%',
    name: 'Textile dyeing unit',
    title: 'Rooftop solar (1,200 kWh)',
    label: 'Old fuel quantity',
    quantity: '18',
    prefix: 'Row 1: ',
    field: 'Electricity price',
    amount: '21,600',
  },
  hi: {
    row: 1,
    index: 1,
    count: 52,
    max: 50,
    source: 'एलपीजी (LPG)',
    oldSource: 'कोयला',
    newSource: 'पाइप्ड गैस (PNG)',
    unit: 'kg',
    percent: '15.5',
    tonnes: '12.45',
    kg: '253.73',
    kwh: '1,200',
    seconds: '1.4',
    items: '650 लीटर डीज़ल',
    summary: 'ग्रिड बिजली 86%',
    name: 'कपड़ा रंगाई इकाई',
    title: 'रूफ़टॉप सोलर (1,200 kWh)',
    label: 'पुराने ईंधन की मात्रा',
    quantity: '18',
    prefix: 'पंक्ति 1: ',
    field: 'बिजली दर',
    amount: '21,600',
  },
};

function flattenStrings(
  obj: unknown,
  prefix = '',
): Array<{ key: string; value: string }> {
  if (typeof obj === 'string') {
    return [{ key: prefix, value: obj }];
  }
  if (obj && typeof obj === 'object') {
    const out: Array<{ key: string; value: string }> = [];
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const nextKey = prefix ? `${prefix}.${k}` : k;
      out.push(...flattenStrings(v, nextKey));
    }
    return out;
  }
  return [];
}

function stripAllowedLatinTokens(text: string): string {
  let cleaned = text;
  for (const pattern of ALLOWED_LATIN_TOKENS_IN_HINDI_TEXT) {
    cleaned = cleaned.replace(pattern, ' ');
  }
  return cleaned;
}

describe('Hindi & English i18n completeness and quality', () => {
  const enEntries = flattenStrings(TRANSLATIONS.en);
  const hiEntries = flattenStrings(TRANSLATIONS.hi);
  const enMap = new Map(enEntries.map((e) => [e.key, e.value]));
  const hiMap = new Map(hiEntries.map((e) => [e.key, e.value]));

  it('has identical string key sets in English and Hindi with no missing or empty keys', () => {
    expect(enEntries.length).toBeGreaterThan(100);

    const missingInHi: string[] = [];
    const extraInHi: string[] = [];
    const emptyStrings: string[] = [];

    for (const [key, val] of enMap) {
      if (!hiMap.has(key)) {
        missingInHi.push(key);
      }
      if (val.trim().length === 0) {
        emptyStrings.push(`en.${key}`);
      }
    }

    for (const [key, val] of hiMap) {
      if (!enMap.has(key)) {
        extraInHi.push(key);
      }
      if (val.trim().length === 0) {
        emptyStrings.push(`hi.${key}`);
      }
    }

    expect(missingInHi).toEqual([]);
    expect(extraInHi).toEqual([]);
    expect(emptyStrings).toEqual([]);
  });

  it('renders every string key in both EN and HI with no Latin-only Hindi strings or leftover English words', () => {
    const unresolvedErrors: string[] = [];
    const latinOnlyHindi: string[] = [];
    const leftoverEnglishInHindi: string[] = [];
    const devanagariDigitViolations: string[] = [];

    for (const [key, enTemplate] of enMap) {
      const hiTemplate = hiMap.get(key);
      expect(hiTemplate, `Missing Hindi translation for key "${key}"`).toBeTypeOf(
        'string',
      );
      if (hiTemplate === undefined) continue;

      const renderedEn = formatTemplate(enTemplate, SAMPLE_PLACEHOLDER_VALUES.en);
      const renderedHi = formatTemplate(hiTemplate, SAMPLE_PLACEHOLDER_VALUES.hi);

      if (UNRESOLVED_PLACEHOLDER_RE.test(renderedEn)) {
        unresolvedErrors.push(`en.${key}: ${renderedEn}`);
      }
      if (UNRESOLVED_PLACEHOLDER_RE.test(renderedHi)) {
        unresolvedErrors.push(`hi.${key}: ${renderedHi}`);
      }

      if (DEVANAGARI_DIGITS_RE.test(renderedHi)) {
        devanagariDigitViolations.push(`hi.${key}: ${renderedHi}`);
      }

      const trimmedHi = renderedHi.trim();
      if (ALLOWED_LATIN_ONLY_HINDI_SYMBOLS.has(trimmedHi)) {
        continue;
      }

      // Every non-symbol Hindi string must contain Devanagari characters (never Latin-only)
      if (!DEVANAGARI_RE.test(trimmedHi)) {
        latinOnlyHindi.push(`hi.${key}: "${renderedHi}"`);
      }

      // After stripping allowed technical symbols and factor source citations,
      // no English words should remain in Hindi UI strings.
      const stripped = stripAllowedLatinTokens(trimmedHi);
      const strayWords = stripped.match(LATIN_WORD_RE);
      if (strayWords && strayWords.length > 0) {
        leftoverEnglishInHindi.push(
          `hi.${key}: [${strayWords.join(', ')}] in "${renderedHi}"`,
        );
      }
    }

    expect(unresolvedErrors).toEqual([]);
    expect(latinOnlyHindi).toEqual([]);
    expect(leftoverEnglishInHindi).toEqual([]);
    expect(devanagariDigitViolations).toEqual([]);
  });

  it('has complete Hindi translations for every vetted advisor measure', () => {
    for (const measure of VETTED_MEASURES) {
      const fields = [
        ['title', measure.title],
        ['whatToDo', measure.whatToDo],
        ['caution', measure.caution],
        ['appliesWhen.description', measure.appliesWhen.description],
      ] as const;

      for (const [fieldName, text] of fields) {
        expect(
          text.en.trim().length,
          `${measure.id}.${fieldName}.en should be non-empty`,
        ).toBeGreaterThan(0);
        expect(
          text.hi.trim().length,
          `${measure.id}.${fieldName}.hi should be non-empty`,
        ).toBeGreaterThan(0);
        expect(
          DEVANAGARI_RE.test(text.hi),
          `${measure.id}.${fieldName}.hi must contain Devanagari`,
        ).toBe(true);
        expect(
          DEVANAGARI_DIGITS_RE.test(text.hi),
          `${measure.id}.${fieldName}.hi must use normal ASCII digits`,
        ).toBe(false);

        const stray = stripAllowedLatinTokens(text.hi).match(LATIN_WORD_RE);
        expect(
          stray ?? [],
          `${measure.id}.${fieldName}.hi should not contain English words`,
        ).toEqual([]);
      }
    }
  });

  it('formats numbers with normal ASCII digits in both English and Hindi', () => {
    const formattedHi = formatNumber(14500.75, 'hi', 2);
    expect(DEVANAGARI_DIGITS_RE.test(formattedHi)).toBe(false);
    expect(formattedHi).toContain('14,500.75');
  });

  it('builds localized scenario summaries from i18n templates in both languages', () => {
    const enSummary = buildScenarioSummaryFromTemplate(
      {
        targetSource: 'lpg',
        emissionsAvoidedKg: 253.73,
        percentOfCurrentTotal: 0.9,
        requiresAudit: true,
        hasNeedsReviewFactor: true,
      },
      'en',
    );
    const hiSummary = buildScenarioSummaryFromTemplate(
      {
        targetSource: 'lpg',
        emissionsAvoidedKg: 253.73,
        percentOfCurrentTotal: 0.9,
        requiresAudit: true,
        hasNeedsReviewFactor: true,
      },
      'hi',
    );

    expect(enSummary).toContain('LPG');
    expect(enSummary).toContain('253.73');
    expect(enSummary).toContain('0.9%');
    expect(enSummary).toContain('energy auditor');

    expect(DEVANAGARI_RE.test(hiSummary)).toBe(true);
    expect(hiSummary).toContain('253.73');
    expect(hiSummary).toContain('0.9%');
    expect(hiSummary).toContain('CO₂ (कार्बन)');
    expect(DEVANAGARI_DIGITS_RE.test(hiSummary)).toBe(false);
    expect(stripAllowedLatinTokens(hiSummary).match(LATIN_WORD_RE) ?? []).toEqual(
      [],
    );
  });

  it('localizes every ServerErrorKey and Stage 1 ValidationFieldError code cleanly in Hindi', () => {
    const allErrorKeys = Object.keys(
      TRANSLATIONS.en.serverErrors,
    ) as ServerErrorKey[];

    for (const key of allErrorKeys) {
      const bilingual = buildBilingualError(key, {
        row: 1,
        count: 55,
        max: 50,
        source: 'unknown_fuel',
        unit: 'litres',
        seconds: 12,
        priceFieldKey: 'electricityPrice',
      });

      expect(bilingual.errorLocalized.en.trim().length).toBeGreaterThan(0);
      expect(bilingual.errorLocalized.hi.trim().length).toBeGreaterThan(0);
      expect(DEVANAGARI_RE.test(bilingual.errorLocalized.hi)).toBe(true);
      expect(UNRESOLVED_PLACEHOLDER_RE.test(bilingual.errorLocalized.hi)).toBe(
        false,
      );
      expect(
        stripAllowedLatinTokens(bilingual.errorLocalized.hi).match(
          LATIN_WORD_RE,
        ) ?? [],
      ).toEqual([]);
    }

    const validationCodes: ValidationFieldError['code'][] = [
      'INVALID_PAYLOAD',
      'EMPTY_ENTRIES',
      'TOO_MANY_ENTRIES',
      'INVALID_ENTRY',
      'UNKNOWN_SOURCE',
      'UNKNOWN_UNIT',
      'UNIT_MISMATCH',
      'NON_NUMERIC_QUANTITY',
      'NEGATIVE_QUANTITY',
      'ABSURD_QUANTITY',
      'INVALID_BASIS',
      'INVALID_LABEL',
    ];

    for (const code of validationCodes) {
      const hiText = localizeValidationError(
        {
          code,
          index: 0,
          field: 'quantity',
          message: 'English fallback should never leak',
          details: {
            count: 55,
            max: 50,
            source: 'diesel',
            unit: 'litres',
            expectedUnit: 'litres',
          },
        },
        'hi',
      );
      expect(DEVANAGARI_RE.test(hiText)).toBe(true);
      expect(hiText).not.toContain('English fallback');
      expect(stripAllowedLatinTokens(hiText).match(LATIN_WORD_RE) ?? []).toEqual(
        [],
      );
    }

    // Also verify scenarioIndex prefixing
    const prefixedHi = localizeErrorKey('PLANNER_PERCENT_MAX', 'hi', {
      scenarioIndex: 2,
    });
    expect(prefixedHi).toContain('कदम 2:');
    expect(DEVANAGARI_RE.test(prefixedHi)).toBe(true);
  });
});

describe('Server API bilingual error & Hindi fallback responses', () => {
  let baseUrl = '';
  let closeServer: (() => Promise<void>) | null = null;

  beforeAll(async () => {
    const app = createApiApp({
      explainCaller: async () => {
        throw new Error('AI unavailable in unit test');
      },
    });
    const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
    closeServer = () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
  });

  afterAll(async () => {
    if (closeServer) {
      await closeServer();
    }
  });

  it('returns bilingual errorLocalized.en and errorLocalized.hi on /api/calculate validation error', async () => {
    const res = await fetch(`${baseUrl}/api/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entries: [
          {
            source: 'diesel',
            quantity: -50,
            unit: 'litres',
            basis: 'measured',
          },
        ],
      }),
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as {
      errorKey?: string;
      errorLocalized?: { en: string; hi: string };
    };
    expect(body.errorKey).toBe('NEGATIVE_QUANTITY');
    expect(body.errorLocalized?.en).toBeTruthy();
    expect(body.errorLocalized?.hi).toBeTruthy();
    expect(DEVANAGARI_RE.test(body.errorLocalized?.hi ?? '')).toBe(true);
  });

  it('returns bilingual errorLocalized on /api/planner/evaluate validation error', async () => {
    const res = await fetch(`${baseUrl}/api/planner/evaluate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        entries: [
          {
            source: 'grid_electricity',
            quantity: 10000,
            unit: 'kWh',
            basis: 'measured',
          },
        ],
        scenario: {
          type: 'percentReduction',
          source: 'grid_electricity',
          percentReduction: 150,
        },
      }),
    });
    expect(res.status).toBe(400);
    const body = (await res.json()) as {
      errorKey?: string;
      errorLocalized?: { en: string; hi: string };
    };
    expect(body.errorKey).toBe('PLANNER_PERCENT_MAX');
    expect(DEVANAGARI_RE.test(body.errorLocalized?.hi ?? '')).toBe(true);
    expect(
      stripAllowedLatinTokens(body.errorLocalized?.hi ?? '').match(
        LATIN_WORD_RE,
      ) ?? [],
    ).toEqual([]);
  });

  it('returns Hindi fallback summary on /api/explain when language is hi and Gemini is unavailable', async () => {
    const res = await fetch(`${baseUrl}/api/explain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'scenario',
        language: 'hi',
        targetSource: 'lpg',
        emissionsAvoidedKg: 253.73,
        percentOfCurrentTotal: 0.9,
        requiresAudit: true,
        hasNeedsReviewFactor: true,
      }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      explanation: string;
      usedFallback: boolean;
    };
    expect(DEVANAGARI_RE.test(body.explanation)).toBe(true);
    expect(body.explanation).toContain('253.73');
    expect(body.explanation).not.toContain('Based on your own assumptions');
  });
});
