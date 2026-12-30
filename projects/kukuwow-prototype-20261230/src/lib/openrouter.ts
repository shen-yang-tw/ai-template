/**
 * OpenRouter OAuth PKCE 與 Chat Completions（純前端直連，平台不經手金鑰）。
 * 金鑰只由呼叫端存於 localStorage；此模組不 console.log 任何金鑰或請求標頭。
 */
import { KEYS } from './storage';

export const OPENROUTER_AUTH_URL = 'https://openrouter.ai/auth';
export const OPENROUTER_KEYS_URL = 'https://openrouter.ai/api/v1/auth/keys';
export const OPENROUTER_CHAT_URL = 'https://openrouter.ai/api/v1/chat/completions';
export const AUTO_MODEL = 'openrouter/auto';
export const PKCE_TTL_MS = 10 * 60 * 1000;
export const DEFAULT_KEY_LABEL = 'Kukuwow Home';
export const DEFAULT_KEY_LIMIT = '5';
export const DEFAULT_KEY_EXPIRATION = '30-days';

export interface PkceRecord {
  verifier: string;
  state: string;
  createdAt: number;
  callbackUrl: string;
}

export interface PkcePair {
  verifier: string;
  challenge: string;
  state: string;
}

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function randomToken(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

export async function createPkce(): Promise<PkcePair> {
  const verifier = randomToken(48); // 64 字元 base64url
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64Url(new Uint8Array(digest));
  const state = randomToken(24); // 32 字元 base64url
  return { verifier, challenge, state };
}

export function buildAuthUrl(
  challenge: string,
  state: string,
  callbackUrl: string,
  opts?: { keyLabel?: string; limit?: string; expiration?: string }
): string {
  const params = new URLSearchParams({
    callback_url: callbackUrl,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
    key_label: opts?.keyLabel ?? DEFAULT_KEY_LABEL,
    limit: opts?.limit ?? DEFAULT_KEY_LIMIT,
    expiration: opts?.expiration ?? DEFAULT_KEY_EXPIRATION,
  });
  return `${OPENROUTER_AUTH_URL}?${params.toString()}`;
}

export function savePkce(record: PkceRecord): void {
  try {
    window.localStorage.setItem(KEYS.pkce, JSON.stringify(record));
  } catch {
    /* ignore */
  }
}

export function loadPkce(nowMs: number = Date.now()): PkceRecord | null {
  try {
    const raw = window.localStorage.getItem(KEYS.pkce) ?? window.sessionStorage.getItem(KEYS.pkce);
    if (!raw) return null;
    const rec = JSON.parse(raw) as Partial<PkceRecord>;
    if (
      typeof rec.verifier !== 'string' ||
      typeof rec.state !== 'string' ||
      typeof rec.createdAt !== 'number' ||
      typeof rec.callbackUrl !== 'string'
    ) {
      clearPkce();
      return null;
    }
    if (nowMs - rec.createdAt > PKCE_TTL_MS || nowMs - rec.createdAt < -60_000) {
      clearPkce();
      return null;
    }
    return rec as PkceRecord;
  } catch {
    return null;
  }
}

export function clearPkce(): void {
  try {
    window.localStorage.removeItem(KEYS.pkce);
  } catch {
    /* ignore */
  }
  try {
    window.sessionStorage.removeItem(KEYS.pkce);
  } catch {
    /* ignore */
  }
}

export type ExchangeError = 'auth_failed' | 'network' | 'bad_response' | 'denied';

export async function exchangeCode(
  code: string,
  verifier: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: true; key: string } | { ok: false; error: ExchangeError }> {
  let res: Response;
  try {
    res = await fetchImpl(OPENROUTER_KEYS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
    });
  } catch {
    return { ok: false, error: 'network' };
  }
  if (!res.ok) {
    return { ok: false, error: res.status === 400 || res.status === 401 || res.status === 403 ? 'auth_failed' : 'network' };
  }
  try {
    const data = (await res.json()) as { key?: unknown };
    if (typeof data.key !== 'string' || !data.key.trim()) {
      return { ok: false, error: 'bad_response' };
    }
    return { ok: true, key: data.key.trim() };
  } catch {
    return { ok: false, error: 'bad_response' };
  }
}

export type ChatErrorKind = 'auth' | 'rate_limit' | 'timeout' | 'network' | 'server' | 'empty';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ChatResult {
  ok: boolean;
  text?: string;
  kind?: ChatErrorKind;
}

export async function runChatCompletion(opts: {
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  timeoutMs?: number;
  maxTokens?: number;
  fetchImpl?: typeof fetch;
}): Promise<ChatResult> {
  const timeoutMs = opts.timeoutMs ?? 25_000;
  const fetchImpl = opts.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(OPENROUTER_CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${opts.apiKey}`,
        'X-Title': 'Kukuwow Prototype',
      },
      body: JSON.stringify({
        model: opts.model,
        messages: opts.messages,
        max_tokens: opts.maxTokens ?? 300,
        temperature: 0.6,
      }),
      signal: controller.signal,
    });
    if (res.status === 401 || res.status === 403) return { ok: false, kind: 'auth' };
    if (res.status === 429) return { ok: false, kind: 'rate_limit' };
    if (res.status >= 500) return { ok: false, kind: 'server' };
    if (!res.ok) return { ok: false, kind: 'server' };
    let data: { choices?: Array<{ message?: { content?: unknown } }> };
    try {
      data = (await res.json()) as typeof data;
    } catch {
      return { ok: false, kind: 'empty' };
    }
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) return { ok: false, kind: 'empty' };
    return { ok: true, text: content.trim() };
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === 'AbortError') return { ok: false, kind: 'timeout' };
    return { ok: false, kind: 'network' };
  } finally {
    window.clearTimeout(timer);
  }
}
