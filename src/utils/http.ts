/**
 * Safari-safe HTTP JSON parsing and error stack utilities.
 *
 * In Safari/WebKit, `response.json()` throws an opaque
 * `SyntaxError: The string did not match the expected pattern.` whenever a
 * response body is empty or non-JSON (for example an HTML gateway error page).
 * Reading `response.text()` first and parsing inside try/catch gives a clear
 * error message while preserving HTTP status, error name, and stack info.
 */

export function getFirstStackLine(err: unknown): string {
  if (!(err instanceof Error) || typeof err.stack !== 'string') {
    return '';
  }
  const lines = err.stack
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return '';
  if (lines.length > 1 && err.name && lines[0].startsWith(err.name)) {
    return lines[1];
  }
  return lines[0];
}

export type SafeJsonParseResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      status: number;
      errorName: string;
      errorMessage: string;
      stackLine: string;
    };

export async function safeParseJsonResponse<T>(
  response: Response,
): Promise<SafeJsonParseResult<T>> {
  let rawText = '';
  try {
    rawText = await response.text();
  } catch (err) {
    const e = err instanceof Error ? err : new Error(String(err));
    return {
      ok: false,
      status: response.status,
      errorName: e.name || 'Error',
      errorMessage: `Could not read response body (HTTP ${response.status}): ${e.message}`,
      stackLine: getFirstStackLine(e),
    };
  }

  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      ok: false,
      status: response.status,
      errorName: 'EmptyResponseError',
      errorMessage: `Server returned an empty response (HTTP ${response.status}).`,
      stackLine: '',
    };
  }

  try {
    return {
      ok: true,
      data: JSON.parse(trimmed) as T,
    };
  } catch (err) {
    const e = err instanceof Error ? err : new Error(String(err));
    const preview = trimmed.replace(/\s+/g, ' ').slice(0, 140);
    return {
      ok: false,
      status: response.status,
      errorName: e.name || 'SyntaxError',
      errorMessage: `Expected JSON response (HTTP ${response.status}), received: ${preview}`,
      stackLine: getFirstStackLine(e),
    };
  }
}
