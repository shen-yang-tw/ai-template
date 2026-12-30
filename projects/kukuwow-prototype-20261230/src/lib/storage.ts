/**
 * 本機資料存取（T1 原型；全部存在瀏覽器，無平台後端）。
 * 金鑰（kw_ai_key_v1）只存 localStorage，絕不進匯出檔、不寫 log。
 */
export const KEYS = {
  lang: 'kw_lang',
  demoSeen: 'kw_demo_seen',
  profile: 'kw_profile_v1',
  aiKey: 'kw_ai_key_v1',
  aiModel: 'kw_ai_model_v1',
  logs: 'kw_logs_v1',
  tasks: 'kw_tasks_v1',
  products: 'kw_products_v1',
  pkce: 'kw_oauth_pkce_v1',
  scene: 'kw_scene_v1',
  garden: 'kw_garden_v1',
  world: 'kw_world_v1',
  customize: 'kw_customize_v1',
  petMemory: 'kw_pet_memory_v1',
  usage: 'kw_usage_v1',
  store: 'kw_store_v1',
  installed: 'kw_installed_v1',
  settings: 'kw_settings_v1',
} as const;

export function readString(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeString(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* 私密瀏覽／空間不足時忽略，不影響操作 */
  }
}

export function removeKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export function readJSON<T>(key: string, fallback: T): T {
  const raw = readString(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  writeString(key, JSON.stringify(value));
}

export function loadApiKey(): string | null {
  const key = readString(KEYS.aiKey);
  return key && key.trim() ? key.trim() : null;
}

export function saveApiKey(key: string): void {
  writeString(KEYS.aiKey, key.trim());
}

export function clearApiKey(): void {
  removeKey(KEYS.aiKey);
}

/** 匯出用：所有本機設定與紀錄，但排除 AI 金鑰與 OAuth verifier。 */
export function collectExportData(): Record<string, unknown> {
  return {
    exportedAt: new Date().toISOString(),
    note: '酷酷窩原型本機資料匯出（不含 AI 金鑰憑證）',
    lang: readString(KEYS.lang),
    demoSeen: readString(KEYS.demoSeen) === '1',
    profile: readJSON(KEYS.profile, null),
    logs: readJSON(KEYS.logs, []),
    tasks: readJSON(KEYS.tasks, []),
    products: readJSON(KEYS.products, []),
    aiModel: readString(KEYS.aiModel),
    aiConnected: Boolean(loadApiKey()),
    scene: readString(KEYS.scene),
    garden: readJSON(KEYS.garden, []),
    world: readJSON(KEYS.world, {}),
  };
}

/** 刪除全部 App 本機資料（localStorage 的 kw_* 與 sessionStorage 的 PKCE），回傳已刪除鍵名。 */
export function clearAllAppData(): string[] {
  const removed: string[] = [];
  if (typeof window === 'undefined') return removed;
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('kw_')) keys.push(k);
    }
    keys.forEach((k) => {
      window.localStorage.removeItem(k);
      removed.push(k);
    });
  } catch {
    /* ignore */
  }
  try {
    window.sessionStorage.removeItem(KEYS.pkce);
  } catch {
    /* ignore */
  }
  return removed;
}
