// stage5-core.test.ts — Stage 5 核心純函式單元測試（node:test）
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  SPINNER_FRAMES,
  normalizeFrame,
  frameFromDrag,
  nextFrame,
  frameColumnStyle,
} from '../../src/lib/objectSpinner.ts';
import {
  HAIR_STYLES,
  HAIR_COLORS,
  SKIN_TONES,
  OUTFITS,
  BODY_TYPES,
  AGES,
  VOICES,
  PET_SPECIES,
  PET_FUR_COLORS,
  PET_PATTERNS,
  PET_SOUNDS,
  PLANT_SPECIES,
  POT_STYLES,
  GROWTH_SPEEDS,
  defaultCustomization,
  sanitizeCustomization,
  loadCustomization,
  saveCustomization,
  resetCustomization,
} from '../../src/lib/customize.ts';
import {
  versionBump,
  packPackage,
  validateProductPackage,
  loadStore,
  saveStore,
  upsertStore,
  loadInstalled,
  saveInstalled,
  installPackage,
  uninstallPackage,
  updatePackage,
  rollbackPackage,
  scopeKey,
  exportPackageJson,
} from '../../src/lib/packages.ts';
import type { ProductPackage, PackPackageInput } from '../../src/lib/packages.ts';
import {
  DEFAULT_LIMIT_USD,
  PRICE_TABLE,
  estimateCostUsd,
  loadUsage,
  saveUsage,
  recordUsage,
  totalSpent,
  usageRatio,
  shouldWarn,
  shouldBlock,
  formatUsd,
} from '../../src/lib/usage.ts';
import type { UsageState } from '../../src/lib/usage.ts';
import { computeGrowth, growthLabel } from '../../src/lib/growth.ts';
import {
  BACKUP_VERSION,
  collectSnapshot,
  validateBackup,
  mergeSnapshots,
  applySnapshot,
  exportBackupJson,
  importBackupJson,
} from '../../src/lib/sync.ts';
import type { BackupSnapshot } from '../../src/lib/sync.ts';
import { KEYS } from '../../src/lib/storage.ts';

class MemoryStorage {
  _map = new Map<string, string>();
  get length() {
    return this._map.size;
  }
  getItem(key: string) {
    return this._map.has(key) ? (this._map.get(key) as string) : null;
  }
  setItem(key: string, value: string) {
    this._map.set(key, String(value));
  }
  removeItem(key: string) {
    this._map.delete(key);
  }
  clear() {
    this._map.clear();
  }
  key(index: number) {
    return Array.from(this._map.keys())[index] ?? null;
  }
}

let storage: MemoryStorage;

function installFreshStorage(): MemoryStorage {
  const ls = new MemoryStorage();
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: ls,
    sessionStorage: new MemoryStorage(),
  };
  return ls;
}

beforeEach(() => {
  storage = installFreshStorage();
});

function makePkg(overrides: Partial<PackPackageInput> = {}): ProductPackage {
  return packPackage({
    name: 'Daily Prompt Pack',
    icon: 'star',
    type: 'prompt-pack',
    description: 'Five gentle prompts for the day',
    payload: { prompts: ['hello', 'good morning'] },
    ...overrides,
  });
}

// ---------------------------------------------------------------------------
// objectSpinner
// ---------------------------------------------------------------------------

test('objectSpinner：SPINNER_FRAMES 與 normalizeFrame 邊界／負數／非有限數', () => {
  assert.equal(SPINNER_FRAMES, 8);
  assert.equal(normalizeFrame(0), 0);
  assert.equal(normalizeFrame(7), 7);
  assert.equal(normalizeFrame(8), 0);
  assert.equal(normalizeFrame(9), 1);
  assert.equal(normalizeFrame(-1), 7);
  assert.equal(normalizeFrame(-9), 7);
  assert.equal(normalizeFrame(2.9), 2);
  assert.equal(normalizeFrame(Number.NaN), 0);
  assert.equal(normalizeFrame(Number.POSITIVE_INFINITY), 0);
  assert.equal(normalizeFrame(Number.NEGATIVE_INFINITY), 0);
});

test('objectSpinner：frameFromDrag 每 12px 換一格、左拖增加右拖減少', () => {
  assert.equal(frameFromDrag(0, -12), 1);
  assert.equal(frameFromDrag(0, -24), 2);
  assert.equal(frameFromDrag(0, 12), 7);
  assert.equal(frameFromDrag(0, 36), 5);
  assert.equal(frameFromDrag(0, 0), 0);
  assert.equal(frameFromDrag(0, -6), 0);
  assert.equal(frameFromDrag(7, -12), 0);
  assert.equal(frameFromDrag(2, -25, 10), 4);
});

test('objectSpinner：nextFrame 循環與非有限 step', () => {
  assert.equal(nextFrame(7), 0);
  assert.equal(nextFrame(0, -1), 7);
  assert.equal(nextFrame(3, 2), 5);
  assert.equal(nextFrame(1, Number.NaN), 1);
});

test('objectSpinner：frameColumnStyle frame0=0%、frame7=100%（background-size 800% 下的容器寬差百分比）', () => {
  assert.equal(frameColumnStyle(0).backgroundPositionX, '0%');
  assert.equal(frameColumnStyle(7).backgroundPositionX, '100%');
  assert.equal(frameColumnStyle(8).backgroundPositionX, '0%');
  assert.equal(frameColumnStyle(-1).backgroundPositionX, '100%');
  assert.equal(frameColumnStyle(1).backgroundPositionX, `${100 / 7}%`);
  assert.equal(frameColumnStyle(4, 5).backgroundPositionX, '100%');
});

