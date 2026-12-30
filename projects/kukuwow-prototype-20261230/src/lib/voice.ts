/** 第五階段語音：Web Speech API STT/TTS + Whisper 相容端點降級（不支援時白話提示）。 */
export interface SpeechResultLike { results: ArrayLike<ArrayLike<{ transcript: string }>>; resultIndex?: number }
export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechResultLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}
type SpeechCtor = new () => SpeechRecognitionLike;

export function getSpeechRecognitionCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
}

export function listVoices(): { name: string; lang: string; uri?: string }[] {
  if (!isSpeechSynthesisSupported()) return [];
  return window.speechSynthesis.getVoices().map((v) => ({ name: v.name, lang: v.lang, uri: v.voiceURI }));
}

export type VoiceRole = 'male' | 'female' | 'sprite' | 'cat' | 'dog' | 'pet';
export interface VoiceParams { rate: number; pitch: number; prefer: 'male' | 'female' | 'cute'; matchLang: string }

export function voiceParamsFor(role: VoiceRole, lang: 'zh' | 'en', customVoice?: string): VoiceParams {
  const matchLang = lang === 'zh' ? 'zh-TW' : 'en-US';
  if (role === 'male') return { rate: 0.95, pitch: 0.82, prefer: 'male', matchLang };
  if (role === 'female') return { rate: 1.0, pitch: 1.22, prefer: 'female', matchLang };
  if (role === 'sprite') return { rate: 1.16, pitch: 1.62, prefer: 'cute', matchLang };
  if (role === 'cat') return { rate: 1.18, pitch: 1.55, prefer: 'cute', matchLang };
  if (role === 'dog') return { rate: 0.95, pitch: 0.72, prefer: 'male', matchLang };
  if (customVoice === 'deep') return { rate: 0.9, pitch: 0.7, prefer: 'male', matchLang };
  if (customVoice === 'cheerful') return { rate: 1.15, pitch: 1.35, prefer: 'female', matchLang };
  if (customVoice === 'calm') return { rate: 0.9, pitch: 1.0, prefer: 'female', matchLang };
  if (customVoice === 'playful') return { rate: 1.12, pitch: 1.45, prefer: 'cute', matchLang };
  if (customVoice === 'warm') return { rate: 0.98, pitch: 1.18, prefer: 'female', matchLang };
  return { rate: 1.0, pitch: 1.1, prefer: 'female', matchLang };
}

const FEMALE_HINTS = ['female', 'xiaoxiao', 'hsiaoyu', 'hanhan', 'meijia', 'yating', 'ting', 'samantha', 'sara', 'zira', '女'];
const MALE_HINTS = ['male', 'yunxi', 'yunjian', 'kangkang', 'zhiwei', 'david', 'alex', 'george', '男'];

export function pickVoice(role: VoiceRole, lang: 'zh' | 'en', customVoice?: string): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const p = voiceParamsFor(role, lang, customVoice);
  const langMatch = voices.filter((v) => v.lang.toLowerCase().startsWith(lang === 'zh' ? 'zh' : 'en'));
  const pool = langMatch.length ? langMatch : voices;
  const preferZhTw = lang === 'zh' ? pool.filter((v) => /zh[-_]tw/i.test(v.lang)) : pool;
  const candidates = preferZhTw.length ? preferZhTw : pool;
  const hint = p.prefer === 'male' ? MALE_HINTS : FEMALE_HINTS;
  const byHint = candidates.find((v) => hint.some((h) => v.name.toLowerCase().includes(h)));
  return byHint || candidates[0] || voices[0];
}

export interface SpeakOptions {
  text: string;
  lang: 'zh' | 'en';
  role: VoiceRole;
  customVoice?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onBoundary?: () => void;
}

export function speakText(opts: SpeakOptions): { cancel: () => void; used: boolean } {
  if (!isSpeechSynthesisSupported() || !opts.text.trim()) {
    opts.onEnd?.();
    return { cancel: () => {}, used: false };
  }
  try {
    window.speechSynthesis.cancel();
    const u = new window.SpeechSynthesisUtterance(opts.text);
    const p = voiceParamsFor(opts.role, opts.lang, opts.customVoice);
    u.lang = p.matchLang;
    u.rate = p.rate;
    u.pitch = p.pitch;
    const v = pickVoice(opts.role, opts.lang, opts.customVoice);
    if (v) u.voice = v;
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      opts.onEnd?.();
    };
    u.onstart = () => opts.onStart?.();
    u.onboundary = () => opts.onBoundary?.();
    u.onend = end;
    u.onerror = end;
    window.speechSynthesis.speak(u);
    return { cancel: () => { try { window.speechSynthesis.cancel(); } catch { /* ignore */ } end(); }, used: true };
  } catch {
    opts.onEnd?.();
    return { cancel: () => {}, used: false };
  }
}

export function cancelSpeech(): void {
  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }
}

export function buildWhisperRequest(audio: Blob, apiKey: string, endpoint: string, lang: 'zh' | 'en', model = 'whisper-1'): { url: string; init: RequestInit } | { error: string } {
  const url = endpoint.trim();
  const key = apiKey.trim();
  if (!url || !key) return { error: 'whisper_not_configured' };
  if (!/^https?:\/\//.test(url)) return { error: 'whisper_bad_url' };
  const fd = new FormData();
  fd.append('file', audio, 'speech.webm');
  fd.append('model', model);
  fd.append('language', lang === 'zh' ? 'zh' : 'en');
  return { url, init: { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: fd } };
}

export async function transcribeViaWhisper(audio: Blob, apiKey: string, endpoint: string, lang: 'zh' | 'en', fetchImpl: typeof fetch = fetch): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const built = buildWhisperRequest(audio, apiKey, endpoint, lang);
  if ('error' in built) return { ok: false, error: built.error };
  try {
    const res = await fetchImpl(built.url, built.init);
    if (!res.ok) return { ok: false, error: `http_${res.status}` };
    const data = (await res.json()) as { text?: string };
    return data.text ? { ok: true, text: data.text.trim() } : { ok: false, error: 'empty' };
  } catch {
    return { ok: false, error: 'network' };
  }
}
