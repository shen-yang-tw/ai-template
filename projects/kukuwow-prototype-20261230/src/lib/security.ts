// security.ts — Stage 5 外部輸入清理、商品包驗證與錯誤白話對應（純函式）
// 工具鏈限定：僅使用可抹除的 TypeScript 語法，Node 24 可直接執行單元測試。

export interface PackageLike {
  id?: unknown;
  name?: unknown;
  icon?: unknown;
  type?: unknown;
  author?: unknown;
  version?: unknown;
  permissions?: unknown;
  description?: unknown;
  payload?: unknown;
}

export interface PackageValidation {
  ok: boolean;
  errors: string[];
}

export const PACKAGE_TYPES = [
  'prompt-pack',
  'theme',
  'widget-config',
  'character-preset',
  'plant-preset',
] as const;

export const PACKAGE_PERMISSIONS = ['read:own', 'write:own', 'ui:overlay'] as const;

const BUILTIN_ICONS = [
  'box',
  'sparkle',
  'leaf',
  'shirt',
  'paw',
  'star',
  'wrench',
  'palette',
  'home',
  'music',
] as const;

const PACKAGE_ID_RE = /^[a-z0-9][a-z0-9-]{2,39}$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;
const ICON_PATH_RE = /^assets\/[A-Za-z0-9_./-]+$/;
const UNSAFE_STRING_RE = /(?:javascript\s*:|data\s*:|vbscript\s*:|<script)/i;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * 把任何外部輸入轉為安全純文字：非字串回空字串、控制字元轉空白、
 * 壓縮空白、全形化 HTML 角括號、移除危險 scheme、截斷長度。
 */
export function sanitizeUntrusted(input: unknown, maxLen = 200): string {
  if (typeof input !== 'string') return '';
  const limit = Number.isFinite(maxLen) && maxLen > 0 ? Math.floor(maxLen) : 0;
  if (limit === 0) return '';
  let s = input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // HTML 角括號轉全形，避免任何標籤被當成 HTML 解析。
  s = s.replace(/</g, '＜').replace(/>/g, '＞');
  // 移除 javascript: / data: / vbscript: 樣式（大小寫不敏感）。
  s = s.replace(/(?:javascript|data|vbscript)\s*:/gi, '');
  s = s.replace(/`/g, '');
  s = s.replace(/\s+/g, ' ').trim();
  if (s.length > limit) s = s.slice(0, limit).trimEnd();
  return s;
}

function neutralizeWrappedText(text: string): string {
  return text
    .replace(/<\/UNTRUSTED_DATA>/gi, '<\\/UNTRUSTED_DATA>')
    .replace(/`/g, '')
    .replace(/(?:javascript|data|vbscript)\s*:/gi, '')
    .replace(/<script/gi, '＜script');
}

/**
 * 以明確的 UNTRUSTED_DATA 區塊包住外部資料，避免外部內容偽造區塊結束標籤。
 */
export function wrapUntrusted(label: string, data: unknown, maxLen = 200): string {
  const safeLabel = sanitizeUntrusted(label, 24);
  const limit = Number.isFinite(maxLen) && maxLen >= 0 ? Math.floor(maxLen) : 200;
  let safe: string;
  if (typeof data === 'string') {
    safe = sanitizeUntrusted(data, limit);
  } else if (data !== null && typeof data === 'object') {
    let json = '';
    try {
      json = JSON.stringify(data) ?? '';
    } catch {
      json = '[unserializable]';
    }
    if (json.length > limit * 4) json = json.slice(0, limit * 4);
    safe = neutralizeWrappedText(json);
  } else if (data === null || data === undefined) {
    safe = '';
  } else {
    safe = sanitizeUntrusted(String(data), limit);
  }
  safe = neutralizeWrappedText(safe);
  return `<UNTRUSTED_DATA label="${safeLabel}">${safe}</UNTRUSTED_DATA>`;
}

function checkTextLength(
  value: unknown,
  field: string,
  min: number,
  max: number,
  errors: string[],
): void {
  if (typeof value !== 'string') {
    errors.push(`${field} must be a string`);
    return;
  }
  const trimmedLen = value.trim().length;
  if (trimmedLen < min || value.length > max) {
    errors.push(`${field} must be ${min}-${max} characters`);
  }
}

