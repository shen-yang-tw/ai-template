// world.test.ts — 物件位置／角度正規化與本機存檔單元測試（node:test）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  clampPercent,
  normalizeAngle,
  sanitizeWorldState,
  getObjectPose,
  setObjectPose,
  loadWorldState,
  saveWorldState,
  isDragGesture,
  stepAngle,
  objectAngleSrc,
} from '../../src/lib/world.ts';
import type { ObjectPose, WorldState } from '../../src/lib/world.ts';
import { KEYS } from '../../src/lib/storage.ts';

function withMockWindow(run: (store: Map<string, string>) => void): void {
  const g = globalThis as unknown as { window?: unknown };
  const prevWindow = g.window;
  const store = new Map<string, string>();
  const localStorage = {
    getItem(key: string): string | null {
      return store.has(key) ? (store.get(key) as string) : null;
    },
    setItem(key: string, value: string): void {
      store.set(key, String(value));
    },
    removeItem(key: string): void {
      store.delete(key);
    },
    clear(): void {
      store.clear();
    },
    key(index: number): string | null {
      return Array.from(store.keys())[index] ?? null;
    },
    get length(): number {
      return store.size;
    },
  };
  g.window = { localStorage };
  try {
    run(store);
  } finally {
    if (prevWindow === undefined) {
      delete g.window;
    } else {
      g.window = prevWindow;
    }
  }
}

test('clampPercent：限制 2..98，非有限數回 50', () => {
  assert.equal(clampPercent(50), 50);
  assert.equal(clampPercent(2), 2);
  assert.equal(clampPercent(98), 98);
  assert.equal(clampPercent(1), 2);
  assert.equal(clampPercent(-10), 2);
  assert.equal(clampPercent(99), 98);
  assert.equal(clampPercent(1000), 98);
  assert.equal(clampPercent(12.5), 12.5);
  assert.equal(clampPercent(Number.NaN), 50);
  assert.equal(clampPercent(Number.POSITIVE_INFINITY), 50);
  assert.equal(clampPercent(Number.NEGATIVE_INFINITY), 50);
});

test('normalizeAngle：0..359 整數 mod 360', () => {
  assert.equal(normalizeAngle(0), 0);
  assert.equal(normalizeAngle(45), 45);
  assert.equal(normalizeAngle(90), 90);
  assert.equal(normalizeAngle(359), 359);
  assert.equal(normalizeAngle(360), 0);
  assert.equal(normalizeAngle(370), 10);
  assert.equal(normalizeAngle(720), 0);
  assert.equal(normalizeAngle(-1), 359);
  assert.equal(normalizeAngle(-90), 270);
  assert.equal(normalizeAngle(-360), 0);
  assert.equal(normalizeAngle(-370), 350);
  assert.equal(normalizeAngle(Number.NaN), 0);
  assert.equal(normalizeAngle(Number.POSITIVE_INFINITY), 0);
  for (const a of [-1000, -45.6, 0, 89.4, 123.4, 359.6, 1000]) {
    const n = normalizeAngle(a);
    assert.equal(Number.isInteger(n), true, String(a));
    assert.ok(n >= 0 && n <= 359, String(a));
  }
});

test('sanitizeWorldState：非物件或陣列回空物件', () => {
  for (const raw of [null, undefined, 0, 'text', true, [], [1, 2], Number.NaN]) {
    assert.deepEqual(sanitizeWorldState(raw), {});
  }
});

test('sanitizeWorldState：只保留合法物件、x/y clamp、angle normalize', () => {
  const raw = {
    living: {
      sofa: { x: 1, y: 120, angle: 370 },
      lamp: { x: 50.5, y: 20.5, angle: -90 },
      badX: { x: '10', y: 20, angle: 0 },
      badY: { x: 10, y: null, angle: 0 },
      badAngle: { x: 10, y: 20, angle: Number.NaN },
      missing: { x: 10, y: 20 },
      notObject: 42,
      arr: [1, 2, 3],
      inf: { x: Number.POSITIVE_INFINITY, y: 20, angle: 0 },
    },
    bedroom: {
      bed: { x: 40, y: 60, angle: 180, extra: 'ignored' },
    },
    broken: 'not-a-scene',
    emptyScene: {},
    arrayScene: [{ x: 1, y: 2, angle: 3 }],
  };
  const clean = sanitizeWorldState(raw);
  assert.deepEqual(clean, {
    living: {
      sofa: { x: 2, y: 98, angle: 10 },
      lamp: { x: 50.5, y: 20.5, angle: 270 },
    },
    bedroom: {
      bed: { x: 40, y: 60, angle: 180 },
    },
  });
  assert.deepEqual(clean.living.sofa, { x: 2, y: 98, angle: 10 });
  assert.equal('extra' in clean.bedroom.bed, false);
});