// ---------------------------------------------------------------------------
// customize
// ---------------------------------------------------------------------------

test('customize：所有選項數量（>=5、植物 6、盆器 5、成長速度 3）與欄位完整', () => {
  assert.equal(HAIR_STYLES.length, 5);
  assert.equal(HAIR_COLORS.length, 5);
  assert.equal(SKIN_TONES.length, 5);
  assert.equal(OUTFITS.length, 5);
  assert.equal(BODY_TYPES.length, 5);
  assert.equal(AGES.length, 5);
  assert.equal(VOICES.length, 5);
  assert.equal(PET_SPECIES.length, 5);
  assert.equal(PET_FUR_COLORS.length, 5);
  assert.equal(PET_PATTERNS.length, 5);
  assert.equal(PET_SOUNDS.length, 5);
  assert.equal(PLANT_SPECIES.length, 6);
  assert.equal(POT_STYLES.length, 5);
  assert.equal(GROWTH_SPEEDS.length, 3);

  assert.deepEqual(
    HAIR_STYLES.map((o) => o.id),
    ['bob', 'long', 'ponytail', 'short', 'curly'],
  );
  assert.deepEqual(
    OUTFITS.map((o) => o.id),
    ['cardigan', 'tee', 'stripe', 'hoodie', 'dress'],
  );
  assert.deepEqual(
    PET_SPECIES.map((o) => o.id),
    ['cat', 'dog', 'rabbit', 'bird', 'hamster'],
  );
  assert.deepEqual(
    PLANT_SPECIES.map((o) => o.id),
    ['rose', 'sunflower', 'lavender', 'tomato', 'herb', 'succulent'],
  );
  assert.deepEqual(
    POT_STYLES.map((o) => o.id),
    ['terracotta', 'ceramic', 'wood', 'white', 'blue'],
  );
  assert.deepEqual(
    GROWTH_SPEEDS.map((o) => o.id),
    ['slow', 'normal', 'fast'],
  );

  for (const list of [
    HAIR_STYLES,
    OUTFITS,
    BODY_TYPES,
    AGES,
    VOICES,
    PET_SPECIES,
    PET_PATTERNS,
    PET_SOUNDS,
    PLANT_SPECIES,
  ]) {
    for (const opt of list) {
      assert.ok(opt.zh.length > 0);
      assert.ok(opt.en.length > 0);
    }
  }
  for (const opt of [...HAIR_COLORS, ...SKIN_TONES, ...PET_FUR_COLORS]) {
    assert.match(opt.hex, /^#[0-9a-fA-F]{6}$/);
  }
});

test('customize：成長速度倍率、體型身高係數範圍與盆器顏色', () => {
  assert.deepEqual(
    GROWTH_SPEEDS.map((o) => o.multiplier),
    [0.6, 1, 1.8],
  );
  for (const b of BODY_TYPES) {
    assert.ok(b.heightFactor >= 0.86 && b.heightFactor <= 1.12);
  }
  for (const p of POT_STYLES) {
    assert.ok(p.color.length > 0);
  }
});

test('customize：defaultCustomization 欄位完整且可通過 sanitize', () => {
  const d = defaultCustomization();
  assert.equal(d.character.hairStyle, 'bob');
  assert.equal(d.pet.species, 'cat');
  assert.equal(d.plant.species, 'rose');
  assert.equal(d.plant.growthSpeed, 'normal');
  assert.ok(Number.isFinite(d.updatedAt));
  const s = sanitizeCustomization(d);
  assert.equal(s.character.hairStyle, d.character.hairStyle);
  assert.equal(s.pet.name, d.pet.name);
  assert.equal(s.plant.potStyle, d.plant.potStyle);
});

test('customize：sanitizeCustomization 非法選項 fallback 預設', () => {
  const s = sanitizeCustomization({
    character: {
      hairStyle: 'mohawk',
      hairColor: 'rainbow',
      skinTone: 'alien',
      outfit: 'armor',
      bodyType: 'giant',
      age: 'ancient',
      voice: 'robot',
    },
    pet: { species: 'dragon', furColor: 'neon', pattern: 'plaid', name: 123, sound: 'loud' },
    plant: { species: 'tree', potStyle: 'gold', name: null, growthSpeed: 'instant' },
    updatedAt: 'yesterday',
  });
  const d = defaultCustomization();
  assert.equal(s.character.hairStyle, d.character.hairStyle);
  assert.equal(s.character.hairColor, d.character.hairColor);
  assert.equal(s.pet.species, d.pet.species);
  assert.equal(s.pet.name, d.pet.name);
  assert.equal(s.plant.species, d.plant.species);
  assert.equal(s.plant.growthSpeed, d.plant.growthSpeed);
  assert.ok(Number.isFinite(s.updatedAt));

  const fromNull = sanitizeCustomization(null);
  assert.equal(fromNull.character.hairStyle, 'bob');
  const fromArray = sanitizeCustomization([]);
  assert.equal(fromArray.pet.species, 'cat');
});

test('customize：sanitizeCustomization 名稱長度 24、photoDataUrl 白名單與大小限制', () => {
  const longName = 'A'.repeat(40);
  const s = sanitizeCustomization({
    character: { photoDataUrl: 'data:image/png;base64,AAAA' },
    pet: { name: longName },
    plant: { name: '<script>alert(1)</script>' },
  });
  assert.equal(s.character.photoDataUrl, 'data:image/png;base64,AAAA');
  assert.equal(s.pet.name.length, 24);
  assert.ok(s.plant.name.length <= 24);
  assert.ok(!s.plant.name.includes('<'));

  const badScheme = sanitizeCustomization({
    character: { photoDataUrl: 'data:text/html;base64,AAAA' },
  });
  assert.equal(badScheme.character.photoDataUrl, undefined);

  const tooLong = sanitizeCustomization({
    character: { photoDataUrl: `data:image/png;base64,${'A'.repeat(300000)}` },
  });
  assert.equal(tooLong.character.photoDataUrl, undefined);

  const notString = sanitizeCustomization({
    character: { photoDataUrl: 12345 },
  });
  assert.equal(notString.character.photoDataUrl, undefined);
});

test('customize：load/save/reset 走 kw_customize_v1', () => {
  const d = defaultCustomization();
  d.character.hairStyle = 'long';
  d.character.hairColor = 'red';
  d.pet.species = 'rabbit';
  d.pet.name = '雪球';
  d.plant.species = 'sunflower';
  d.plant.potStyle = 'blue';
  saveCustomization(d);
  assert.ok(storage.getItem(KEYS.customize));

  const loaded = loadCustomization();
  assert.equal(loaded.character.hairStyle, 'long');
  assert.equal(loaded.character.hairColor, 'red');
  assert.equal(loaded.pet.species, 'rabbit');
  assert.equal(loaded.pet.name, '雪球');
  assert.equal(loaded.plant.potStyle, 'blue');

  const reset = resetCustomization();
  assert.equal(reset.character.hairStyle, 'bob');
  assert.equal(loadCustomization().character.hairStyle, 'bob');

  storage.removeItem(KEYS.customize);
  const fresh = loadCustomization();
  assert.equal(fresh.character.hairStyle, 'bob');
  assert.equal(fresh.pet.species, 'cat');
});

// ---------------------------------------------------------------------------
// packages
// ---------------------------------------------------------------------------

test('packages：versionBump patch +1', () => {
  assert.equal(versionBump('1.0.0'), '1.0.1');
  assert.equal(versionBump('2.3.9'), '2.3.10');
  assert.equal(versionBump('0.0.0'), '0.0.1');
  assert.equal(versionBump('bad'), '1.0.1');
});

test('packages：packPackage 預設值、合法 id、history 與自訂欄位', () => {
  const pkg = makePkg();
  assert.match(pkg.id, /^[a-z0-9][a-z0-9-]{2,39}$/);
  assert.equal(pkg.author, 'Kukuwow Sprite');
  assert.equal(pkg.version, '1.0.0');
  assert.deepEqual(pkg.permissions, ['read:own', 'write:own']);
  assert.equal(pkg.history.length, 1);
  assert.equal(pkg.history[0].version, '1.0.0');
  assert.ok(pkg.createdAt > 0);
  assert.equal(validateProductPackage(pkg), true);

  const custom = packPackage({
    id: 'my-custom-pack',
    name: 'Custom',
    icon: 'assets/icons/leaf.svg',
    type: 'plant-preset',
    author: 'Alice',
    version: '1.2.3',
    permissions: ['read:own'],
    description: 'Custom description',
    payload: { plant: 'rose' },
  });
  assert.equal(custom.id, 'my-custom-pack');
  assert.equal(custom.author, 'Alice');
  assert.equal(custom.version, '1.2.3');
  assert.deepEqual(custom.permissions, ['read:own']);
  assert.equal(custom.icon, 'assets/icons/leaf.svg');
});

test('packages：packPackage 不合法欄位或 payload 會 throw', () => {
  assert.throws(() => makePkg({ description: '' }), /description/i);
  assert.throws(
    () => makePkg({ id: 'BAD_ID' }),
    /id/i,
  );
  assert.throws(
    () => makePkg({ payload: { text: '<script>alert(1)</script>' } }),
    /payload/i,
  );
  assert.throws(
    () =>
      packPackage({
        name: 'Bad type',
        icon: 'star',
        type: 'not-a-type' as unknown as PackPackageInput['type'],
        description: 'desc',
        payload: {},
      }),
    /type/i,
  );
});

test('packages：loadStore/saveStore/upsertStore 與過濾不合法項目', () => {
  assert.deepEqual(loadStore(), []);
  const pkg = makePkg({ id: 'store-pack-1' });
  saveStore([pkg]);
  const loaded = loadStore();
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0].id, 'store-pack-1');

  const updated: ProductPackage = { ...pkg, name: 'Renamed', version: '1.0.1' };
  const afterUpsert = upsertStore(updated);
  assert.equal(afterUpsert.length, 1);
  assert.equal(loadStore()[0].name, 'Renamed');

  const second = makePkg({ id: 'store-pack-2', name: 'Second' });
  const afterSecond = upsertStore(second);
  assert.equal(afterSecond.length, 2);

  const raw = JSON.stringify([pkg, { id: 'broken' }, null]);
  storage.setItem(KEYS.store, raw);
  const filtered = loadStore();
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, pkg.id);
});

