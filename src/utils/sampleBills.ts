export type SampleBillKind = 'electricity' | 'diesel';

export const SAMPLE_BILL_WIDTH = 900;
export const SAMPLE_BILL_HEIGHT = 1100;

export interface GeneratedSampleBill {
  kind: SampleBillKind;
  filename: string;
  dataUrl: string;
  blob: Blob;
  width: number;
  height: number;
}

export const SAMPLE_ELECTRICITY_BILL_DATA = {
  company: 'SAMPLE POWER COMPANY LTD',
  documentTitle: 'MONTHLY ELECTRICITY STATEMENT',
  consumer: 'Sample Textiles Pvt Ltd',
  consumerCode: 'TEST-ELEC-0001 (Fictional)',
  billingMonth: 'November 2026',
  previousReading: '118,400 kWh',
  presentReading: '127,400 kWh',
  unitsConsumed: '9,000 kWh',
  energyChargesLabel: 'Energy charges (9,000 x ₹8.00)',
  energyChargesAmount: '₹72,000',
  fixedChargesAmount: '₹6,500',
  electricityDutyAmount: '₹3,925',
  totalPayable: '₹82,425',
  watermark: 'SAMPLE – FOR TESTING ONLY',
} as const;

export const SAMPLE_DIESEL_INVOICE_DATA = {
  company: 'SAMPLE FUEL STATION',
  documentTitle: 'FUEL SALE INVOICE',
  customer: 'Sample Foundry Works',
  invoiceNumber: 'TEST-DSL-0001 (Fictional)',
  billingMonth: 'November 2026',
  product: 'High Speed Diesel',
  quantity: '650 litres',
  rate: '₹90.00 / litre',
  lineSummary: '650 litres at ₹90.00',
  totalPayable: '₹58,500',
  watermark: 'SAMPLE – FOR TESTING ONLY',
} as const;

function drawDiagonalWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
): void {
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-Math.PI / 5);
  ctx.font = '800 54px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = 'rgba(180, 83, 9, 0.11)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, -230);
  ctx.fillText(text, 0, 0);
  ctx.fillText(text, 0, 230);
  ctx.restore();
}

function drawKeyValueRow(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: string,
  y: number,
  options?: { bold?: boolean; highlight?: boolean },
): void {
  const leftX = 72;
  const rightX = SAMPLE_BILL_WIDTH - 72;

  if (options?.highlight) {
    ctx.fillStyle = '#F3F4F6';
    ctx.fillRect(leftX - 16, y - 34, rightX - leftX + 32, 54);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = options?.bold ? '#111827' : '#374151';
  ctx.font = options?.bold
    ? '700 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    : '500 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(label, leftX, y);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#111827';
  ctx.font = options?.bold
    ? '800 26px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    : '700 23px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(value, rightX, y);
}

function drawDivider(ctx: CanvasRenderingContext2D, y: number): void {
  ctx.strokeStyle = '#D1D5DB';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(72, y);
  ctx.lineTo(SAMPLE_BILL_WIDTH - 72, y);
  ctx.stroke();
}

function renderElectricityBill(ctx: CanvasRenderingContext2D): void {
  const d = SAMPLE_ELECTRICITY_BILL_DATA;

  // Clean paper background & outer frame
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, SAMPLE_BILL_WIDTH, SAMPLE_BILL_HEIGHT);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, SAMPLE_BILL_WIDTH - 64, SAMPLE_BILL_HEIGHT - 64);

  // Neutral fictional header band (generic slate, does not imitate any utility)
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(32, 32, SAMPLE_BILL_WIDTH - 64, 140);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.font = '800 32px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(d.company, 72, 98);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`${d.documentTitle}  ·  FICTIONAL TEST DOCUMENT`, 72, 138);

  // Consumer & billing period block
  drawKeyValueRow(ctx, 'Consumer', d.consumer, 240, { bold: true });
  drawKeyValueRow(ctx, 'Account Ref', d.consumerCode, 290);
  drawKeyValueRow(ctx, 'Billing Month', d.billingMonth, 340, { bold: true });

  drawDivider(ctx, 376);

  // Meter readings section
  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('METER READING SUMMARY', 72, 424);

  drawKeyValueRow(ctx, 'Previous Reading', d.previousReading, 476);
  drawKeyValueRow(ctx, 'Present Reading', d.presentReading, 526);
  drawKeyValueRow(ctx, 'Units Consumed', d.unitsConsumed, 586, {
    bold: true,
    highlight: true,
  });

  drawDivider(ctx, 632);

  // Charges breakdown
  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('CHARGES BREAKDOWN', 72, 680);

  drawKeyValueRow(ctx, d.energyChargesLabel, d.energyChargesAmount, 734);
  drawKeyValueRow(ctx, 'Fixed Charges', d.fixedChargesAmount, 784);
  drawKeyValueRow(ctx, 'Electricity Duty', d.electricityDutyAmount, 834);

  drawDivider(ctx, 874);

  // Total payable box
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(56, 898, SAMPLE_BILL_WIDTH - 112, 82);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.font = '700 26px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('TOTAL PAYABLE', 80, 949);
  ctx.textAlign = 'right';
  ctx.font = '800 32px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(d.totalPayable, SAMPLE_BILL_WIDTH - 80, 951);

  // Footer disclaimer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '600 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    'Fictional sample bill generated for testing only. Not a real utility invoice.',
    SAMPLE_BILL_WIDTH / 2,
    1034,
  );

  // Large faint diagonal watermark
  drawDiagonalWatermark(ctx, SAMPLE_BILL_WIDTH, SAMPLE_BILL_HEIGHT, d.watermark);
}