test('getObjectPose：有合法存檔回正規化值，否則回 fallback 副本', () => {
  const state: WorldState = {
    living: {
      sofa: { x: 1, y: 200, angle: 725 },
    },
  };
  const saved = getObjectPose(state, 'living', 'sofa', { x: 50, y: 50, angle: 0 });
  assert.deepEqual(saved, { x: 2, y: 98, angle: 5 });

  const fallback: ObjectPose = { x: 30, y: 40, angle: 90 };
  const missingScene = getObjectPose(state, 'kitchen', 'sofa', fallback);
  assert.deepEqual(missingScene, fallback);
  assert.notEqual(missingScene, fallback);

  const missingId = getObjectPose(state, 'living', 'chair', fallback);
  assert.deepEqual(missingId, fallback);
});

test('getObjectPose：非法或非有限數存檔一律回 fallback', () => {
  const badStates: unknown[] = [
    { living: { sofa: { x: Number.NaN, y: 20, angle: 0 } } },
    { living: { sofa: { x: 20, y: Number.POSITIVE_INFINITY, angle: 0 } } },
    { living: { sofa: { x: 20, y: 30, angle: '90' } } },
    { living: { sofa: null } },
    { living: [] },
  ];
  const fallback: ObjectPose = { x: 10, y: 20, angle: 30 };
  for (const raw of badStates) {
    const res = getObjectPose(raw as WorldState, 'living', 'sofa', fallback);
    assert.deepEqual(res, fallback);
  }
});

test('setObjectPose：回傳新物件、不修改原 state，並 clamp/normalize', () => {
  const original: WorldState = {
    living: {
      sofa: { x: 50, y: 50, angle: 0 },
      lamp: { x: 80, y: 40, angle: 90 },
    },
    kitchen: {
      fridge: { x: 70, y: 60, angle: 180 },
    },
  };
  const snapshot = JSON.parse(JSON.stringify(original)) as WorldState;

  const next = setObjectPose(original, 'living', 'sofa', { x: 150, y: -5, angle: 725 });
  assert.notEqual(next, original);
  assert.notEqual(next.living, original.living);
  assert.notEqual(next.living.sofa, original.living.sofa);
  assert.deepEqual(original, snapshot);
  assert.deepEqual(next.living.sofa, { x: 98, y: 2, angle: 5 });
  assert.deepEqual(next.living.lamp, { x: 80, y: 40, angle: 90 });
  assert.deepEqual(next.kitchen, { fridge: { x: 70, y: 60, angle: 180 } });
});

test('setObjectPose：部分更新保留其他欄位並可用 fallback／預設值', () => {
  const state: WorldState = {
    living: { sofa: { x: 40, y: 60, angle: 90 } },
  };
  const moved = setObjectPose(state, 'living', 'sofa', { x: 20 });
  assert.deepEqual(moved.living.sofa, { x: 20, y: 60, angle: 90 });

  const rotated = setObjectPose(moved, 'living', 'sofa', { angle: -90 });
  assert.deepEqual(rotated.living.sofa, { x: 20, y: 60, angle: 270 });

  const withFallback = setObjectPose({}, 'bedroom', 'bed', { y: 70 }, { x: 30, y: 40, angle: 180 });
  assert.deepEqual(withFallback.bedroom.bed, { x: 30, y: 70, angle: 180 });

  const noFallback = setObjectPose({}, 'bedroom', 'bed', {});
  assert.deepEqual(noFallback.bedroom.bed, { x: 50, y: 50, angle: 0 });
});

test('setObjectPose：非有限數座標／角度安全處理', () => {
  const next = setObjectPose({}, 'living', 'sofa', {
    x: Number.NaN,
    y: Number.POSITIVE_INFINITY,
    angle: Number.NaN,
  });
  assert.deepEqual(next.living.sofa, { x: 50, y: 50, angle: 0 });
});

test('loadWorldState：Node 無 window 時安全回傳空物件', () => {
  assert.equal(typeof (globalThis as { window?: unknown }).window, 'undefined');
  assert.deepEqual(loadWorldState(), {});
});

test('saveWorldState：Node 無 window 時安全略過，不拋錯', () => {
  assert.doesNotThrow(() => {
    saveWorldState({ living: { sofa: { x: 50, y: 50, angle: 0 } } });
  });
});

