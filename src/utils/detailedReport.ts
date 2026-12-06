import { getMeasureById } from '../advisor/library.ts';
import type { CalculationResult } from '../engine/types.ts';
import type { EvaluatedScenario } from '../planner/types.ts';

export type PreparedForOption = 'bank' | 'government' | 'buyer' | 'other';

export type EffortLevel = 'low' | 'medium' | 'high';

export interface DetailedReportFormValues {
  businessName: string;
  ownerName: string;
  location: string;
  industry: string;
  udyamNumber: string;
  reportingPeriod: string;
  preparedFor: PreparedForOption;
}

const REPORT_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates a short, human-readable random report code (e.g. GA-7K4M-92).
 */
export function generateReportId(): string {
  const randomBytes = new Uint8Array(6);
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.getRandomValues === 'function'
  ) {
    crypto.getRandomValues(randomBytes);
  } else {
    for (let i = 0; i < randomBytes.length; i += 1) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const chars = Array.from(
    randomBytes,
    (b) => REPORT_ID_ALPHABET[b % REPORT_ID_ALPHABET.length],
  );
  return `GA-${chars.slice(0, 4).join('')}-${chars.slice(4, 6).join('')}`;
}

/**
 * Sanitizes a segment for use in a cross-platform PDF/CSV filename.
 */
export function sanitizeFilenamePart(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]+/gu, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
  return cleaned || fallback;
}

/**
 * Builds the exact PDF filename: GreenAwaaz_Report_<business>_<period>.pdf
 */
export function buildDetailedReportFilename(
  businessName: string,
  period: string,
  ext: 'pdf' | 'csv' = 'pdf',
): string {
  const biz = sanitizeFilenamePart(businessName, 'Business');
  const per = sanitizeFilenamePart(period, 'Period');
  return `GreenAwaaz_Report_${biz}_${per}.${ext}`;
}

/**
 * Deterministically assigns Low / Medium / High effort level for a reduction plan action.
 */
export function deriveEffortLevel(scenario: EvaluatedScenario): EffortLevel {
  if (scenario.measureId) {
    const measure = getMeasureById(scenario.measureId);
    if (measure) {
      if (measure.effort === 'Low') return 'low';
      if (measure.effort === 'High') return 'high';
      return 'medium';
    }
  }
  if (scenario.type === 'solar') {
    return 'high';
  }
  if (scenario.type === 'fuelSwitch') {
    return 'medium';
  }
  const pct = scenario.details.percentReduction ?? 0;
  if (pct <= 10) return 'low';
  if (pct <= 20) return 'medium';
  return 'high';
}

/**
 * Resolves the exact integer "% cut" for a reduction plan row.
 * Always returns the exact stored slider integer when present so the Detailed Report
 * preview and PDF match the What-If slider identically (e.g. 20% stays 20%, never 19%).
 */
export function resolveScenarioCutPercent(
  scenario: EvaluatedScenario,
  baseline: CalculationResult,
): number {
  if (
    typeof scenario.details.percentReduction === 'number' &&
    Number.isFinite(scenario.details.percentReduction)
  ) {
    return Math.round(scenario.details.percentReduction);
  }
  const sourceKg =
    baseline.bySource.find((s) => s.source === scenario.targetSource)?.kgCo2e ??
    0;
  if (sourceKg <= 0) return 0;
  return Math.round((Math.max(0, scenario.emissionsAvoidedKg) / sourceKg) * 100);
}

/**
 * Captures each A4 preview page element with html2canvas-pro (preserving Noto Sans Devanagari
 * shaping and CSS colors) and writes a multi-page A4 PDF in the browser via jsPDF.
 */
export async function exportReportPagesToPdf(
  pageElements: readonly HTMLElement[],
  filename: string,
): Promise<void> {
  if (pageElements.length === 0) {
    throw new Error('No report pages available to export.');
  }

  // Ensure Noto Sans Devanagari and Nunito web fonts are loaded before rasterizing
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import('html2canvas-pro'),
    import('jspdf'),
  ]);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidthMm = 210;
  const pageHeightMm = 297;

  for (let i = 0; i < pageElements.length; i += 1) {
    const el = pageElements[i];
    const canvas = await html2canvas(el, {
      scale: 2,
      backgroundColor: '#FFFFFF',
      useCORS: true,
      logging: false,
      width: 794,
      height: 1123,
      windowWidth: 1024,
      onclone: (clonedDoc) => {
        const wrappers = clonedDoc.querySelectorAll<HTMLElement>(
          '[data-a4-scale-wrapper="true"]',
        );
        wrappers.forEach((w) => {
          w.style.transform = 'none';
          w.style.width = '794px';
          w.style.height = '1123px';
        });
        const frames = clonedDoc.querySelectorAll<HTMLElement>(
          '[data-a4-frame="true"]',
        );
        frames.forEach((f) => {
          f.style.height = '1123px';
          f.style.width = '794px';
          f.style.overflow = 'visible';
        });
      },
    });

    const imgData = canvas.toDataURL('image/png');
    if (i > 0) {
      pdf.addPage('a4', 'portrait');
    }
    pdf.addImage(imgData, 'PNG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
  }

  pdf.save(filename);
}