test('packages：loadInstalled/saveInstalled 與不合法項目過濾', () => {
  assert.deepEqual(loadInstalled(), []);
  const list = [{ id: 'a-pack', version: '1.0.0', installedAt: 100, enabled: true }];
  saveInstalled(list);
  assert.deepEqual(loadInstalled(), list);
  storage.setItem(KEYS.installed, JSON.stringify([...list, { id: 1 }]));
  assert.equal(loadInstalled().length, 1);
});

test('packages：installPackage consent false 拒絕安裝且不寫入', () => {
  const pkg = makePkg({ id: 'consent-pack' });
  const res = installPackage(pkg, false);
  assert.equal(res.ok, false);
  assert.equal(res.error, 'consent_required');
  assert.deepEqual(res.installed, []);
  assert.equal(storage.getItem(scopeKey(pkg.id, 'meta')), null);
  assert.deepEqual(loadInstalled(), []);
});

test('packages：installPackage consent true 安裝並寫入範圍內 meta', () => {
  const pkg = makePkg({ id: 'installed-pack' });
  const res = installPackage(pkg, true);
  assert.equal(res.ok, true);
  assert.equal(res.installed.length, 1);
  assert.equal(res.installed[0].id, 'installed-pack');
  assert.equal(res.installed[0].version, '1.0.0');
  assert.equal(res.installed[0].enabled, true);
  const meta = JSON.parse(storage.getItem(scopeKey('installed-pack', 'meta')) as string);
  assert.equal(meta.id, 'installed-pack');
  assert.equal(meta.version, '1.0.0');

  const invalid = { ...pkg, id: 'X' } as ProductPackage;
  const bad = installPackage(invalid, true);
  assert.equal(bad.ok, false);
  assert.equal(bad.error, 'invalid_package');
});

