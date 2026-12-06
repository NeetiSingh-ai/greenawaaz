/**
 * Browser audio recording & WAV conversion utilities for GreenAwaaz Listener.
 *
 * - Picks MediaRecorder MIME types in strict cross-browser priority order:
 *   1. audio/webm;codecs=opus
 *   2. audio/mp4
 *   3. audio/ogg;codecs=opus
 * - Decodes recorded audio via AudioContext.decodeAudioData, resamples to
 *   mono 16 kHz 16-bit PCM, and wraps with a standard 44-byte RIFF/WAVE header.
 * - Provides safe Web Speech API (webkitSpeechRecognition, hi-IN) fallback helpers
 *   when Gemini audio intake is unavailable.
 */

export const TARGET_WAV_SAMPLE_RATE = 16_000;
export const MIN_RECORDING_DURATION_SECONDS = 0.5;

export const PREFERRED_RECORDER_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/mp4',
  'audio/ogg;codecs=opus',
] as const;

export function pickSupportedAudioMime(
  recorderCtor: { isTypeSupported?: (mime: string) => boolean } | undefined =
    typeof MediaRecorder !== 'undefined' ? MediaRecorder : undefined,
): string {
  if (!recorderCtor || typeof recorderCtor.isTypeSupported !== 'function') {
    return '';
  }
  for (const mime of PREFERRED_RECORDER_MIME_TYPES) {
    try {
      if (recorderCtor.isTypeSupported(mime)) {
        return mime;
      }
    } catch {
      // Ignore browser quirks for unsupported codec probes
    }
  }
  return '';
}

/**
 * Mixes arbitrary channel buffers down to mono and linearly resamples to
 * targetSampleRate (default 16 kHz).
 */
export function resampleToMono16k(
  channels: readonly Float32Array[],
  sourceSampleRate: number,
  targetSampleRate: number = TARGET_WAV_SAMPLE_RATE,
): Float32Array {
  if (
    channels.length === 0 ||
    !Number.isFinite(sourceSampleRate) ||
    sourceSampleRate <= 0 ||
    !Number.isFinite(targetSampleRate) ||
    targetSampleRate <= 0
  ) {
    return new Float32Array(0);
  }

  const inputLength = channels[0]?.length ?? 0;
  if (inputLength === 0) {
    return new Float32Array(0);
  }

  // Mix down to mono
  let mono: Float32Array;
  if (channels.length === 1) {
    mono = channels[0];
  } else {
    mono = new Float32Array(inputLength);
    const invChannels = 1 / channels.length;
    for (let i = 0; i < inputLength; i++) {
      let sum = 0;
      for (let ch = 0; ch < channels.length; ch++) {
        sum += channels[ch][i] ?? 0;
      }
      mono[i] = sum * invChannels;
    }
  }

  if (sourceSampleRate === targetSampleRate) {
    return mono.slice();
  }

  const ratio = sourceSampleRate / targetSampleRate;
  const outputLength = Math.max(1, Math.round(inputLength / ratio));
  const output = new Float32Array(outputLength);

  for (let i = 0; i < outputLength; i++) {
    const srcIndex = i * ratio;
    const idx0 = Math.floor(srcIndex);
    const idx1 = Math.min(idx0 + 1, inputLength - 1);
    const frac = srcIndex - idx0;
    output[i] = mono[idx0] * (1 - frac) + mono[idx1] * frac;
  }

  return output;
}

