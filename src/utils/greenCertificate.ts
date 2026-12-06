import { roundTo } from '../engine/calculator.ts';
import { sanitizeFilenamePart } from './detailedReport.ts';

export interface GreenCertificateFormValues {
  businessName: string;
  ownerName: string;
  location: string;
  industry: string;
  udyamNumber: string;
  month: string;
}

export interface CertificateActionFigure {
  title: string;
  source: string;
  percentCut: number;
  kgSaved: number;
}

export interface CertificateFiguresPayload {
  businessName: string;
  month: string;
  baselineKgCo2e: number;
  baselineTonnesCo2e: number;
  plannedReductionKgCo2e: number;
  plannedReductionPercent: number;
  actions: readonly CertificateActionFigure[];
  monthlyRupeesSaved: number | null;
  greenPointsTotal: number;
  selfReportedPoints: number;
  documentAddedPoints: number;
  isDemoData: boolean;
}

/**
 * Generates a short human-readable certificate code, e.g. "GA-CERT-4K9M-2B".
 */
export function generateCertificateId(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const part1 = Array.from(bytes.slice(0, 4))
    .map((b) => chars[b % chars.length])
    .join('');
  const part2 = Array.from(bytes.slice(4, 6))
    .map((b) => chars[b % chars.length])
    .join('');
  return `GA-CERT-${part1}-${part2}`;
}

/**
 * Builds filename: GreenAwaaz_Certificate_<business>_<month>.pdf
 */
export function buildCertificateFilename(
  businessName: string,
  month: string,
): string {
  const biz = sanitizeFilenamePart(businessName, 'Business');
  const per = sanitizeFilenamePart(month, 'Period');
  return `GreenAwaaz_Certificate_${biz}_${per}.pdf`;
}

/**
 * Builds canonical deterministic JSON representing the certificate figures
 * so any modification to any figure produces a different SHA-256 fingerprint.
 */
export function serializeCertificateFigures(
  payload: CertificateFiguresPayload,
): string {
  const canonical = {
    businessName: payload.businessName.trim(),
    month: payload.month.trim(),
    baselineKgCo2e: roundTo(payload.baselineKgCo2e, 2),
    baselineTonnesCo2e: roundTo(payload.baselineTonnesCo2e, 4),
    plannedReductionKgCo2e: roundTo(payload.plannedReductionKgCo2e, 2),
    plannedReductionPercent: roundTo(payload.plannedReductionPercent, 2),
    actions: payload.actions.map((a) => ({
      title: a.title.trim(),
      source: a.source,
      percentCut: Math.round(a.percentCut),
      kgSaved: roundTo(a.kgSaved, 2),
    })),
    monthlyRupeesSaved:
      typeof payload.monthlyRupeesSaved === 'number' &&
      Number.isFinite(payload.monthlyRupeesSaved)
        ? roundTo(payload.monthlyRupeesSaved, 2)
        : null,
    greenPointsTotal: Math.round(payload.greenPointsTotal),
    selfReportedPoints: Math.round(payload.selfReportedPoints),
    documentAddedPoints: Math.round(payload.documentAddedPoints),
    isDemoData: Boolean(payload.isDemoData),
  };
  return JSON.stringify(canonical);
}

/**
 * Pure-JS FIPS 180-4 SHA-256 fallback used only when Web Crypto `crypto.subtle`
 * is unavailable (e.g. non-secure HTTP contexts). Produces identical output to
 * `crypto.subtle.digest('SHA-256', ...)`.
 */
function sha256FallbackHex(bytes: Uint8Array): string {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
    0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
    0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const w = new Uint32Array(64);
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
      const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

/**
 * Computes the first 12 hexadecimal characters (uppercase) of the SHA-256 hash
 * of the certificate figures using `crypto.subtle.digest('SHA-256', ...)`.
 */
export async function computeFiguresFingerprint(
  payload: CertificateFiguresPayload,
): Promise<string> {
  const serialized = serializeCertificateFigures(payload);
  const bytes = new TextEncoder().encode(serialized);

  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.subtle?.digest === 'function'
  ) {
    const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const fullHex = hashArray
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return fullHex.slice(0, 12).toUpperCase();
  }

  return sha256FallbackHex(bytes).slice(0, 12).toUpperCase();
}

export function buildCertificateSummaryText(input: {
  title: string;
  headline: string;
  certificateId: string;
  generatedDate: string;
  fingerprint: string;
  fingerprintNote: string;
  baselineLine: string;
  plannedCutLine: string;
  rupeesLine?: string;
  actionLines: readonly string[];
  pointsLine: string;
  evidenceLine: string;
  demoBanner?: string;
  disclaimer: string;
}): string {
  const lines: string[] = [];
  if (input.demoBanner) {
    lines.push(`[${input.demoBanner}]`);
  }
  lines.push(input.title);
  lines.push(input.headline);
  lines.push('');
  lines.push(input.baselineLine);
  lines.push(input.plannedCutLine);
  if (input.rupeesLine) {
    lines.push(input.rupeesLine);
  }
  if (input.actionLines.length > 0) {
    lines.push('');
    for (const row of input.actionLines) {
      lines.push(`- ${row}`);
    }
  }
  lines.push('');
  lines.push(input.pointsLine);
  lines.push(input.evidenceLine);
  lines.push('');
  lines.push(`ID: ${input.certificateId} | ${input.generatedDate}`);
  lines.push(`${input.fingerprint} — ${input.fingerprintNote}`);
  lines.push('');
  lines.push(input.disclaimer);
  return lines.join('\n');
}