test('packages：重複安裝更新版本而不重複項目', () => {
  const pkg = makePkg({ id: 'update-install-pack' });
  installPackage(pkg, true);
  const pkg2: ProductPackage = { ...pkg, version: '1.0.1' };
  const res = installPackage(pkg2, true);
  assert.equal(res.ok, true);
  assert.equal(res.installed.length, 1);
  assert.equal(res.installed[0].version, '1.0.1');
  const meta = JSON.parse(
    storage.getItem(scopeKey('update-install-pack', 'meta')) as string,
  );
  assert.equal(meta.version, '1.0.1');
});

test('packages：uninstallPackage 只移除 installed 與自身 meta，不碰其他 kw_ 資料', () => {
  storage.setItem('kw_other_feature', 'keep-me');
  const pkg = makePkg({ id: 'uninstall-pack' });
  installPackage(pkg, true);
  storage.setItem(scopeKey('uninstall-pack', 'custom'), 'own-data');
  const res = uninstallPackage('uninstall-pack');
  assert.equal(res.ok, true);
  assert.deepEqual(res.installed, []);
  assert.equal(storage.getItem(scopeKey('uninstall-pack', 'meta')), null);
  assert.equal(storage.getItem('kw_other_feature'), 'keep-me');
  assert.equal(storage.getItem(scopeKey('uninstall-pack', 'custom')), 'own-data');
  assert.deepEqual(loadInstalled(), []);
});

test('packages：updatePackage 版本 +1、保留舊版 history、同步 installed', () => {
  const pkg = makePkg({ id: 'update-pack' });
  upsertStore(pkg);
  installPackage(pkg, true);
  const res = updatePackage('update-pack', {
    payload: { prompts: ['new prompt'] },
    name: 'Updated Name',
  });
  assert.equal(res.ok, true);
  assert.ok(res.pkg);
  assert.equal(res.pkg?.version, '1.0.1');
  assert.equal(res.pkg?.name, 'Updated Name');
  assert.deepEqual(res.pkg?.payload, { prompts: ['new prompt'] });
  assert.equal(res.pkg?.history.length, 1);
  assert.equal(res.pkg?.history[0].version, '1.0.0');
  assert.equal(loadStore()[0].version, '1.0.1');
  assert.equal(loadInstalled()[0].version, '1.0.1');

  const missing = updatePackage('no-such-pack', { payload: {} });
  assert.equal(missing.ok, false);
  const invalid = updatePackage('update-pack', { payload: { x: 'javascript:alert(1)' } });
  assert.equal(invalid.ok, false);
  assert.equal(loadStore()[0].version, '1.0.1');
});

test('packages：rollbackPackage 找回舊 payload、版本再 +1 並保留歷史', () => {
  const pkg = makePkg({ id: 'rollback-pack', payload: { prompts: ['v1'] } });
  upsertStore(pkg);
  installPackage(pkg, true);
  updatePackage('rollback-pack', { payload: { prompts: ['v2'] } });

  const res = rollbackPackage('rollback-pack', '1.0.0');
  assert.equal(res.ok, true);
  assert.ok(res.pkg);
  assert.equal(res.pkg?.version, '1.0.2');
  assert.deepEqual(res.pkg?.payload, { prompts: ['v1'] });
  const versions = (res.pkg?.history ?? []).map((h) => h.version).sort();
  assert.deepEqual(versions, ['1.0.0', '1.0.1']);
  assert.equal(loadStore()[0].version, '1.0.2');
  assert.equal(loadInstalled()[0].version, '1.0.2');

  const missingVersion = rollbackPackage('rollback-pack', '9.9.9');
  assert.equal(missingVersion.ok, false);
  const missingId = rollbackPackage('no-such-pack', '1.0.0');
  assert.equal(missingId.ok, false);
});

test('packages：scopeKey 與 exportPackageJson', () => {
  assert.equal(scopeKey('abc', 'meta'), 'kw_pkg_abc_meta');
  const pkg = makePkg({ id: 'export-pack' });
  const json = exportPackageJson(pkg);
  assert.ok(json.includes('\n'));
  assert.deepEqual(JSON.parse(json), pkg);
});

// ---------------------------------------------------------------------------
// usage
// ---------------------------------------------------------------------------