function renderDieselInvoice(ctx: CanvasRenderingContext2D): void {
  const d = SAMPLE_DIESEL_INVOICE_DATA;

  // Clean paper background & outer frame
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, SAMPLE_BILL_WIDTH, SAMPLE_BILL_HEIGHT);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, SAMPLE_BILL_WIDTH - 64, SAMPLE_BILL_HEIGHT - 64);

  // Neutral fictional header band
  ctx.fillStyle = '#334155';
  ctx.fillRect(32, 32, SAMPLE_BILL_WIDTH - 64, 140);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.font = '800 34px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(d.company, 72, 98);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`${d.documentTitle}  ·  FICTIONAL TEST DOCUMENT`, 72, 138);

  // Customer & date details
  drawKeyValueRow(ctx, 'Customer', d.customer, 248, { bold: true });
  drawKeyValueRow(ctx, 'Invoice Ref', d.invoiceNumber, 302);
  drawKeyValueRow(ctx, 'Billing Month', d.billingMonth, 356, { bold: true });

  drawDivider(ctx, 400);

  // Fuel item details
  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('FUEL PURCHASE DETAILS', 72, 452);

  drawKeyValueRow(ctx, 'Fuel Type', d.product, 512, { bold: true });
  drawKeyValueRow(ctx, 'Quantity Supplied', d.quantity, 574, {
    bold: true,
    highlight: true,
  });
  drawKeyValueRow(ctx, 'Rate per Litre', d.rate, 636);
  drawKeyValueRow(ctx, 'Calculation', d.lineSummary, 694);

  drawDivider(ctx, 746);

  // Total box
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(56, 782, SAMPLE_BILL_WIDTH - 112, 86);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.font = '700 26px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('TOTAL AMOUNT', 80, 835);
  ctx.textAlign = 'right';
  ctx.font = '800 34px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(d.totalPayable, SAMPLE_BILL_WIDTH - 80, 837);

  // Footer disclaimer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748B';
  ctx.font = '600 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    'Fictional sample fuel invoice generated for testing only. Not a real receipt.',
    SAMPLE_BILL_WIDTH / 2,
    1024,
  );

  // Large faint diagonal watermark
  drawDiagonalWatermark(ctx, SAMPLE_BILL_WIDTH, SAMPLE_BILL_HEIGHT, d.watermark);
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not generate sample bill PNG.'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}

/**
 * Generates a clearly fictional 900x1100 PNG sample bill in the browser via HTML canvas.
 */
export async function generateSampleBillImage(
  kind: SampleBillKind,
): Promise<GeneratedSampleBill> {
  const canvas = document.createElement('canvas');
  canvas.width = SAMPLE_BILL_WIDTH;
  canvas.height = SAMPLE_BILL_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available.');
  }

  if (kind === 'electricity') {
    renderElectricityBill(ctx);
  } else {
    renderDieselInvoice(ctx);
  }

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await canvasToPngBlob(canvas);

  // Release canvas memory cleanly
  ctx.clearRect(0, 0, SAMPLE_BILL_WIDTH, SAMPLE_BILL_HEIGHT);
  canvas.width = 0;
  canvas.height = 0;

  return {
    kind,
    filename:
      kind === 'electricity'
        ? 'sample-electricity-bill-nov-2026.png'
        : 'sample-diesel-invoice-nov-2026.png',
    dataUrl,
    blob,
    width: SAMPLE_BILL_WIDTH,
    height: SAMPLE_BILL_HEIGHT,
  };
}