function writeAscii(view: DataView, offset: number, text: string): void {
  for (let i = 0; i < text.length; i++) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

/**
 * Wraps mono float PCM samples [-1, 1] into a standard 44-byte RIFF/WAVE
 * header + 16-bit signed little-endian PCM data buffer.
 */
export function encodePcm16Wav(
  monoSamples: Float32Array,
  sampleRate: number = TARGET_WAV_SAMPLE_RATE,
): ArrayBuffer {
  const numChannels = 1;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataByteLength = monoSamples.length * bytesPerSample;
  const totalByteLength = 44 + dataByteLength;

  const buffer = new ArrayBuffer(totalByteLength);
  const view = new DataView(buffer);

  // RIFF chunk descriptor
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, 'WAVE');

  // fmt sub-chunk (16 bytes for PCM)
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 = PCM)
  view.setUint16(22, numChannels, true); // NumChannels (1 = mono)
  view.setUint32(24, sampleRate, true); // SampleRate (16000)
  view.setUint32(28, byteRate, true); // ByteRate (32000)
  view.setUint16(32, blockAlign, true); // BlockAlign (2)
  view.setUint16(34, bitsPerSample, true); // BitsPerSample (16)

  // data sub-chunk
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < monoSamples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, monoSamples[i] ?? 0));
    const sampleInt16 =
      clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
    view.setInt16(offset, sampleInt16, true);
    offset += 2;
  }

  return buffer;
}

/**
 * Encodes an ArrayBuffer as raw base64 with NO `data:` prefix.
 */
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  if (bytes.length === 0) return '';

  // Node.js fallback (for unit tests)
  if (typeof btoa !== 'function') {
    return Buffer.from(bytes).toString('base64');
  }

  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    let binary = '';
    for (let j = 0; j < slice.length; j++) {
      binary += String.fromCharCode(slice[j]);
    }
    parts.push(binary);
  }
  return btoa(parts.join(''));
}

interface AudioContextLike {
  decodeAudioData: (
    audioData: ArrayBuffer,
    successCallback?: (decodedData: AudioBuffer) => void,
    errorCallback?: (error: unknown) => void,
  ) => Promise<AudioBuffer> | void;
  close?: () => Promise<void> | void;
}

function createAudioContext(): AudioContextLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: new () => AudioContextLike;
    webkitAudioContext?: new () => AudioContextLike;
  };
  const Ctor = win.AudioContext ?? win.webkitAudioContext;
  if (!Ctor) return null;
  return new Ctor();
}

function decodeAudioCompat(
  ctx: AudioContextLike,
  arrayBuffer: ArrayBuffer,
): Promise<AudioBuffer> {
  return new Promise((resolve, reject) => {
    try {
      const maybePromise = ctx.decodeAudioData(
        arrayBuffer,
        (decoded) => resolve(decoded),
        (err) => reject(err ?? new Error('Audio decode failed')),
      );
      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise.then(resolve, reject);
      }
    } catch (err) {
      reject(err);
    }
  });
}

export interface ConvertedWavAudio {
  base64: string;
  durationSeconds: number;
  mimeType: 'audio/wav';
  byteLength: number;
}

/**
 * Decodes a recorded browser audio Blob with AudioContext.decodeAudioData,
 * converts it to mono 16 kHz 16-bit PCM WAV, and returns raw base64 (no data: prefix).
 */
export async function convertAudioBlobToWavBase64(
  blob: Blob,
): Promise<ConvertedWavAudio> {
  const ctx = createAudioContext();
  if (!ctx) {
    throw new Error('AudioContext is not available in this browser.');
  }

  try {
    const rawBuffer = await blob.arrayBuffer();
    if (rawBuffer.byteLength === 0) {
      return {
        base64: '',
        durationSeconds: 0,
        mimeType: 'audio/wav',
        byteLength: 0,
      };
    }

    const decoded = await decodeAudioCompat(ctx, rawBuffer.slice(0));
    const channels: Float32Array[] = [];
    const numChannels = Math.max(1, decoded.numberOfChannels);
    for (let ch = 0; ch < numChannels; ch++) {
      channels.push(decoded.getChannelData(ch));
    }

    const mono16k = resampleToMono16k(
      channels,
      decoded.sampleRate,
      TARGET_WAV_SAMPLE_RATE,
    );
    const wavBuffer = encodePcm16Wav(mono16k, TARGET_WAV_SAMPLE_RATE);
    const base64 = arrayBufferToBase64(wavBuffer);

    return {
      base64,
      durationSeconds: decoded.duration,
      mimeType: 'audio/wav',
      byteLength: wavBuffer.byteLength,
    };
  } finally {
    try {
      await ctx.close?.();
    } catch {
      // Ignore close errors
    }
  }
}