test('usage：estimateCostUsd 免費模型為 0、auto 與 default 計價', () => {
  assert.deepEqual(PRICE_TABLE['nvidia/nemotron-3-ultra-550b-a55b:free'], {
    inPerM: 0,
    outPerM: 0,
  });
  assert.equal(estimateCostUsd('nvidia/nemotron-3-ultra-550b-a55b:free', 1_000_000, 1_000_000), 0);
  assert.equal(estimateCostUsd('openrouter/auto', 1_000_000, 0), 1);
  assert.equal(estimateCostUsd('openrouter/auto', 0, 1_000_000), 3);
  assert.equal(estimateCostUsd('unknown/model', 1_000_000, 1_000_000), 2);
  assert.equal(estimateCostUsd('unknown/model', -100, Number.NaN), 0);
});

test('usage：loadUsage 預設值、saveUsage roundtrip 與過濾非法項目', () => {
  assert.deepEqual(loadUsage(), { entries: [], limitUsd: DEFAULT_LIMIT_USD });
  assert.equal(DEFAULT_LIMIT_USD, 5);

  const state: UsageState = {
    entries: [
      { ts: 1000, model: 'openrouter/auto', inputTokens: 100, outputTokens: 200, usd: 0.001 },
    ],
    limitUsd: 3,
  };
  saveUsage(state);
  assert.deepEqual(loadUsage(), state);

  storage.setItem(
    KEYS.usage,
    JSON.stringify({
      entries: [
        { ts: 1, model: 'x', inputTokens: 1, outputTokens: 1, usd: 0.1 },
        { ts: 'bad', model: 'x' },
        null,
      ],
      limitUsd: 2,
    }),
  );
  const loaded = loadUsage();
  assert.equal(loaded.entries.length, 1);
  assert.equal(loaded.limitUsd, 2);

  storage.setItem(KEYS.usage, JSON.stringify({ entries: [], limitUsd: -1 }));
  assert.equal(loadUsage().limitUsd, 5);
});

test('usage：recordUsage 附加費用、保留最近 200 筆並寫回', () => {
  const first = recordUsage('nvidia/nemotron-3-ultra-550b-a55b:free', 1000, 2000, 1000);
  assert.equal(first.entries.length, 1);
  assert.equal(first.entries[0].ts, 1000);
  assert.equal(first.entries[0].usd, 0);
  assert.equal(totalSpent(first), 0);

  const second = recordUsage('openrouter/auto', 1_000_000, 1_000_000, 2000);
  assert.equal(second.entries.length, 2);
  assert.equal(second.entries[1].usd, 4);
  assert.equal(loadUsage().entries.length, 2);

  const many: UsageState = {
    entries: Array.from({ length: 200 }, (_, i) => ({
      ts: i,
      model: 'free',
      inputTokens: 0,
      outputTokens: 0,
      usd: 0,
    })),
    limitUsd: 5,
  };
  saveUsage(many);
  const capped = recordUsage('openrouter/auto', 500_000, 0, 9999);
  assert.equal(capped.entries.length, 200);
  assert.equal(capped.entries[199].ts, 9999);
  assert.equal(capped.entries[0].ts, 1);
  assert.equal(loadUsage().entries[199].ts, 9999);
});

test('usage：totalSpent／usageRatio／shouldWarn 80%／shouldBlock 100%', () => {
  const state: UsageState = {
    entries: [{ ts: 1, model: 'openrouter/auto', inputTokens: 0, outputTokens: 0, usd: 4 }],
    limitUsd: 5,
  };
  assert.equal(totalSpent(state), 4);
  assert.equal(usageRatio(state), 0.8);
  assert.equal(shouldWarn(0.79), false);
  assert.equal(shouldWarn(0.8), true);
  assert.equal(shouldBlock(0.99), false);
  assert.equal(shouldBlock(1), true);

  const full: UsageState = {
    entries: [{ ts: 1, model: 'openrouter/auto', inputTokens: 0, outputTokens: 0, usd: 5 }],
    limitUsd: 5,
  };
  assert.equal(usageRatio(full), 1);
  assert.equal(shouldBlock(usageRatio(full)), true);
  assert.equal(shouldWarn(usageRatio(full)), true);

  const zeroLimit: UsageState = { entries: [], limitUsd: 0 };
  assert.equal(usageRatio(zeroLimit), 1);
  assert.equal(shouldBlock(usageRatio(zeroLimit)), true);
  assert.equal(shouldWarn(Number.NaN), false);
  assert.equal(shouldBlock(Number.NaN), false);
});

test('usage：formatUsd 格式', () => {
  assert.equal(formatUsd(0), 'US$0.00');
  assert.equal(formatUsd(1.5), 'US$1.50');
  assert.equal(formatUsd(3.14159), 'US$3.14');
  assert.equal(formatUsd(Number.NaN), 'US$0.00');
});

// ---------------------------------------------------------------------------
// growth
// ---------------------------------------------------------------------------

test('growth：dayOverride 0 初始狀態', () => {
  const g = computeGrowth(null, Date.now(), { dayOverride: 0 });
  assert.equal(g.ageYears, 25);
  assert.equal(g.humanStage, 'young');
  assert.equal(g.heightFactor, 1);
  assert.equal(g.hairGrey, 0);
  assert.equal(g.petAgeYears, 1);
  assert.equal(g.petStage, 'baby');
  assert.equal(g.plantDays, 0);
  assert.equal(g.plantStage, 'seed');
  assert.equal(g.behavior, 'calm');
});

