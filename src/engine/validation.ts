import { EMISSION_FACTORS, isSupportedSource, isSupportedUnit } from './factors.ts';
import type {
  DataBasis,
  EmissionEntryInput,
  ValidationFieldError,
  ValidationOutcome,
} from './types.ts';

export const MAX_ENTRIES = 50;
export const MAX_QUANTITY = 100_000_000;
export const MAX_LABEL_LENGTH = 80;

const VALID_BASIS_VALUES: readonly DataBasis[] = ['measured', 'estimated'] as const;

function isValidBasis(value: unknown): value is DataBasis {
  return (
    typeof value === 'string' &&
    (VALID_BASIS_VALUES as readonly string[]).includes(value)
  );
}

/**
 * Authoritative runtime validation for incoming calculation requests.
 * Runs on the server (and can be unit-tested directly) — never trusts browser data.
 */
export function validateCalculationPayload(payload: unknown): ValidationOutcome {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return {
      ok: false,
      error: 'Request body must be a JSON object containing an "entries" list.',
      fieldErrors: [
        {
          field: 'entries',
          code: 'INVALID_PAYLOAD',
          message: 'Request body must be a JSON object containing an "entries" list.',
        },
      ],
    };
  }

  const rawEntries = (payload as Record<string, unknown>).entries;

  if (!Array.isArray(rawEntries)) {
    return {
      ok: false,
      error: 'The "entries" field must be an array.',
      fieldErrors: [
        {
          field: 'entries',
          code: 'INVALID_PAYLOAD',
          message: 'The "entries" field must be an array.',
        },
      ],
    };
  }

  if (rawEntries.length === 0) {
    return {
      ok: false,
      error: 'Please provide at least one energy or fuel entry.',
      fieldErrors: [
        {
          field: 'entries',
          code: 'EMPTY_ENTRIES',
          message: 'Please provide at least one energy or fuel entry.',
        },
      ],
    };
  }

  if (rawEntries.length > MAX_ENTRIES) {
    return {
      ok: false,
      error: `Too many entries (${rawEntries.length}). Maximum allowed is ${MAX_ENTRIES}.`,
      fieldErrors: [
        {
          field: 'entries',
          code: 'TOO_MANY_ENTRIES',
          message: `Too many entries (${rawEntries.length}). Maximum allowed is ${MAX_ENTRIES}.`,
          details: { count: rawEntries.length, max: MAX_ENTRIES },
        },
      ],
    };
  }

  const fieldErrors: ValidationFieldError[] = [];
  const sanitizedEntries: EmissionEntryInput[] = [];

  for (let i = 0; i < rawEntries.length; i++) {
    const raw = rawEntries[i];

    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      fieldErrors.push({
        index: i,
        field: `entries[${i}]`,
        code: 'INVALID_ENTRY',
        message: `Row ${i + 1} must be an object with source, quantity, unit, and basis.`,
      });
      continue;
    }

    const record = raw as Record<string, unknown>;
    let rowValid = true;

    // 1. Source check (prototype-safe via hasOwnProperty inside isSupportedSource)
    if (!isSupportedSource(record.source)) {
      rowValid = false;
      fieldErrors.push({
        index: i,
        field: 'source',
        code: 'UNKNOWN_SOURCE',
        message: `Row ${i + 1}: Unsupported energy source "${String(record.source ?? '')}".`,
        details: { row: i + 1, source: String(record.source ?? '') },
      });
    }

    // 2. Unit check & source-unit compatibility
    if (!isSupportedUnit(record.unit)) {
      rowValid = false;
      fieldErrors.push({
        index: i,
        field: 'unit',
        code: 'UNKNOWN_UNIT',
        message: `Row ${i + 1}: Unsupported unit "${String(record.unit ?? '')}".`,
        details: { row: i + 1, unit: String(record.unit ?? '') },
      });
    } else if (isSupportedSource(record.source)) {
      const expectedUnit = EMISSION_FACTORS[record.source].inputUnit;
      if (record.unit !== expectedUnit) {
        rowValid = false;
        fieldErrors.push({
          index: i,
          field: 'unit',
          code: 'UNIT_MISMATCH',
          message: `Row ${i + 1}: Source "${record.source}" requires unit "${expectedUnit}", received "${record.unit}".`,
          details: {
            row: i + 1,
            expectedUnit,
            receivedUnit: record.unit,
          },
        });
      }
    }

    // 3. Quantity check: must be a finite number in [0, 100_000_000]
    const qty = record.quantity;
    if (typeof qty !== 'number' || !Number.isFinite(qty)) {
      rowValid = false;
      fieldErrors.push({
        index: i,
        field: 'quantity',
        code: 'NON_NUMERIC_QUANTITY',
        message: `Row ${i + 1}: Quantity must be a valid finite number.`,
        details: { row: i + 1 },
      });
    } else if (qty < 0) {
      rowValid = false;
      fieldErrors.push({
        index: i,
        field: 'quantity',
        code: 'NEGATIVE_QUANTITY',
        message: `Row ${i + 1}: Quantity cannot be negative.`,
        details: { row: i + 1, quantity: qty },
      });
    } else if (qty > MAX_QUANTITY) {
      rowValid = false;
      fieldErrors.push({
        index: i,
        field: 'quantity',
        code: 'ABSURD_QUANTITY',
        message: `Row ${i + 1}: Quantity exceeds the maximum allowed limit of ${MAX_QUANTITY.toLocaleString('en-US')}.`,
        details: { row: i + 1, max: MAX_QUANTITY },
      });
    }

    // 4. Basis check
    if (!isValidBasis(record.basis)) {
      rowValid = false;
      fieldErrors.push({
        index: i,
        field: 'basis',
        code: 'INVALID_BASIS',
        message: `Row ${i + 1}: Basis must be either "measured" or "estimated".`,
        details: { row: i + 1 },
      });
    }

    // 5. Optional label check
    let cleanLabel: string | undefined;
    if (record.label !== undefined && record.label !== null && record.label !== '') {
      if (typeof record.label !== 'string') {
        rowValid = false;
        fieldErrors.push({
          index: i,
          field: 'label',
          code: 'INVALID_LABEL',
          message: `Row ${i + 1}: Note/label must be plain text.`,
          details: { row: i + 1 },
        });
      } else {
        const trimmed = record.label.trim();
        if (trimmed.length > MAX_LABEL_LENGTH) {
          rowValid = false;
          fieldErrors.push({
            index: i,
            field: 'label',
            code: 'INVALID_LABEL',
            message: `Row ${i + 1}: Note/label must be ${MAX_LABEL_LENGTH} characters or fewer.`,
            details: { row: i + 1, max: MAX_LABEL_LENGTH },
          });
        } else if (trimmed.length > 0) {
          cleanLabel = trimmed;
        }
      }
    }

    if (rowValid) {
      const validEntry: EmissionEntryInput = {
        source: record.source as EmissionEntryInput['source'],
        quantity: record.quantity as number,
        unit: record.unit as EmissionEntryInput['unit'],
        basis: record.basis as DataBasis,
      };
      if (cleanLabel !== undefined) {
        validEntry.label = cleanLabel;
      }
      sanitizedEntries.push(validEntry);
    }
  }

  if (fieldErrors.length > 0) {
    return {
      ok: false,
      error: fieldErrors[0].message,
      fieldErrors,
    };
  }

  return {
    ok: true,
    entries: sanitizedEntries,
  };
}
