// packages.ts — Stage 5 商品包打包、安裝、更新、回復與作用域隔離
import { validatePackage, sha256Hex } from './security.ts';
import { KEYS, readJSON, writeJSON, removeKey } from './storage.ts';

export type PackageType =
  | 'prompt-pack'
  | 'theme'
  | 'widget-config'
  | 'character-preset'
  | 'plant-preset';

export interface PackageHistoryEntry {
  version: string;
  payload: Record<string, unknown>;
  updatedAt: number;
}

export interface ProductPackage {
  id: string;
  name: string;
  icon: string;
  type: PackageType;
  author: string;
  version: string;
  permissions: string[];
  description: string;
  payload: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
  history: PackageHistoryEntry[];
  hash?: string;
}

export interface InstalledPackage {
  id: string;
  version: string;
  installedAt: number;
  enabled: boolean;
}

export interface PackPackageInput {
  name: string;
  icon: string;
  type: PackageType;
  author?: string;
  version?: string;
  permissions?: string[];
  description: string;
  payload: Record<string, unknown>;
  id?: string;
}

export function versionBump(version: string): string {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!m) return '1.0.1';
  const major = Number(m[1]);
  const minor = Number(m[2]);
  const patch = Number(m[3]);
  return `${major}.${minor}.${patch + 1}`;
}