test('growth：dayOverride 200 與 1000 的寵物／植物階段變化', () => {
  const g200 = computeGrowth(null, 0, { dayOverride: 200 });
  assert.equal(g200.plantDays, 200);
  assert.equal(g200.plantStage, 'bloom');
  assert.equal(g200.petStage, 'baby');
  assert.equal(g200.humanStage, 'young');
  assert.equal(g200.heightFactor, 1);
  assert.equal(g200.hairGrey, 0);
  assert.equal(g200.behavior, 'calm');

  const g1000 = computeGrowth(null, 0, { dayOverride: 1000 });
  assert.equal(g1000.plantStage, 'bloom');
  assert.equal(g1000.petStage, 'adult');
  assert.equal(g1000.humanStage, 'young');
  assert.equal(g1000.behavior, 'calm');
  assert.ok(Math.abs(g1000.ageYears - (25 + 1000 / 365)) < 1e-9);
});

test('growth：五個人物階段、身高倍率、髮白與行為', () => {
  const child = computeGrowth(null, 0, { dayOverride: 0, startAge: 8 });
  assert.equal(child.humanStage, 'child');
  assert.equal(child.heightFactor, 0.78);
  assert.equal(child.hairGrey, 0);
  assert.equal(child.behavior, 'energetic');

  const teen = computeGrowth(null, 0, { dayOverride: 0, startAge: 15 });
  assert.equal(teen.humanStage, 'teen');
  assert.equal(teen.heightFactor, 0.9);
  assert.equal(teen.hairGrey, 0);
  assert.equal(teen.behavior, 'energetic');

  const young = computeGrowth(null, 0, { dayOverride: 0, startAge: 25 });
  assert.equal(young.humanStage, 'young');
  assert.equal(young.heightFactor, 1);
  assert.equal(young.hairGrey, 0);
  assert.equal(young.behavior, 'calm');

  const adult = computeGrowth(null, 0, { dayOverride: 0, startAge: 50 });
  assert.equal(adult.humanStage, 'adult');
  assert.equal(adult.heightFactor, 1.02);
  assert.ok(Math.abs(adult.hairGrey - (50 - 45) / 80) < 1e-9);
  assert.equal(adult.behavior, 'calm');

  const senior = computeGrowth(null, 0, { dayOverride: 0, startAge: 70 });
  assert.equal(senior.humanStage, 'senior');
  assert.equal(senior.heightFactor, 0.97);
  assert.ok(Math.abs(senior.hairGrey - 10 / 25) < 1e-9);
  assert.equal(senior.behavior, 'slow');
});

test('growth：高齡髮白上限 0.8、寵物 senior 與植物階段邊界', () => {
  const veryOld = computeGrowth(null, 0, { dayOverride: 0, startAge: 100 });
  assert.equal(veryOld.humanStage, 'senior');
  assert.equal(veryOld.hairGrey, 0.8);
  assert.equal(veryOld.behavior, 'slow');

  const oldPet = computeGrowth(null, 0, { dayOverride: 365 * 10, petStartAge: 1 });
  assert.equal(oldPet.petStage, 'senior');
  assert.equal(oldPet.plantStage, 'bloom');

  assert.equal(computeGrowth(null, 0, { dayOverride: 0.5 }).plantStage, 'seed');
  assert.equal(computeGrowth(null, 0, { dayOverride: 1 }).plantStage, 'sprout');
  assert.equal(computeGrowth(null, 0, { dayOverride: 2.99 }).plantStage, 'sprout');
  assert.equal(computeGrowth(null, 0, { dayOverride: 3 }).plantStage, 'bud');
  assert.equal(computeGrowth(null, 0, { dayOverride: 5.99 }).plantStage, 'bud');
  assert.equal(computeGrowth(null, 0, { dayOverride: 6 }).plantStage, 'bloom');

  const petAt2 = computeGrowth(null, 0, { dayOverride: 365, petStartAge: 1 });
  assert.ok(petAt2.petAgeYears >= 2);
  assert.equal(petAt2.petStage, 'adult');
  const petAt8 = computeGrowth(null, 0, { dayOverride: 365 * 7, petStartAge: 1 });
  assert.equal(petAt8.petStage, 'senior');
});

test('growth：firstVisitIso 計算天數、無效或未來時間回 0', () => {
  const first = '2026-01-01T00:00:00.000Z';
  const now = Date.parse('2026-01-11T00:00:00.000Z');
  const g = computeGrowth(first, now);
  assert.ok(Math.abs(g.ageYears - (25 + 10 / 365)) < 1e-9);
  assert.equal(g.plantDays, 10);
  assert.equal(g.plantStage, 'bloom');
  assert.equal(g.petStage, 'baby');

  assert.equal(computeGrowth(null, now).plantDays, 0);
  assert.equal(computeGrowth('not-a-date', now).plantDays, 0);
  assert.equal(computeGrowth('2026-02-01T00:00:00.000Z', now).plantDays, 0);
});

test('growth：growthLabel zh/en', () => {
  const stages = ['child', 'teen', 'young', 'adult', 'senior'] as const;
  for (const s of stages) {
    assert.ok(growthLabel(s, 'zh').length > 0);
    assert.ok(growthLabel(s, 'en').length > 0);
    assert.notEqual(growthLabel(s, 'zh'), growthLabel(s, 'en'));
  }
  assert.equal(growthLabel('child', 'zh'), '兒童');
  assert.equal(growthLabel('senior', 'en'), 'Senior');
});

// ---------------------------------------------------------------------------
// sync
// ---------------------------------------------------------------------------

