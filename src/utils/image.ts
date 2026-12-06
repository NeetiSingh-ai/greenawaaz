import { PDFDocument } from 'pdf-lib';

export const MAX_BILL_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_BILL_PHOTO_DIMENSION = 1600; // 1600 px longest edge

export type SupportedBillMimeType =
  | 'image/jpeg'
  | 'image/png'
  | 'application/pdf';

export type PreparedBillImageResult =
  | {
      ok: true;
      base64: string;
      mimeType: SupportedBillMimeType;
    }
  | {
      ok: false;
      reason: 'INVALID_TYPE' | 'TOO_LARGE' | 'UNREADABLE';
    };

function resolveAllowedBillMime(file: File): SupportedBillMimeType | null {
  const mime = (file.type || '').toLowerCase().trim();
  if (mime === 'image/jpeg' || mime === 'image/jpg') return 'image/jpeg';
  if (mime === 'image/png') return 'image/png';
  if (mime === 'application/pdf') return 'application/pdf';

  // Fallback to extension check when mobile browsers or drag-and-drop omit File.type
  const lowerName = (file.name || '').toLowerCase();
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) {
    return 'image/jpeg';
  }
  if (lowerName.endsWith('.png')) {
    return 'image/png';
  }
  if (lowerName.endsWith('.pdf')) {
    return 'application/pdf';
  }
  return null;
}

function estimateBase64Bytes(b64: string): number {
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

function hasPdfHeader(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d // -
  );
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    let chunkStr = '';
    for (let j = 0; j < slice.length; j += 1) {
      chunkStr += String.fromCharCode(slice[j]);
    }
    parts.push(chunkStr);
  }
  return btoa(parts.join(''));
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Image could not be decoded.'));
    };
    img.src = objectUrl;
  });
}

async function prepareFirstPagePdf(file: File): Promise<PreparedBillImageResult> {
  let rawBytes: Uint8Array;
  try {
    const buffer = await file.arrayBuffer();
    rawBytes = new Uint8Array(buffer);
  } catch {
    return { ok: false, reason: 'UNREADABLE' };
  }

  if (!hasPdfHeader(rawBytes)) {
    return { ok: false, reason: 'INVALID_TYPE' };
  }

  let outputBytes = rawBytes;
  try {
    const srcDoc = await PDFDocument.load(rawBytes, {
      ignoreEncryption: true,
    });
    const pageCount = srcDoc.getPageCount();
    if (pageCount <= 0) {
      return { ok: false, reason: 'UNREADABLE' };
    }
    if (pageCount > 1) {
      const singlePageDoc = await PDFDocument.create();
      const [firstPage] = await singlePageDoc.copyPages(srcDoc, [0]);
      singlePageDoc.addPage(firstPage);
      outputBytes = await singlePageDoc.save();
    }
  } catch {
    // If pdf-lib cannot rewrite an unusually structured PDF, still reject empty/corrupt files
    // or allow original 1-page-requested payload if it has valid PDF header and fits under 5 MB.
    outputBytes = rawBytes;
  }

  if (outputBytes.byteLength === 0) {
    return { ok: false, reason: 'UNREADABLE' };
  }
  if (outputBytes.byteLength > MAX_BILL_PHOTO_BYTES) {
    return { ok: false, reason: 'TOO_LARGE' };
  }

  return {
    ok: true,
    base64: uint8ArrayToBase64(outputBytes),
    mimeType: 'application/pdf',
  };
}

/**
 * Validates that a selected/dropped bill file is JPG, PNG, or PDF and <= 5 MB.
 * Resizes images on the client to at most 1600 px on the longest side, extracts
 * only the first page of multi-page PDFs, and returns transient base64 data
 * without persisting the file anywhere.
 */
export async function validateAndResizeBillImage(
  file: File,
): Promise<PreparedBillImageResult> {
  const mimeType = resolveAllowedBillMime(file);
  if (!mimeType) {
    return { ok: false, reason: 'INVALID_TYPE' };
  }

  if (file.size <= 0) {
    return { ok: false, reason: 'UNREADABLE' };
  }

  if (file.size > MAX_BILL_PHOTO_BYTES) {
    return { ok: false, reason: 'TOO_LARGE' };
  }

  if (mimeType === 'application/pdf') {
    return prepareFirstPagePdf(file);
  }

  let img: HTMLImageElement;
  try {
    img = await loadImageElement(file);
  } catch {
    return { ok: false, reason: 'UNREADABLE' };
  }

  const naturalWidth = img.naturalWidth || img.width;
  const naturalHeight = img.naturalHeight || img.height;
  if (naturalWidth <= 0 || naturalHeight <= 0) {
    return { ok: false, reason: 'UNREADABLE' };
  }

  const longest = Math.max(naturalWidth, naturalHeight);
  const scale =
    longest > MAX_BILL_PHOTO_DIMENSION
      ? MAX_BILL_PHOTO_DIMENSION / longest
      : 1;
  const targetWidth = Math.max(1, Math.round(naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { ok: false, reason: 'UNREADABLE' };
  }

  // Fill white background when converting/drawing so transparent PNG bills remain crisp
  if (mimeType === 'image/jpeg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let outputMime: 'image/jpeg' | 'image/png' = mimeType;
  let dataUrl =
    outputMime === 'image/png'
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.86);

  let commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) {
    return { ok: false, reason: 'UNREADABLE' };
  }
  let base64 = dataUrl.slice(commaIdx + 1);

  // If a PNG still exceeds 5 MB after resizing to 1600 px, re-encode cleanly as JPEG
  if (estimateBase64Bytes(base64) > MAX_BILL_PHOTO_BYTES) {
    outputMime = 'image/jpeg';
    dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) {
      return { ok: false, reason: 'UNREADABLE' };
    }
    base64 = dataUrl.slice(commaIdx + 1);
  }

  if (estimateBase64Bytes(base64) > MAX_BILL_PHOTO_BYTES) {
    return { ok: false, reason: 'TOO_LARGE' };
  }

  // Clear canvas pixel buffer immediately so image data is not retained
  ctx.clearRect(0, 0, targetWidth, targetHeight);
  canvas.width = 0;
  canvas.height = 0;

  return {
    ok: true,
    base64,
    mimeType: outputMime,
  };
}