test('loadWorldState：讀取 KEYS.world 並清理非法資料', () => {
  withMockWindow((store) => {
    store.set(
      KEYS.world,
      JSON.stringify({
        living: {
          sofa: { x: 0, y: 150, angle: 730 },
          bad: { x: 'oops', y: 10, angle: 0 },
        },
        kitchen: {},
        broken: 123,
      }),
    );
    const loaded = loadWorldState();
    assert.deepEqual(loaded, {
      living: { sofa: { x: 2, y: 98, angle: 10 } },
    });
  });
});

test('loadWorldState：JSON 解析失敗或非物件回空物件', () => {
  withMockWindow((store) => {
    store.set(KEYS.world, '{not-json');
    assert.deepEqual(loadWorldState(), {});

    store.set(KEYS.world, JSON.stringify([]));
    assert.deepEqual(loadWorldState(), {});

    store.set(KEYS.world, JSON.stringify(null));
    assert.deepEqual(loadWorldState(), {});
  });
});

test('saveWorldState：寫入 KEYS.world 且可被 loadWorldState 讀回', () => {
  withMockWindow((store) => {
    const state: WorldState = {
      living: {
        sofa: { x: 12.5, y: 87.5, angle: 270 },
      },
      courtyard: {
        sprite: { x: 50, y: 34, angle: 0 },
      },
    };
    saveWorldState(state);
    const raw = store.get(KEYS.world);
    assert.ok(raw);
    assert.deepEqual(JSON.parse(raw as string), state);
    assert.deepEqual(loadWorldState(), state);
  });
});

test('storage.ts 在無 window 時 readJSON 回 fallback', () => {
  assert.equal(typeof (globalThis as { window?: unknown }).window, 'undefined');
  assert.deepEqual(loadWorldState(), {});
});

test('isDragGesture：移動距離 >= 6px 且 duration >= 0 才算拖曳', () => {
  assert.equal(isDragGesture(6, 0, 0), true);
  assert.equal(isDragGesture(0, 6, 500), true);
  assert.equal(isDragGesture(3, 4, 1000), false);
  assert.equal(isDragGesture(6, 8, 100), true);
  assert.equal(isDragGesture(6, 8, 349), true);
  assert.equal(isDragGesture(5.9, 0, 1000), false);
  assert.equal(isDragGesture(0, 0, 1000), false);
  assert.equal(isDragGesture(0, 0, 0), false);
  assert.equal(isDragGesture(10, 0, -1), false);
  assert.equal(isDragGesture(Number.NaN, 0, 100), false);
  assert.equal(isDragGesture(10, 0, Number.NaN), false);
});

test('stepAngle：角度加增量後正規化至 0..359', () => {
  assert.equal(stepAngle(0, 90), 90);
  assert.equal(stepAngle(350, 20), 10);
  assert.equal(stepAngle(0, -90), 270);
  assert.equal(stepAngle(359, 1), 0);
  assert.equal(stepAngle(45, 370), 55);
  assert.equal(stepAngle(90, 0), 90);
  assert.equal(stepAngle(Number.NaN, 10), 0);
});

test('objectAngleSrc：依角度四捨五入方向組出 -front/right/back/left.webp', () => {
  const base = 'assets/stage4/sprites/sprite';
  assert.equal(objectAngleSrc(base, 0), `${base}-front.webp`);
  assert.equal(objectAngleSrc(base, 45), `${base}-front.webp`);
  assert.equal(objectAngleSrc(base, 90), `${base}-right.webp`);
  assert.equal(objectAngleSrc(base, 135), `${base}-right.webp`);
  assert.equal(objectAngleSrc(base, 180), `${base}-back.webp`);
  assert.equal(objectAngleSrc(base, 225), `${base}-back.webp`);
  assert.equal(objectAngleSrc(base, 270), `${base}-left.webp`);
  assert.equal(objectAngleSrc(base, 359), `${base}-left.webp`);
  assert.equal(objectAngleSrc(base, 360), `${base}-front.webp`);
  assert.equal(objectAngleSrc(base, -90), `${base}-left.webp`);
  assert.equal(objectAngleSrc(base, Number.NaN), `${base}-front.webp`);
});

test('world.ts 原始碼未使用禁用 APIs', () => {
  const source = readFileSync(new URL('../../src/lib/world.ts', import.meta.url), 'utf8');
  const forbidden = [
    ['ev', 'al('].join(''),
    ['new ', 'Fun', 'ction'].join(''),
    ['inner', 'HTML'].join(''),
  ];
  for (const token of forbidden) {
    assert.equal(source.includes(token), false, `source should not contain ${token}`);
  }
});