test('sync：collectSnapshot 版本、匯出時間、含資料但不含 aiKey/pkce', () => {
  storage.setItem(KEYS.aiKey, 'sk-secret-should-not-export');
  storage.setItem(KEYS.pkce, 'pkce-secret');
  storage.setItem(KEYS.lang, 'zh');
  storage.setItem(KEYS.demoSeen, '1');
  storage.setItem(KEYS.aiModel, 'openrouter/auto');
  storage.setItem(KEYS.profile, JSON.stringify({ name: '小晨' }));
  storage.setItem(KEYS.world, JSON.stringify({ seed: 42 }));
  storage.setItem(KEYS.customize, JSON.stringify({ character: { hairStyle: 'long' } }));
  storage.setItem(KEYS.petMemory, JSON.stringify({ cat: [{ text: '喵' }] }));

  const fixedNow = 1700000000000;
  const snap = collectSnapshot(fixedNow);
  assert.equal(snap.version, BACKUP_VERSION);
  assert.equal(snap.exportedAt, new Date(fixedNow).toISOString());
  assert.equal(snap.data.lang, 'zh');
  assert.equal(snap.data.demoSeen, '1');
  assert.equal(snap.data.aiModel, 'openrouter/auto');
  assert.deepEqual(snap.data.profile, { name: '小晨' });
  assert.deepEqual(snap.data.world, { seed: 42 });
  assert.deepEqual(snap.data.petMemory, { cat: [{ text: '喵' }] });
  assert.deepEqual(snap.data.tasks, []);
  assert.deepEqual(snap.data.garden, []);
  assert.equal('aiKey' in snap.data, false);
  assert.equal('pkce' in snap.data, false);
  const serialized = JSON.stringify(snap);
  assert.ok(!serialized.includes('sk-secret-should-not-export'));
  assert.ok(!serialized.includes('pkce-secret'));
});

test('sync：validateBackup 檢查物件、版本與 data 型別', () => {
  assert.equal(validateBackup(collectSnapshot()).ok, true);
  assert.equal(validateBackup(null).ok, false);
  assert.equal(validateBackup([]).ok, false);
  assert.equal(validateBackup('text').ok, false);
  assert.equal(validateBackup({ data: {} }).ok, false);
  assert.equal(validateBackup({ version: 2, data: {} }).ok, false);
  assert.equal(validateBackup({ version: 1 }).ok, false);
  assert.equal(validateBackup({ version: 1, data: [] }).ok, false);
  assert.equal(validateBackup({ version: 1, data: null }).ok, false);
  assert.equal(validateBackup({ version: 1, data: 'x' }).ok, false);
  const bad = validateBackup({ version: 1, data: [] });
  assert.ok(bad.error && bad.error.length > 0);
});

test('sync：mergeSnapshots 純函式、remote 覆蓋、物件 shallow merge、陣列取較長', () => {
  const local = {
    lang: 'zh',
    onlyLocal: 'keep',
    world: { a: 1, b: 2 },
    customize: { character: { hairStyle: 'bob' }, updatedAt: 1 },
    profile: { name: 'Local', age: 20 },
    tasks: ['a'],
    products: [{ id: 'p1' }],
    petMemory: {},
  };
  const remote = {
    lang: 'en',
    onlyRemote: 'new',
    world: { b: 3, c: 4 },
    customize: { character: { hairStyle: 'long' } },
    profile: { name: 'Remote' },
    tasks: ['a', 'b', 'c'],
    products: [{ id: 'p1' }],
    petMemory: {},
  };
  const localWorldBefore = JSON.stringify(local.world);
  const merged = mergeSnapshots(local, remote);
  assert.equal(merged.lang, 'en');
  assert.equal(merged.onlyLocal, 'keep');
  assert.equal(merged.onlyRemote, 'new');
  assert.deepEqual(merged.world, { a: 1, b: 3, c: 4 });
  assert.deepEqual(merged.customize, { character: { hairStyle: 'long' }, updatedAt: 1 });
  assert.deepEqual(merged.profile, { name: 'Remote', age: 20 });
  assert.deepEqual(merged.tasks, ['a', 'b', 'c']);
  assert.equal(JSON.stringify(local.world), localWorldBefore);

  const longerLocal = mergeSnapshots(
    { logs: [{ id: 1 }, { id: 2 }] },
    { logs: [{ id: 9 }] },
  );
  assert.deepEqual(longerLocal.logs, [{ id: 1 }, { id: 2 }]);

  const missingRemote = mergeSnapshots({ lang: 'zh' }, { lang: null });
  assert.equal(missingRemote.lang, 'zh');
});

test('sync：mergeSnapshots 合併 petMemory 各寵物陣列去重並取最近 10 筆', () => {
  const local = {
    petMemory: {
      cat: [{ id: 'c1' }, { id: 'c2' }],
      dog: [{ id: 'd1' }],
    },
  };
  const remote = {
    petMemory: {
      cat: [
        { id: 'c2' },
        { id: 'c3' },
        ...Array.from({ length: 10 }, (_, i) => ({ id: `c-n${i}` })),
      ],
      dog: [{ id: 'd1' }],
      rabbit: [{ id: 'r1' }],
    },
  };
  const merged = mergeSnapshots(local, remote);
  const pm = merged.petMemory as Record<string, { id: string }[]>;
  assert.equal(pm.cat.length, 10);
  assert.equal(pm.cat[0].id, 'c-n0');
  assert.equal(pm.cat[9].id, 'c-n9');
  assert.equal(pm.dog.length, 1);
  assert.deepEqual(pm.rabbit, [{ id: 'r1' }]);
  assert.equal(local.petMemory.cat.length, 2);
  assert.equal(remote.petMemory.cat.length, 12);
});