function generateId(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24)
    .replace(/-+$/g, '');
  const tail = `${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
  let stem = base.length >= 3 ? base : `pkg-${base || 'item'}`;
  if (!/^[a-z0-9]/.test(stem)) stem = `p${stem}`;
  let id = `${stem}-${tail}`.slice(0, 40).replace(/-+$/g, '');
  if (id.length < 3) id = `${id}-pkg`.slice(0, 40);
  return id;
}

export function packPackage(input: PackPackageInput): ProductPackage {
  const now = Date.now();
  const version = input.version ?? '1.0.0';
  const author = input.author ?? 'Kukuwow Sprite';
  const permissions = input.permissions ?? ['read:own', 'write:own'];
  const id = input.id ?? generateId(input.name);
  const pkg: ProductPackage = {
    id,
    name: input.name,
    icon: input.icon,
    type: input.type,
    author,
    version,
    permissions: [...permissions],
    description: input.description,
    payload: input.payload,
    createdAt: now,
    updatedAt: now,
    history: [{ version, payload: input.payload, updatedAt: now }],
  };
  const validation = validatePackage(pkg);
  if (!validation.ok) throw new Error(validation.errors.join('; '));
  return pkg;
}

export function validateProductPackage(pkg: ProductPackage): boolean {
  if (pkg === null || typeof pkg !== 'object' || Array.isArray(pkg)) return false;
  if (typeof pkg.createdAt !== 'number' || !Number.isFinite(pkg.createdAt)) return false;
  if (typeof pkg.updatedAt !== 'number' || !Number.isFinite(pkg.updatedAt)) return false;
  if (!Array.isArray(pkg.history)) return false;
  return validatePackage(pkg).ok;
}

function isInstalledPackage(value: unknown): value is InstalledPackage {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.version === 'string' &&
    typeof v.installedAt === 'number' &&
    Number.isFinite(v.installedAt) &&
    typeof v.enabled === 'boolean'
  );
}

export function loadStore(): ProductPackage[] {
  const raw = readJSON<unknown>(KEYS.store, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is ProductPackage =>
    validateProductPackage(item as ProductPackage),
  );
}

export function saveStore(list: ProductPackage[]): void {
  writeJSON(KEYS.store, list);
}

export function upsertStore(pkg: ProductPackage): ProductPackage[] {
  const list = loadStore();
  const idx = list.findIndex((p) => p.id === pkg.id);
  if (idx >= 0) list[idx] = pkg;
  else list.push(pkg);
  saveStore(list);
  return list;
}

export function loadInstalled(): InstalledPackage[] {
  const raw = readJSON<unknown>(KEYS.installed, []);
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is InstalledPackage => isInstalledPackage(item));
}

export function saveInstalled(list: InstalledPackage[]): void {
  writeJSON(KEYS.installed, list);
}

export function scopeKey(id: string, suffix: string): string {
  return `kw_pkg_${id}_${suffix}`;
}

export function installPackage(
  pkg: ProductPackage,
  consent: boolean,
): { ok: boolean; error?: string; installed: InstalledPackage[] } {
  const current = loadInstalled();
  if (!consent) return { ok: false, error: 'consent_required', installed: current };

  const validation = validatePackage(pkg);
  if (!validation.ok) return { ok: false, error: 'invalid_package', installed: current };

  const now = Date.now();
  const idx = current.findIndex((p) => p.id === pkg.id);
  let next: InstalledPackage[];
  if (idx >= 0) {
    const prev = current[idx];
    const updated: InstalledPackage = {
      ...prev,
      version: pkg.version,
      enabled: true,
    };
    next = current.map((p, i) => (i === idx ? updated : p));
  } else {
    next = [
      ...current,
      { id: pkg.id, version: pkg.version, installedAt: now, enabled: true },
    ];
  }
  saveInstalled(next);
  writeJSON(scopeKey(pkg.id, 'meta'), {
    id: pkg.id,
    version: pkg.version,
    installedAt: now,
  });
  return { ok: true, installed: next };
}

export function uninstallPackage(id: string): { ok: boolean; installed: InstalledPackage[] } {
  const next = loadInstalled().filter((p) => p.id !== id);
  saveInstalled(next);
  removeKey(scopeKey(id, 'meta'));
  return { ok: true, installed: next };
}

export function updatePackage(
  id: string,
  patch: { payload: Record<string, unknown>; name?: string; description?: string },
): { ok: boolean; pkg?: ProductPackage; error?: string } {
  const list = loadStore();
  const idx = list.findIndex((p) => p.id === id);
  if (idx < 0) return { ok: false, error: 'not_found' };
  const prev = list[idx];
  const now = Date.now();
  const newVersion = versionBump(prev.version);
  const history: PackageHistoryEntry[] = [
    ...prev.history.filter((h) => h.version !== prev.version),
    { version: prev.version, payload: prev.payload, updatedAt: prev.updatedAt },
  ];
  const pkg: ProductPackage = {
    ...prev,
    name: patch.name ?? prev.name,
    description: patch.description ?? prev.description,
    payload: patch.payload,
    version: newVersion,
    updatedAt: now,
    history,
  };
  const validation = validatePackage(pkg);
  if (!validation.ok) return { ok: false, error: 'invalid_package' };

  const nextStore = list.map((p, i) => (i === idx ? pkg : p));
  saveStore(nextStore);

  const installed = loadInstalled();
  if (installed.some((p) => p.id === id)) {
    saveInstalled(
      installed.map((p) => (p.id === id ? { ...p, version: newVersion } : p)),
    );
  }
  return { ok: true, pkg };
}

export function rollbackPackage(
  id: string,
  targetVersion: string,
): { ok: boolean; pkg?: ProductPackage; error?: string } {
  const list = loadStore();
  const idx = list.findIndex((p) => p.id === id);
  if (idx < 0) return { ok: false, error: 'not_found' };
  const prev = list[idx];
  const entry = [...prev.history].reverse().find((h) => h.version === targetVersion);
  if (!entry) return { ok: false, error: 'version_not_found' };

  const now = Date.now();
  const newVersion = versionBump(prev.version);
  const history: PackageHistoryEntry[] = [
    ...prev.history.filter((h) => h.version !== prev.version),
    { version: prev.version, payload: prev.payload, updatedAt: prev.updatedAt },
  ];
  const pkg: ProductPackage = {
    ...prev,
    payload: entry.payload,
    version: newVersion,
    updatedAt: now,
    history,
  };
  const validation = validatePackage(pkg);
  if (!validation.ok) return { ok: false, error: 'invalid_package' };

  saveStore(list.map((p, i) => (i === idx ? pkg : p)));
  const installed = loadInstalled();
  if (installed.some((p) => p.id === id)) {
    saveInstalled(
      installed.map((p) => (p.id === id ? { ...p, version: newVersion } : p)),
    );
  }
  return { ok: true, pkg };
}

export function exportPackageJson(pkg: ProductPackage): string {
  return JSON.stringify(pkg, null, 2);
}

/** 保留給呼叫端：可用於非同步計算商品包內容雜湊。 */
export async function hashPackage(pkg: ProductPackage): Promise<string> {
  return sha256Hex(exportPackageJson(pkg));
}