interface BrowserSpeechRecognitionAlternative {
  transcript?: string;
}

interface BrowserSpeechRecognitionResult {
  isFinal?: boolean;
  0?: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  results?: ArrayLike<BrowserSpeechRecognitionResult>;
}

interface BrowserSpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognitionInstance;

export function getSpeechRecognitionConstructor(): BrowserSpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
    SpeechRecognition?: BrowserSpeechRecognitionCtor;
  };
  return win.webkitSpeechRecognition ?? win.SpeechRecognition ?? null;
}

export interface ParallelSpeechRecognitionHandle {
  stopAndGetTranscript: () => Promise<string>;
  abort: () => void;
}

/**
 * Starts browser speech recognition (default hi-IN) alongside MediaRecorder so
 * that if Gemini fails on a voice recording, the spoken transcript is already
 * captured without requiring the owner to repeat themselves.
 */
export function startParallelSpeechRecognition(
  lang: string = 'hi-IN',
): ParallelSpeechRecognitionHandle | null {
  const Ctor = getSpeechRecognitionConstructor();
  if (!Ctor) return null;

  try {
    const recognition = new Ctor();
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let latestTranscript = '';
    let ended = false;
    let endResolvers: Array<() => void> = [];

    const markEnded = () => {
      ended = true;
      const toCall = endResolvers;
      endResolvers = [];
      toCall.forEach((fn) => fn());
    };

    recognition.onresult = (event) => {
      if (!event?.results) return;
      const chunks: string[] = [];
      for (let i = 0; i < event.results.length; i++) {
        const piece = event.results[i]?.[0]?.transcript?.trim();
        if (piece) chunks.push(piece);
      }
      if (chunks.length > 0) {
        latestTranscript = chunks.join(' ').trim();
      }
    };

    recognition.onerror = () => {
      markEnded();
    };

    recognition.onend = () => {
      markEnded();
    };

    recognition.start();

    return {
      stopAndGetTranscript: () =>
        new Promise<string>((resolve) => {
          if (ended) {
            resolve(latestTranscript);
            return;
          }
          const timer = window.setTimeout(() => {
            try {
              recognition.abort();
            } catch {
              // Ignore abort errors
            }
            resolve(latestTranscript);
          }, 450);

          endResolvers.push(() => {
            window.clearTimeout(timer);
            resolve(latestTranscript);
          });

          try {
            recognition.stop();
          } catch {
            window.clearTimeout(timer);
            resolve(latestTranscript);
          }
        }),
      abort: () => {
        try {
          recognition.abort();
        } catch {
          // Ignore abort errors
        }
      },
    };
  } catch {
    return null;
  }
}

/**
 * Bounded one-shot browser speech recognition fallback (hi-IN) when Gemini fails
 * for a voice recording and parallel recognition did not capture text.
 */
export function tryOneShotSpeechRecognition(
  lang: string = 'hi-IN',
  timeoutMs: number = 4000,
): Promise<string> {
  const Ctor = getSpeechRecognitionConstructor();
  if (!Ctor) return Promise.resolve('');

  return new Promise<string>((resolve) => {
    let settled = false;
    let transcript = '';

    const finish = (value: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(value.trim());
    };

    let recognition: BrowserSpeechRecognitionInstance;
    try {
      recognition = new Ctor();
    } catch {
      resolve('');
      return;
    }

    const timer = window.setTimeout(() => {
      try {
        recognition.stop();
      } catch {
        // Ignore
      }
      finish(transcript);
    }, timeoutMs);

    recognition.lang = lang;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      if (!event?.results) return;
      const chunks: string[] = [];
      let hasFinal = false;
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = res?.[0]?.transcript?.trim();
        if (piece) chunks.push(piece);
        if (res?.isFinal) hasFinal = true;
      }
      if (chunks.length > 0) {
        transcript = chunks.join(' ').trim();
      }
      if (hasFinal && transcript) {
        finish(transcript);
      }
    };

    recognition.onerror = () => {
      finish(transcript);
    };

    recognition.onend = () => {
      finish(transcript);
    };

    try {
      recognition.start();
    } catch {
      finish('');
    }
  });
}