test('sync：applySnapshot 還原允許的 key、不寫入 aiKey/pkce', () => {
  storage.setItem(KEYS.aiKey, 'original-key');
  storage.setItem(KEYS.pkce, 'original-pkce');
  const snap: BackupSnapshot = {
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      lang: 'en',
      profile: { name: 'Restored' },
      customize: { character: { hairStyle: 'curly' } },
      petMemory: { cat: [{ id: 'm1' }] },
      aiKey: 'evil-key',
      pkce: 'evil-pkce',
      unknownKey: 'ignored',
    },
  };
  const res = applySnapshot(snap);
  assert.equal(res.ok, true);
  assert.ok(res.restoredKeys.includes(KEYS.lang));
  assert.ok(res.restoredKeys.includes(KEYS.profile));
  assert.ok(res.restoredKeys.includes(KEYS.customize));
  assert.ok(res.restoredKeys.includes(KEYS.petMemory));
  assert.equal(storage.getItem(KEYS.lang), 'en');
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.profile) as string), { name: 'Restored' });
  assert.equal(storage.getItem(KEYS.aiKey), 'original-key');
  assert.equal(storage.getItem(KEYS.pkce), 'original-pkce');
  assert.equal(storage.getItem('kw_unknownKey'), null);

  const invalid = applySnapshot({ version: 2, exportedAt: '', data: {} } as BackupSnapshot);
  assert.equal(invalid.ok, false);
  assert.deepEqual(invalid.restoredKeys, []);
});

test('sync：exportBackupJson 與 importBackupJson（merge false）清空後完整還原', () => {
  storage.setItem(KEYS.aiKey, 'sk-must-not-export');
  storage.setItem(KEYS.lang, 'zh');
  storage.setItem(KEYS.profile, JSON.stringify({ name: '小晨' }));
  storage.setItem(KEYS.world, JSON.stringify({ seed: 7 }));
  storage.setItem(KEYS.garden, JSON.stringify([{ id: 1, kind: 'rose' }]));
  storage.setItem(KEYS.petMemory, JSON.stringify({ cat: [{ text: '喵' }] }));
  storage.setItem(KEYS.customize, JSON.stringify({ character: { hairStyle: 'long' } }));
  storage.setItem(KEYS.store, JSON.stringify([{ id: 'pack-1' }]));

  const json = exportBackupJson(1700000000000);
  const parsed = JSON.parse(json) as BackupSnapshot;
  assert.equal(parsed.version, 1);
  assert.ok(!json.includes('sk-must-not-export'));

  storage.clear();
  const res = importBackupJson(json);
  assert.equal(res.ok, true);
  assert.ok(res.restoredKeys && res.restoredKeys.length > 0);
  assert.equal(storage.getItem(KEYS.lang), 'zh');
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.profile) as string), { name: '小晨' });
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.world) as string), { seed: 7 });
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.garden) as string), [{ id: 1, kind: 'rose' }]);
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.petMemory) as string), { cat: [{ text: '喵' }] });
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.customize) as string), {
    character: { hairStyle: 'long' },
  });
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.store) as string), [{ id: 'pack-1' }]);
  assert.equal(storage.getItem(KEYS.aiKey), null);

  storage.setItem(KEYS.aiKey, 'kept-after-import');
  const res2 = importBackupJson(json);
  assert.equal(res2.ok, true);
  assert.equal(storage.getItem(KEYS.aiKey), 'kept-after-import');
});

test('sync：importBackupJson merge true 合併本地與遠端資料', () => {
  storage.setItem(KEYS.lang, 'zh');
  storage.setItem(KEYS.world, JSON.stringify({ a: 1 }));
  storage.setItem(KEYS.profile, JSON.stringify({ age: 20 }));
  storage.setItem(KEYS.petMemory, JSON.stringify({ cat: [{ id: 'm1' }] }));

  const remoteSnap: BackupSnapshot = {
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      lang: 'en',
      world: { b: 2 },
      profile: { name: 'Remote' },
      petMemory: { cat: [{ id: 'm2' }] },
      tasks: ['remote-task'],
    },
  };
  const res = importBackupJson(JSON.stringify(remoteSnap), { merge: true });
  assert.equal(res.ok, true);
  assert.equal(storage.getItem(KEYS.lang), 'en');
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.world) as string), { a: 1, b: 2 });
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.profile) as string), {
    age: 20,
    name: 'Remote',
  });
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.petMemory) as string), {
    cat: [{ id: 'm1' }, { id: 'm2' }],
  });
  assert.deepEqual(JSON.parse(storage.getItem(KEYS.tasks) as string), ['remote-task']);
});

test('sync：importBackupJson 非法 JSON／版本／data 回錯誤', () => {
  const badJson = importBackupJson('{not json');
  assert.equal(badJson.ok, false);
  assert.equal(badJson.error, 'invalid_json');

  const badVersion = importBackupJson(JSON.stringify({ version: 2, data: {} }));
  assert.equal(badVersion.ok, false);
  assert.ok(badVersion.error);

  const badData = importBackupJson(JSON.stringify({ version: 1, data: [] }));
  assert.equal(badData.ok, false);
  assert.ok(badData.error);

  const notObject = importBackupJson(JSON.stringify('hello'));
  assert.equal(notObject.ok, false);
});
