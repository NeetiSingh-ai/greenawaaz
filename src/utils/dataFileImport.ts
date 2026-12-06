import { roundTo } from '../engine/calculator.ts';
import { EMISSION_FACTORS, isSupportedSource } from '../engine/factors.ts';
import type {
  EmissionEntryInput,
  EmissionSourceId,
  EmissionUnit,
} from '../engine/types.ts';
import { MAX_ENTRIES, MAX_QUANTITY } from '../engine/validation.ts';
import { escapeCsvCell } from '../marketplace/engine.ts';
import {
  extractBillingMonthFromText,
  type DetectedMonthInfo,
} from '../mission/engine.ts';
import type { SampleBillKind } from './sampleBills.ts';

export const MAX_DATA_FILE_BYTES = 1 * 1024 * 1024; // 1 MB

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]+/;

/**
 * Printed values on the fictional canvas-generated sample bills.
 * Used ONLY when Gemini Vision is unavailable (offline fallback) so Bill Reader
 * displays "Offline mode, please check the numbers" and still lets the user confirm in Auditor.
 */
export const SAMPLE_BILL_OFFLINE_VALUES: Record<
  SampleBillKind,
  {
    source: EmissionSourceId;
    quantity: number;
    unit: EmissionUnit;
    billingMonth: string;
    amountInr: number;
    unitPriceInr: number;
  }
> = {
  electricity: {
    source: 'grid_electricity',
    quantity: 9000,
    unit: 'kWh',
    billingMonth: 'November 2026',
    amountInr: 82425,
    unitPriceInr: roundTo(82425 / 9000, 2),
  },
  diesel: {
    source: 'diesel',
    quantity: 650,
    unit: 'litres',
    billingMonth: 'November 2026',
    amountInr: 58500,
    unitPriceInr: 90,
  },
};

/**
 * Neutralizes/strips leading spreadsheet formula-injection characters (=, +, -, @, tab, CR)
 * on imported text fields while keeping normal plain text untouched.
 */
export function sanitizeImportedCell(raw: unknown): {
  value: string;
  hadFormulaPrefix: boolean;
} {
  const str = String(raw ?? '').trim();
  if (!str) {
    return { value: '', hadFormulaPrefix: false };
  }
  if (FORMULA_PREFIX_RE.test(str)) {
    return {
      value: str.replace(FORMULA_PREFIX_RE, '').trim(),
      hadFormulaPrefix: true,
    };
  }
  return { value: str, hadFormulaPrefix: false };
}

/**
 * Builds the downloadable sample CSV with columns: source, quantity, unit, month.
 * Every cell passes through the existing escapeCsvCell formula-injection guard.
 */
export function buildSampleUploadCsv(): string {
  const rows: ReadonlyArray<readonly (string | number)[]> = [
    ['source', 'quantity', 'unit', 'month'],
    ['grid_electricity', 9000, 'kWh', 'November 2026'],
    ['diesel', 650, 'litres', 'November 2026'],
  ];
  return (
    '\uFEFF' +
    rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n')
  );
}

const SOURCE_ALIASES: Record<string, EmissionSourceId> = {
  grid_electricity: 'grid_electricity',
  electricity: 'grid_electricity',
  power: 'grid_electricity',
  grid: 'grid_electricity',
  diesel: 'diesel',
  hsd: 'diesel',
  petrol: 'petrol',
  gasoline: 'petrol',
  coal: 'coal',
  lpg: 'lpg',
  piped_natural_gas: 'piped_natural_gas',
  png: 'piped_natural_gas',
  natural_gas: 'piped_natural_gas',
  piped_gas: 'piped_natural_gas',
};

function normalizeSource(raw: string): EmissionSourceId | null {
  const key = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (isSupportedSource(key)) return key;
  return SOURCE_ALIASES[key] ?? null;
}

function normalizeQuantityAndUnit(
  source: EmissionSourceId,
  rawQty: number,
  rawUnit: string,
): { quantity: number; unit: EmissionUnit } | null {
  if (!Number.isFinite(rawQty) || rawQty <= 0) return null;
  const canonical = EMISSION_FACTORS[source].inputUnit;
  const unitKey = rawUnit.trim().toLowerCase();

  let qty = rawQty;
  if (canonical === 'kWh') {
    if (unitKey === 'mwh') {
      qty = rawQty * 1000;
    } else if (
      unitKey !== '' &&
      unitKey !== 'kwh' &&
      unitKey !== 'unit' &&
      unitKey !== 'units'
    ) {
      return null;
    }
  } else if (canonical === 'litres') {
    if (
      unitKey !== '' &&
      unitKey !== 'l' &&
      unitKey !== 'litre' &&
      unitKey !== 'litres' &&
      unitKey !== 'liter' &&
      unitKey !== 'liters'
    ) {
      return null;
    }
  } else if (canonical === 'kg') {
    if (
      unitKey === 't' ||
      unitKey === 'ton' ||
      unitKey === 'tons' ||
      unitKey === 'tonne' ||
      unitKey === 'tonnes'
    ) {
      qty = rawQty * 1000;
    } else if (
      unitKey === 'cylinder' ||
      unitKey === 'cylinders'
    ) {
      if (source !== 'lpg') return null;
      qty = rawQty * 19;
    } else if (
      unitKey !== '' &&
      unitKey !== 'kg' &&
      unitKey !== 'kgs' &&
      unitKey !== 'kilogram' &&
      unitKey !== 'kilograms'
    ) {
      return null;
    }
  } else if (canonical === 'SCM') {
    if (
      unitKey !== '' &&
      unitKey !== 'scm' &&
      unitKey !== 'm3' &&
      unitKey !== 'cubic_metres' &&
      unitKey !== 'cubic_meters'
    ) {
      return null;
    }
  }

  if (qty <= 0 || qty > MAX_QUANTITY) return null;
  return { quantity: roundTo(qty, 2), unit: canonical };
}

