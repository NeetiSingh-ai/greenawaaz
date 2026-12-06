import type { AddressInfo } from 'node:net';
import { PDFDocument } from 'pdf-lib';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApiApp } from '../../../server.ts';
import {
  SAMPLE_BILL_HEIGHT,
  SAMPLE_BILL_WIDTH,
  SAMPLE_DIESEL_INVOICE_DATA,
  SAMPLE_ELECTRICITY_BILL_DATA,
} from '../../utils/sampleBills.ts';
import {
  handleBillPhotoRequest,
  MAX_BILL_IMAGE_BYTES,
  parseAndValidateBillPhotoOutput,
  type GeminiBillPhotoExtractor,
} from '../billPhoto.ts';
import { MODEL } from '../intake.ts';

const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe('Bill photo extractor validation & deterministic unit conversion', () => {
  it('extracts electricity bill with confidences and never returns emissions', () => {
    const raw = JSON.stringify({
      readable: true,
      billType: { value: 'electricity', confidence: 'high' },
      quantity: { value: 14500, confidence: 'high' },
      unit: { value: 'kWh', confidence: 'high' },
      billingMonth: { value: 'Oct 2025', confidence: 'medium' },
      amountInr: { value: 130500, confidence: 'low' },
    });

    const outcome = parseAndValidateBillPhotoOutput(raw);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    expect(outcome.data).toEqual({
      billType: { value: 'electricity', confidence: 'high' },
      source: 'grid_electricity',
      quantity: { value: 14500, confidence: 'high' },
      unit: { value: 'kWh', confidence: 'high' },
      canonicalUnit: 'kWh',
      billingMonth: { value: 'Oct 2025', confidence: 'medium' },
      amountInr: { value: 130500, confidence: 'low' },
    });
  });

  it('converts coal tonnes to kg deterministically in code', () => {
    const raw = JSON.stringify({
      readable: true,
      billType: { value: 'coal', confidence: 'high' },
      quantity: { value: 18, confidence: 'high' },
      unit: { value: 'tonnes', confidence: 'medium' },
      billingMonth: { value: 'Nov 2025', confidence: 'high' },
      amountInr: { value: 216000, confidence: 'high' },
    });

    const outcome = parseAndValidateBillPhotoOutput(raw);
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    expect(outcome.data.source).toBe('coal');
    expect(outcome.data.quantity.value).toBe(18000);
    expect(outcome.data.canonicalUnit).toBe('kg');
    expect(outcome.data.convertedFrom).toEqual({
      quantity: 18,
      unit: 'tonnes',
    });
  });

  it('returns friendly BILL_PHOTO_UNREADABLE error when image is unreadable or invalid JSON', () => {
    const unreadable = parseAndValidateBillPhotoOutput(
      JSON.stringify({
        readable: false,
        billType: { value: '', confidence: 'low' },
        quantity: { value: null, confidence: 'low' },
        unit: { value: '', confidence: 'low' },
        billingMonth: { value: '', confidence: 'low' },
        amountInr: { value: null, confidence: 'low' },
      }),
    );
    expect(unreadable.ok).toBe(false);
    if (!unreadable.ok) {
      expect(unreadable.status).toBe(422);
      expect(unreadable.errorKey).toBe('BILL_PHOTO_UNREADABLE');
      expect(unreadable.errorLocalized.hi).toBeTruthy();
    }

    const badJson = parseAndValidateBillPhotoOutput('not json');
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) {
      expect(badJson.errorKey).toBe('BILL_PHOTO_UNREADABLE');
    }
  });

  it('rejects unsupported MIME types and images over 5 MB before calling Gemini', async () => {
    const spy = vi.fn<GeminiBillPhotoExtractor>();

    const badMime = await handleBillPhotoRequest(
      { imageBase64: TINY_PNG_BASE64, mimeType: 'image/webp' },
      spy,
    );
    expect(badMime.ok).toBe(false);
    if (!badMime.ok) {
      expect(badMime.status).toBe(400);
      expect(badMime.errorKey).toBe('BILL_PHOTO_UNSUPPORTED_FORMAT');
    }

    const hugeBase64 = 'A'.repeat(
      Math.ceil(((MAX_BILL_IMAGE_BYTES + 1024) * 4) / 3),
    );
    const tooLarge = await handleBillPhotoRequest(
      { imageBase64: hugeBase64, mimeType: 'image/jpeg' },
      spy,
    );
    expect(tooLarge.ok).toBe(false);
    if (!tooLarge.ok) {
      expect(tooLarge.status).toBe(413);
      expect(tooLarge.errorKey).toBe('BILL_PHOTO_TOO_LARGE');
    }

    expect(spy).not.toHaveBeenCalled();
  });

  it('propagates Gemini quota errors with shared MODEL constant in debug info', async () => {
    const failingExtractor: GeminiBillPhotoExtractor = async () => {
      const err = new Error('429 RESOURCE_EXHAUSTED');
      (err as { status?: number }).status = 429;
      throw err;
    };

    const outcome = await handleBillPhotoRequest(
      { imageBase64: TINY_PNG_BASE64, mimeType: 'image/png' },
      failingExtractor,
    );

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.status).toBe(429);
      expect(outcome.code).toBe('QUOTA_EXCEEDED');
      expect(outcome.debug?.model).toBe(MODEL);
    }
  });

  it('accepts a multi-page PDF and trims it strictly to page 1 before calling Gemini', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([400, 600]);
    doc.addPage([400, 600]);
    const multiPageBytes = await doc.save();
    const multiPageBase64 = Buffer.from(multiPageBytes).toString('base64');

    let receivedMimeType = '';
    let receivedBase64 = '';
    const pdfExtractor: GeminiBillPhotoExtractor = async ({
      imageBase64,
      mimeType,
    }) => {
      receivedMimeType = mimeType;
      receivedBase64 = imageBase64;
      return JSON.stringify({
        readable: true,
        billType: { value: 'electricity', confidence: 'high' },
        quantity: { value: 9000, confidence: 'high' },
        unit: { value: 'kWh', confidence: 'high' },
        billingMonth: { value: 'November 2026', confidence: 'high' },
        amountInr: { value: 82425, confidence: 'high' },
      });
    };

    const outcome = await handleBillPhotoRequest(
      { imageBase64: multiPageBase64, mimeType: 'application/pdf' },
      pdfExtractor,
    );

    expect(outcome.ok).toBe(true);
    expect(receivedMimeType).toBe('application/pdf');
    const trimmedDoc = await PDFDocument.load(
      Buffer.from(receivedBase64, 'base64'),
    );
    expect(trimmedDoc.getPageCount()).toBe(1);
  });

  it('rejects spoofed PDF or PNG payloads whose file bytes do not match their MIME type', async () => {
    const spy = vi.fn<GeminiBillPhotoExtractor>();
    const fakeBytesBase64 = Buffer.from('not a real pdf or png').toString(
      'base64',
    );

    const fakePdf = await handleBillPhotoRequest(
      { imageBase64: fakeBytesBase64, mimeType: 'application/pdf' },
      spy,
    );
    expect(fakePdf.ok).toBe(false);
    if (!fakePdf.ok) {
      expect(fakePdf.status).toBe(400);
      expect(fakePdf.errorKey).toBe('BILL_PHOTO_UNSUPPORTED_FORMAT');
    }

    const fakePng = await handleBillPhotoRequest(
      { imageBase64: fakeBytesBase64, mimeType: 'image/png' },
      spy,
    );
    expect(fakePng.ok).toBe(false);
    if (!fakePng.ok) {
      expect(fakePng.status).toBe(400);
      expect(fakePng.errorKey).toBe('BILL_PHOTO_UNSUPPORTED_FORMAT');
    }

    expect(spy).not.toHaveBeenCalled();
  });

  it('defines clearly fictional 900x1100 sample bill datasets with watermark', () => {
    expect(SAMPLE_BILL_WIDTH).toBe(900);
    expect(SAMPLE_BILL_HEIGHT).toBe(1100);

    expect(SAMPLE_ELECTRICITY_BILL_DATA.company).toBe(
      'SAMPLE POWER COMPANY LTD',
    );
    expect(SAMPLE_ELECTRICITY_BILL_DATA.consumer).toBe(
      'Sample Textiles Pvt Ltd',
    );
    expect(SAMPLE_ELECTRICITY_BILL_DATA.billingMonth).toBe('November 2026');
    expect(SAMPLE_ELECTRICITY_BILL_DATA.previousReading).toBe('118,400 kWh');
    expect(SAMPLE_ELECTRICITY_BILL_DATA.presentReading).toBe('127,400 kWh');
    expect(SAMPLE_ELECTRICITY_BILL_DATA.unitsConsumed).toBe('9,000 kWh');
    expect(SAMPLE_ELECTRICITY_BILL_DATA.energyChargesAmount).toBe('₹72,000');
    expect(SAMPLE_ELECTRICITY_BILL_DATA.fixedChargesAmount).toBe('₹6,500');
    expect(SAMPLE_ELECTRICITY_BILL_DATA.electricityDutyAmount).toBe('₹3,925');
    expect(SAMPLE_ELECTRICITY_BILL_DATA.totalPayable).toBe('₹82,425');
    expect(SAMPLE_ELECTRICITY_BILL_DATA.watermark).toBe(
      'SAMPLE – FOR TESTING ONLY',
    );

    expect(SAMPLE_DIESEL_INVOICE_DATA.company).toBe('SAMPLE FUEL STATION');
    expect(SAMPLE_DIESEL_INVOICE_DATA.customer).toBe('Sample Foundry Works');
    expect(SAMPLE_DIESEL_INVOICE_DATA.product).toBe('High Speed Diesel');
    expect(SAMPLE_DIESEL_INVOICE_DATA.quantity).toBe('650 litres');
    expect(SAMPLE_DIESEL_INVOICE_DATA.totalPayable).toBe('₹58,500');
    expect(SAMPLE_DIESEL_INVOICE_DATA.billingMonth).toBe('November 2026');
    expect(SAMPLE_DIESEL_INVOICE_DATA.watermark).toBe(
      'SAMPLE – FOR TESTING ONLY',
    );
  });
});

