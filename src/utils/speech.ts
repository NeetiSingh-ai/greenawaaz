/**
 * Browser Web Speech API helper (hi-IN / en-IN) for speaking follow-up questions
 * and one-line summaries aloud. Safely no-ops if unavailable.
 */

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech synthesis cancellation quirks
  }
}

export function speakAloud(
  text: string,
  language: 'hi' | 'en',
  onEnd?: () => void,
): boolean {
  if (!isSpeechSynthesisSupported()) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;

  try {
    window.speechSynthesis.cancel();

    const targetLocale = language === 'hi' ? 'hi-IN' : 'en-IN';
    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.lang = targetLocale;
    utterance.rate = 0.98;
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();
    const exactVoice = voices.find(
      (v) => v.lang.toLowerCase() === targetLocale.toLowerCase(),
    );
    const prefixVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith(language),
    );
    if (exactVoice) {
      utterance.voice = exactVoice;
    } else if (prefixVoice) {
      utterance.voice = prefixVoice;
    }

    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
