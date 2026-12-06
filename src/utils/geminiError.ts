/**
 * Utilities for extracting and formatting Gemini API failure details
 * (HTTP status + error message) while guaranteeing that API keys and
 * authorization tokens are NEVER exposed in UI text, JSON responses, or logs.
 */

export interface GeminiTechnicalError {
  status: number | null;
  message: string;
}

const MAX_TECHNICAL_MESSAGE_LENGTH = 300;

function isValidHttpStatus(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 100 &&
    value <= 599
  );
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Redacts Google API keys (AIza...), query/header api-key values, Bearer tokens,
 * and an optional explicit secret string from arbitrary text.
 */
export function redactApiKeys(text: string, extraSecret?: string): string {
  if (!text) return '';
  let result = text;

  const trimmedSecret = extraSecret?.trim();
  if (trimmedSecret && trimmedSecret.length >= 6) {
    result = result.replace(
      new RegExp(escapeRegExp(trimmedSecret), 'g'),
      '[REDACTED]',
    );
    const encoded = encodeURIComponent(trimmedSecret);
    if (encoded !== trimmedSecret) {
      result = result.replace(
        new RegExp(escapeRegExp(encoded), 'g'),
        '[REDACTED]',
      );
    }
  }

  // Google API key format (AIza...)
  result = result.replace(/AIza[0-9A-Za-z_-]{16,}/g, '[REDACTED]');

  // URL query parameter ?key=... or &api_key=...
  result = result.replace(
    /([?&](?:api[_-]?key|key)=)[^&\s"'<>]+/gi,
    '$1[REDACTED]',
  );

  // Header or key-value assignments (x-goog-api-key: ..., api_key=...)
  result = result.replace(
    /((?:x-goog-api-key|api[_-]?key)\s*[:=]\s*["']?)[^\s"',}]+/gi,
    '$1[REDACTED]',
  );

  // Bearer tokens
  result = result.replace(
    /(Bearer\s+)[A-Za-z0-9._~+/-]+=*/gi,
    '$1[REDACTED]',
  );

  return result;
}

function tryParseEmbeddedJsonError(raw: string): {
  status: number | null;
  message: string | null;
} {
  const firstBrace = raw.indexOf('{');
  const lastBrace = raw.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) {
    return { status: null, message: null };
  }

  const candidate = raw.slice(firstBrace, lastBrace + 1);
  try {
    const parsed = JSON.parse(candidate) as Record<string, unknown>;
    const errNode =
      parsed.error && typeof parsed.error === 'object'
        ? (parsed.error as Record<string, unknown>)
        : parsed;

    const code = isValidHttpStatus(errNode.code)
      ? errNode.code
      : isValidHttpStatus(errNode.status)
        ? errNode.status
        : null;

    const statusLabel =
      typeof errNode.status === 'string' && errNode.status.trim().length > 0
        ? errNode.status.trim()
        : '';
    const msgText =
      typeof errNode.message === 'string' && errNode.message.trim().length > 0
        ? errNode.message.trim()
        : '';

    if (statusLabel && msgText) {
      const alreadyHasStatus = msgText
        .toLowerCase()
        .includes(statusLabel.toLowerCase());
      return {
        status: code,
        message: alreadyHasStatus ? msgText : `${statusLabel}: ${msgText}`,
      };
    }
    if (msgText) {
      return { status: code, message: msgText };
    }
    if (statusLabel) {
      return { status: code, message: statusLabel };
    }
    return { status: code, message: null };
  } catch {
    return { status: null, message: null };
  }
}

function extractStatusFromText(text: string): number | null {
  const labeled = text.match(
    /\b(?:http|status|code)\s*[:=]?\s*(4\d{2}|5\d{2})\b/i,
  );
  if (labeled) {
    const num = Number(labeled[1]);
    if (isValidHttpStatus(num)) return num;
  }

  const standalone = text.match(
    /\b(400|401|402|403|404|408|429|500|502|503|504)\b/,
  );
  if (standalone) {
    const num = Number(standalone[1]);
    if (isValidHttpStatus(num)) return num;
  }
  return null;
}

function normalizeAndCap(text: string): string {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= MAX_TECHNICAL_MESSAGE_LENGTH) {
    return collapsed;
  }
  return `${collapsed.slice(0, MAX_TECHNICAL_MESSAGE_LENGTH - 1).trim()}…`;
}

/**
 * Extracts HTTP status code and clean, redacted error message from an unknown
 * error thrown by `@google/genai` or `fetch`.
 */
export function extractGeminiErrorDetails(
  err: unknown,
  extraSecret?: string,
): GeminiTechnicalError {
  const errObj = err as {
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
    message?: unknown;
    response?: { status?: unknown };
  };

  let status: number | null = isValidHttpStatus(errObj?.status)
    ? errObj.status
    : isValidHttpStatus(errObj?.statusCode)
      ? errObj.statusCode
      : isValidHttpStatus(errObj?.response?.status)
        ? errObj.response.status
        : isValidHttpStatus(errObj?.code)
          ? errObj.code
          : null;

  const rawMessage =
    typeof errObj?.message === 'string' && errObj.message.trim().length > 0
      ? errObj.message.trim()
      : typeof err === 'string' && err.trim().length > 0
        ? err.trim()
        : String(err ?? 'Unknown error');

  const embedded = tryParseEmbeddedJsonError(rawMessage);
  if (status === null && embedded.status !== null) {
    status = embedded.status;
  }

  let message = embedded.message ?? rawMessage;

  if (status === null) {
    status = extractStatusFromText(rawMessage);
  }

  message = normalizeAndCap(redactApiKeys(message, extraSecret));
  return { status, message: message || 'Unknown error' };
}

/**
 * Formats an HTTP status and error message into a single compact line for
 * the "Technical details" display and console error logs.
 */
export function formatTechnicalErrorLine(
  status: number | null | undefined,
  message: string | null | undefined,
  extraSecret?: string,
): string {
  const safeMsg = normalizeAndCap(redactApiKeys(message ?? '', extraSecret));
  if (isValidHttpStatus(status)) {
    if (!safeMsg) {
      return `HTTP ${status}`;
    }
    const prefixRegex = new RegExp(`^HTTP\\s+${status}\\b`, 'i');
    if (prefixRegex.test(safeMsg)) {
      return safeMsg;
    }
    return `HTTP ${status} — ${safeMsg}`;
  }
  return safeMsg || 'Unknown error';
}

/**
 * Extracts a formatted, key-redacted technical error line from a client-side
 * Mission API call failure (`/api/intake`, `/api/intake-bill`, `/api/advisor-cuts`).
 */
export function extractClientApiFailureDetails(params: {
  responseStatus?: number | null;
  responseStatusText?: string;
  parsedData?: unknown;
  parseErrorMessage?: string;
  caughtError?: unknown;
}): string {
  if (params.caughtError !== undefined) {
    const details = extractGeminiErrorDetails(params.caughtError);
    return formatTechnicalErrorLine(details.status, details.message);
  }

  const dataObj =
    params.parsedData && typeof params.parsedData === 'object'
      ? (params.parsedData as Record<string, unknown>)
      : null;

  const debugObj =
    dataObj?.debug && typeof dataObj.debug === 'object'
      ? (dataObj.debug as Record<string, unknown>)
      : null;

  const geminiErrorObj =
    dataObj?.geminiError && typeof dataObj.geminiError === 'object'
      ? (dataObj.geminiError as Record<string, unknown>)
      : null;

  const nestedStatus = isValidHttpStatus(debugObj?.status)
    ? debugObj.status
    : isValidHttpStatus(geminiErrorObj?.status)
      ? geminiErrorObj.status
      : null;

  const nestedMessage =
    typeof debugObj?.message === 'string' && debugObj.message.trim().length > 0
      ? debugObj.message.trim()
      : typeof geminiErrorObj?.message === 'string' &&
          geminiErrorObj.message.trim().length > 0
        ? geminiErrorObj.message.trim()
        : null;

  const topLevelError =
    typeof dataObj?.error === 'string' && dataObj.error.trim().length > 0
      ? dataObj.error.trim()
      : null;

  const fallbackStatus =
    isValidHttpStatus(params.responseStatus) && params.responseStatus >= 400
      ? params.responseStatus
      : null;

  const rawMsg =
    nestedMessage ??
    topLevelError ??
    params.parseErrorMessage ??
    params.responseStatusText ??
    'Request failed';

  const parsed = extractGeminiErrorDetails({
    status: nestedStatus ?? fallbackStatus,
    message: rawMsg,
  });

  const finalStatus = nestedStatus ?? parsed.status ?? fallbackStatus;
  return formatTechnicalErrorLine(finalStatus, parsed.message);
}