/**
 * Minimal RFC-4180 CSV parser supporting quoted commas and escaped double-quotes.
 */
function parseCsvRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') {
        i += 1;
      }
      row.push(cell);
      if (row.some((c) => c.trim() !== '')) {
        rows.push(row);
      }
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell);
  if (row.some((c) => c.trim() !== '')) {
    rows.push(row);
  }
  return rows;
}

export type DataFileParseResult =
  | {
      ok: true;
      entries: EmissionEntryInput[];
      detectedMonth: DetectedMonthInfo | null;
      sanitizedFormulaCells: number;
      skippedRows: number;
    }
  | {
      ok: false;
      errorCode: 'INVALID_FORMAT' | 'NO_VALID_ROWS' | 'TOO_MANY_ROWS';
    };

/**
 * Parses an uploaded CSV or JSON file (columns/keys: source, quantity, unit, month)
 * with formula-injection sanitization and strict deterministic unit validation.
 */
export function parseUploadedCsvOrJson(
  rawText: string,
  filename = '',
): DataFileParseResult {
  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    return { ok: false, errorCode: 'NO_VALID_ROWS' };
  }

  const looksJson =
    filename.toLowerCase().endsWith('.json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  const rawRecords: Array<{
    source: unknown;
    quantity: unknown;
    unit: unknown;
    month: unknown;
  }> = [];

  if (looksJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return { ok: false, errorCode: 'INVALID_FORMAT' };
    }

    const list = Array.isArray(parsed)
      ? parsed
      : parsed &&
          typeof parsed === 'object' &&
          Array.isArray((parsed as { entries?: unknown }).entries)
        ? (parsed as { entries: unknown[] }).entries
        : null;

    if (!list) {
      return { ok: false, errorCode: 'INVALID_FORMAT' };
    }

    for (const item of list) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const obj = item as Record<string, unknown>;
      rawRecords.push({
        source: obj.source,
        quantity: obj.quantity,
        unit: obj.unit,
        month: obj.month ?? obj.billingMonth ?? obj.billing_month ?? '',
      });
    }
  } else {
    const rows = parseCsvRows(trimmed);
    if (rows.length < 2) {
      return { ok: false, errorCode: 'INVALID_FORMAT' };
    }

    const headers = rows[0].map((h) =>
      sanitizeImportedCell(h).value.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
    );
    const sourceIdx = headers.findIndex(
      (h) => h === 'source' || h === 'fuel' || h === 'energy_source',
    );
    const qtyIdx = headers.findIndex(
      (h) => h === 'quantity' || h === 'amount' || h === 'qty' || h === 'value',
    );
    const unitIdx = headers.findIndex((h) => h === 'unit' || h === 'units');
    const monthIdx = headers.findIndex(
      (h) => h === 'month' || h === 'billing_month' || h === 'period',
    );

    if (sourceIdx === -1 || qtyIdx === -1) {
      return { ok: false, errorCode: 'INVALID_FORMAT' };
    }

    for (let i = 1; i < rows.length; i += 1) {
      const cells = rows[i];
      rawRecords.push({
        source: cells[sourceIdx] ?? '',
        quantity: cells[qtyIdx] ?? '',
        unit: unitIdx >= 0 ? (cells[unitIdx] ?? '') : '',
        month: monthIdx >= 0 ? (cells[monthIdx] ?? '') : '',
      });
    }
  }

  if (rawRecords.length > MAX_ENTRIES) {
    return { ok: false, errorCode: 'TOO_MANY_ROWS' };
  }

  const entries: EmissionEntryInput[] = [];
  let detectedMonth: DetectedMonthInfo | null = null;
  let sanitizedFormulaCells = 0;
  let skippedRows = 0;

  for (const rec of rawRecords) {
    const cleanSource = sanitizeImportedCell(rec.source);
    const cleanUnit = sanitizeImportedCell(rec.unit);
    const cleanMonth = sanitizeImportedCell(rec.month);

    if (cleanSource.hadFormulaPrefix) sanitizedFormulaCells += 1;
    if (cleanUnit.hadFormulaPrefix) sanitizedFormulaCells += 1;
    if (cleanMonth.hadFormulaPrefix) sanitizedFormulaCells += 1;

    // Numeric quantity: reject formula strings like "=1+1" explicitly (after flagging)
    let qtyNumber: number;
    if (typeof rec.quantity === 'number') {
      qtyNumber = rec.quantity;
    } else {
      const rawQtyStr = String(rec.quantity ?? '').trim();
      if (FORMULA_PREFIX_RE.test(rawQtyStr)) {
        sanitizedFormulaCells += 1;
        skippedRows += 1;
        continue;
      }
      qtyNumber = Number(rawQtyStr.replace(/,/g, ''));
    }

    const source = normalizeSource(cleanSource.value);
    if (!source) {
      skippedRows += 1;
      continue;
    }

    const normalized = normalizeQuantityAndUnit(
      source,
      qtyNumber,
      cleanUnit.value,
    );
    if (!normalized) {
      skippedRows += 1;
      continue;
    }

    if (!detectedMonth && cleanMonth.value) {
      detectedMonth = extractBillingMonthFromText(cleanMonth.value);
    }

    entries.push({
      source,
      quantity: normalized.quantity,
      unit: normalized.unit,
      basis: 'measured',
    });
  }

  if (entries.length === 0) {
    return { ok: false, errorCode: 'NO_VALID_ROWS' };
  }

  return {
    ok: true,
    entries,
    detectedMonth,
    sanitizedFormulaCells,
    skippedRows,
  };
}