describe('POST /api/intake-bill HTTP route', () => {
  let baseUrl = '';
  let closeServer: (() => Promise<void>) | null = null;

  beforeAll(async () => {
    const app = createApiApp({
      billPhotoExtractor: async () =>
        JSON.stringify({
          readable: true,
          billType: { value: 'lpg', confidence: 'high' },
          quantity: { value: 600, confidence: 'medium' },
          unit: { value: 'kg', confidence: 'high' },
          billingMonth: { value: 'Sep 2025', confidence: 'low' },
          amountInr: { value: 54000, confidence: 'high' },
        }),
    });
    const server = await new Promise<ReturnType<typeof app.listen>>(
      (resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
      },
    );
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

  it('accepts a valid PNG bill photo and returns structured JSON with confidences', async () => {
    const res = await fetch(`${baseUrl}/api/intake-bill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: TINY_PNG_BASE64,
        mimeType: 'image/png',
        languageHint: 'hi',
      }),
    });
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      billType: { value: string; confidence: string };
      source: string;
      quantity: { value: number; confidence: string };
      billingMonth: { value: string; confidence: string };
      amountInr: { value: number; confidence: string };
    };
    expect(body.billType).toEqual({ value: 'lpg', confidence: 'high' });
    expect(body.source).toBe('lpg');
    expect(body.quantity).toEqual({ value: 600, confidence: 'medium' });
    expect(body.billingMonth).toEqual({ value: 'Sep 2025', confidence: 'low' });
    expect(body.amountInr).toEqual({ value: 54000, confidence: 'high' });
  });
});