function isOneOf(list: readonly string[], value: unknown): boolean {
  return typeof value === 'string' && list.includes(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  return proto === Object.prototype || proto === null;
}

/**
 * 遞迴檢查 payload：僅允許 plain object / array、JSON 可序列化、深度 ≤4、
 * 禁止 __proto__/constructor/prototype 鍵、禁止函式與危險字串 scheme。
 * 回傳錯誤清單（空陣列代表通過）。
 */
export function validateDeepPayload(payload: unknown): string[] {
  const errors: string[] = [];
  if (payload === null || typeof payload !== 'object') {
    return ['payload must be a plain object or array'];
  }
  if (!Array.isArray(payload) && !isPlainObject(payload)) {
    return ['payload must be a plain object or array'];
  }

  const ancestors = new Set<object>();

  const walk = (value: unknown, depth: number, path: string): void => {
    if (value === null) return;
    const t = typeof value;
    if (t === 'string') {
      if (UNSAFE_STRING_RE.test(value as string)) {
        errors.push(`payload contains unsafe string at ${path}`);
      }
      return;
    }
    if (t === 'number') {
      if (!Number.isFinite(value as number)) {
        errors.push(`payload contains non-finite number at ${path}`);
      }
      return;
    }
    if (t === 'boolean') return;
    if (t === 'undefined' || t === 'function' || t === 'symbol' || t === 'bigint') {
      errors.push(`payload contains non-serializable ${t} at ${path}`);
      return;
    }
    if (t !== 'object') {
      errors.push(`payload contains unsupported value at ${path}`);
      return;
    }

    const obj = value as object;
    if (depth > 4) {
      errors.push(`payload depth exceeds 4 at ${path}`);
      return;
    }
    if (ancestors.has(obj)) {
      errors.push(`payload contains circular reference at ${path}`);
      return;
    }

    if (Array.isArray(value)) {
      ancestors.add(obj);
      for (let i = 0; i < value.length; i += 1) {
        walk(value[i], depth + 1, `${path}[${i}]`);
      }
      ancestors.delete(obj);
      return;
    }

    if (!isPlainObject(value)) {
      errors.push(`payload contains non-plain object at ${path}`);
      return;
    }

    ancestors.add(obj);
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        errors.push(`payload contains forbidden key "${key}" at ${path}`);
        continue;
      }
      if (UNSAFE_STRING_RE.test(key)) {
        errors.push(`payload contains unsafe key at ${path}`);
        continue;
      }
      walk(value[key], depth + 1, `${path}.${key}`);
    }
    ancestors.delete(obj);
  };

  walk(payload, 1, 'payload');

  try {
    JSON.stringify(payload);
  } catch {
    errors.push('payload is not JSON serializable');
  }

  return errors;
}

/** 驗證商品包宣告欄位與 payload 安全規則。 */
export function validatePackage(pkg: PackageLike): PackageValidation {
  const errors: string[] = [];
  if (pkg === null || typeof pkg !== 'object' || Array.isArray(pkg)) {
    return { ok: false, errors: ['package must be an object'] };
  }
  const p = pkg as Record<string, unknown>;

  if (typeof p.id !== 'string' || !PACKAGE_ID_RE.test(p.id)) {
    errors.push('id must match /^[a-z0-9][a-z0-9-]{2,39}$/');
  }
  checkTextLength(p.name, 'name', 1, 60, errors);
  checkTextLength(p.author, 'author', 1, 40, errors);
  checkTextLength(p.description, 'description', 1, 200, errors);

  if (typeof p.version !== 'string' || !SEMVER_RE.test(p.version)) {
    errors.push('version must be semantic version x.y.z');
  }

  if (typeof p.icon !== 'string') {
    errors.push('icon must be a built-in icon key or assets/ path');
  } else {
    const builtin = (BUILTIN_ICONS as readonly string[]).includes(p.icon);
    const assetPath = ICON_PATH_RE.test(p.icon) && !p.icon.includes('..');
    if (!builtin && !assetPath) {
      errors.push('icon must be a built-in icon key or safe assets/ path');
    }
  }

  if (!isOneOf(PACKAGE_TYPES, p.type)) {
    errors.push(`type must be one of: ${PACKAGE_TYPES.join(', ')}`);
  }

  if (!Array.isArray(p.permissions)) {
    errors.push('permissions must be an array');
  } else {
    for (const perm of p.permissions) {
      if (typeof perm !== 'string' || !(PACKAGE_PERMISSIONS as readonly string[]).includes(perm)) {
        errors.push(`permission not allowed: ${String(perm)}`);
      }
    }
  }

  if (!(p.payload !== null && typeof p.payload === 'object')) {
    errors.push('payload must be a plain object or array');
  } else {
    errors.push(...validateDeepPayload(p.payload));
  }

  return { ok: errors.length === 0, errors };
}

/**
 * 計算 SHA-256 十六進位。優先使用 WebCrypto subtle；
 * 若環境沒有 crypto.subtle（例如舊式非安全 context），退回簡單 djb2 十六進位
 * （僅供非機密完整性標示，不可用於密碼學用途）。
 */
export async function sha256Hex(text: string): Promise<string> {
  try {
    const subtle = globalThis.crypto?.subtle;
    if (subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(text);
      const digest = await subtle.digest('SHA-256', data);
      const bytes = new Uint8Array(digest);
      let hex = '';
      for (let i = 0; i < bytes.length; i += 1) {
        hex += bytes[i].toString(16).padStart(2, '0');
      }
      return hex;
    }
  } catch {
    /* fall through to deterministic djb2 fallback */
  }
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** 將 AI 錯誤種類對應到既有 i18n key 與下一步按鈕 key。 */
export function chatErrorHumanKey(
  kind: string,
  lang: 'zh' | 'en',
): { key: string; next: string } {
  void lang;
  switch (kind) {
    case 'auth':
      return { key: 'aiErrorAuth', next: 'aiReconnectBtn' };
    case 'rate_limit':
      return { key: 'aiErrorRateLimit', next: 'aiSwitchModelBtn' };
    case 'timeout':
      return { key: 'aiErrorTimeout', next: 'aiRetryBtn' };
    case 'network':
      return { key: 'aiErrorNetwork', next: 'aiRetryBtn' };
    case 'server':
      return { key: 'aiErrorServer', next: 'aiRetryBtn' };
    case 'empty':
      return { key: 'aiErrorEmpty', next: 'aiRetryBtn' };
    default:
      return { key: 'aiErrorEmpty', next: 'aiRetryBtn' };
  }
}
