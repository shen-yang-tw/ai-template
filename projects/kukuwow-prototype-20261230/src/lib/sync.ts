// sync.ts — Stage 5 本機快照備份、匯出／匯入、合併（不碰 AI 金鑰與 PKCE）
import { KEYS, readJSON, readString, writeJSON, writeString } from './storage.ts';

export const BACKUP_VERSION = 1;

export interface BackupSnapshot {
  version: number;
  exportedAt: string;
  data: Record<string, unknown>;
}

type FieldKind = 'string' | 'json';

interface SnapshotField {
  name: string;
  storageKey: string;
  kind: FieldKind;
  fallback: unknown;
}

const SNAPSHOT_FIELDS: SnapshotField[] = [
  { name: 'lang', storageKey: KEYS.lang, kind: 'string', fallback: null },
  { name: 'demoSeen', storageKey: KEYS.demoSeen, kind: 'string', fallback: null },
  { name: 'profile', storageKey: KEYS.profile, kind: 'json', fallback: null },
  { name: 'tasks', storageKey: KEYS.tasks, kind: 'json', fallback: [] },
  { name: 'products', storageKey: KEYS.products, kind: 'json', fallback: [] },
  { name: 'logs', storageKey: KEYS.logs, kind: 'json', fallback: [] },
  { name: 'scene', storageKey: KEYS.scene, kind: 'string', fallback: null },
  { name: 'garden', storageKey: KEYS.garden, kind: 'json', fallback: [] },
  { name: 'world', storageKey: KEYS.world, kind: 'json', fallback: {} },
  { name: 'customize', storageKey: KEYS.customize, kind: 'json', fallback: null },
  { name: 'petMemory', storageKey: KEYS.petMemory, kind: 'json', fallback: {} },
  { name: 'usage', storageKey: KEYS.usage, kind: 'json', fallback: null },
  { name: 'store', storageKey: KEYS.store, kind: 'json', fallback: [] },
  { name: 'installed', storageKey: KEYS.installed, kind: 'json', fallback: [] },
  { name: 'aiModel', storageKey: KEYS.aiModel, kind: 'string', fallback: null },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function collectData(): Record<string, unknown> {
  const data: Record<string, unknown> = {};
  for (const field of SNAPSHOT_FIELDS) {
    if (field.kind === 'string') {
      data[field.name] = readString(field.storageKey);
    } else {
      data[field.name] = readJSON(field.storageKey, field.fallback);
    }
  }
  return data;
}

export function collectSnapshot(nowMs?: number): BackupSnapshot {
  const now = typeof nowMs === 'number' && Number.isFinite(nowMs) ? nowMs : Date.now();
  return {
    version: BACKUP_VERSION,
    exportedAt: new Date(now).toISOString(),
    data: collectData(),
  };
}

export function validateBackup(raw: unknown): { ok: boolean; error?: string } {
  if (!isRecord(raw)) return { ok: false, error: 'invalid_backup' };
  if (raw.version !== BACKUP_VERSION) return { ok: false, error: 'unsupported_version' };
  if (!isRecord(raw.data)) return { ok: false, error: 'invalid_data' };
  return { ok: true };
}

function jsonLength(value: unknown): number {
  try {
    return JSON.stringify(value)?.length ?? 0;
  } catch {
    return 0;
  }
}

function mergePetMemory(local: unknown, remote: unknown): Record<string, unknown> {
  const l = isRecord(local) ? local : {};
  const r = isRecord(remote) ? remote : {};
  const out: Record<string, unknown> = {};
  const keys = new Set([...Object.keys(l), ...Object.keys(r)]);
  for (const key of keys) {
    const lv = l[key];
    const rv = r[key];
    const la = Array.isArray(lv) ? lv : null;
    const ra = Array.isArray(rv) ? rv : null;
    if (!la && !ra) {
      out[key] = rv !== undefined && rv !== null ? rv : lv;
      continue;
    }
    const seen = new Set<string>();
    const merged: unknown[] = [];
    for (const item of [...(la ?? []), ...(ra ?? [])]) {
      let sig: string;
      try {
        sig = typeof item === 'string' ? `s:${item}` : `j:${JSON.stringify(item)}`;
      } catch {
        sig = `x:${String(item)}`;
      }
      if (seen.has(sig)) continue;
      seen.add(sig);
      merged.push(item);
    }
    out[key] = merged.slice(-10);
  }
  return out;
}

export function mergeSnapshots(
  local: Record<string, unknown>,
  remote: Record<string, unknown>,
): Record<string, unknown> {
  const l = isRecord(local) ? local : {};
  const r = isRecord(remote) ? remote : {};
  const keys = new Set([...Object.keys(l), ...Object.keys(r)]);
  const out: Record<string, unknown> = {};

  for (const key of keys) {
    const lv = l[key];
    const rv = r[key];
    const lMissing = lv === undefined || lv === null;
    const rMissing = rv === undefined || rv === null;
    if (lMissing && rMissing) {
      out[key] = rv ?? lv;
      continue;
    }
    if (lMissing) {
      out[key] = rv;
      continue;
    }
    if (rMissing) {
      out[key] = lv;
      continue;
    }
    if (key === 'petMemory') {
      out[key] = mergePetMemory(lv, rv);
      continue;
    }
    if (Array.isArray(lv) && Array.isArray(rv)) {
      out[key] = jsonLength(rv) >= jsonLength(lv) ? rv : lv;
      continue;
    }
    if (isRecord(lv) && isRecord(rv)) {
      out[key] = { ...lv, ...rv };
      continue;
    }
    // 純量或型別不同：last-write-wins，remote 優先。
    out[key] = rv;
  }
  return out;
}

export function applySnapshot(snap: BackupSnapshot): { ok: boolean; restoredKeys: string[] } {
  const validation = validateBackup(snap);
  if (!validation.ok) return { ok: false, restoredKeys: [] };
  const data = snap.data;
  const restoredKeys: string[] = [];

  for (const field of SNAPSHOT_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(data, field.name)) continue;
    const value = data[field.name];
    if (value === undefined || value === null) continue;
    if (field.kind === 'string') {
      if (
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'boolean'
      ) {
        writeString(field.storageKey, String(value));
        restoredKeys.push(field.storageKey);
      }
    } else {
      writeJSON(field.storageKey, value);
      restoredKeys.push(field.storageKey);
    }
  }
  return { ok: true, restoredKeys };
}

export function exportBackupJson(nowMs?: number): string {
  return JSON.stringify(collectSnapshot(nowMs), null, 2);
}

export function importBackupJson(
  json: string,
  opts?: { merge?: boolean },
): { ok: boolean; error?: string; restoredKeys?: string[] } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
  const validation = validateBackup(parsed);
  if (!validation.ok) {
    return { ok: false, error: validation.error ?? 'invalid_backup' };
  }
  const snap = parsed as BackupSnapshot;

  let toApply: BackupSnapshot = snap;
  if (opts?.merge) {
    const localData = collectSnapshot().data;
    toApply = {
      version: BACKUP_VERSION,
      exportedAt: snap.exportedAt,
      data: mergeSnapshots(localData, snap.data),
    };
  }
  const applied = applySnapshot(toApply);
  if (!applied.ok) return { ok: false, error: 'apply_failed' };
  return { ok: true, restoredKeys: applied.restoredKeys };
}
