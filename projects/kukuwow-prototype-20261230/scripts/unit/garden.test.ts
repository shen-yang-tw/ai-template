// garden.test.ts — Stage 3 庭院種植單元測試（SDD-STAGE3.md §1.8、§2、§7）
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  SEED_KINDS,
  kindKey,
  stageKey,
  getPlantStage,
  getDaysSince,
  getDaysToNextStage,
  getGardenOverride,
  effectiveElapsedDays,
  sowPlot,
  waterPlot,
} from '../../src/lib/garden.ts';

const DAY = 86400000;

test('SEED_KINDS：五種種子與 kindKey 對應', () => {
  assert.deepEqual(SEED_KINDS, ['rose', 'sunflower', 'lavender', 'tomato', 'herb']);
  assert.equal(kindKey('rose'), 'seedRose');
  assert.equal(kindKey('sunflower'), 'seedSunflower');
  assert.equal(kindKey('lavender'), 'seedLavender');
  assert.equal(kindKey('tomato'), 'seedTomato');
  assert.equal(kindKey('herb'), 'seedHerb');
});

test('stageKey：四階段對應 i18n key', () => {
  assert.equal(stageKey('seed'), 'plantStageSeed');
  assert.equal(stageKey('sprout'), 'plantStageSprout');
  assert.equal(stageKey('bud'), 'plantStageBud');
  assert.equal(stageKey('bloom'), 'plantStageBloom');
});

test('getPlantStage：邊界 0／0.99／1／2.99／3／4.99／5', () => {
  assert.equal(getPlantStage(0), 'seed');
  assert.equal(getPlantStage(0.99), 'seed');
  assert.equal(getPlantStage(1), 'sprout');
  assert.equal(getPlantStage(2.99), 'sprout');
  assert.equal(getPlantStage(3), 'bud');
  assert.equal(getPlantStage(4.99), 'bud');
  assert.equal(getPlantStage(5), 'bloom');
  assert.equal(getPlantStage(30), 'bloom');
});

test('getPlantStage：非有限或負數當 0（seed）', () => {
  assert.equal(getPlantStage(-1), 'seed');
  assert.equal(getPlantStage(-100), 'seed');
  assert.equal(getPlantStage(Number.NaN), 'seed');
  assert.equal(getPlantStage(Number.POSITIVE_INFINITY), 'seed');
  assert.equal(getPlantStage(Number.NEGATIVE_INFINITY), 'seed');
});

test('getDaysSince：floor 天數、未來時間與無效輸入回 0', () => {
  const now = 100 * DAY;
  assert.equal(getDaysSince(now, now), 0);
  assert.equal(getDaysSince(now - 2.5 * DAY, now), 2);
  assert.equal(getDaysSince(now - 0.99 * DAY, now), 0);
  assert.equal(getDaysSince(now - 3 * DAY, now), 3);
  assert.equal(getDaysSince(now + DAY, now), 0);
  assert.equal(getDaysSince(Number.NaN, now), 0);
  assert.equal(getDaysSince(now, Number.POSITIVE_INFINITY), 0);
});

test('getDaysToNextStage：下一門檻 1／3／5 天，開花回 0', () => {
  assert.equal(getDaysToNextStage(0), 1);
  assert.equal(getDaysToNextStage(0.5), 1);
  assert.equal(getDaysToNextStage(0.99), 1);
  assert.equal(getDaysToNextStage(1), 2);
  assert.equal(getDaysToNextStage(1.5), 2);
  assert.equal(getDaysToNextStage(2.5), 1);
  assert.equal(getDaysToNextStage(2.99), 1);
  assert.equal(getDaysToNextStage(3), 2);
  assert.equal(getDaysToNextStage(3.5), 2);
  assert.equal(getDaysToNextStage(4.5), 1);
  assert.equal(getDaysToNextStage(4.99), 1);
  assert.equal(getDaysToNextStage(5), 0);
  assert.equal(getDaysToNextStage(12), 0);
  assert.equal(getDaysToNextStage(-2), 1);
  assert.equal(getDaysToNextStage(Number.NaN), 1);
});

test('getGardenOverride：?gardenDay=N 只接受 0–3650 整數', () => {
  assert.equal(getGardenOverride('?gardenDay=0'), 0);
  assert.equal(getGardenOverride('?gardenDay=2'), 2);
  assert.equal(getGardenOverride('?gardenDay=6'), 6);
  assert.equal(getGardenOverride('?gardenDay=3650'), 3650);
  assert.equal(getGardenOverride('gardenDay=3'), 3);
  assert.equal(getGardenOverride('?foo=1&gardenDay=4'), 4);
  assert.equal(getGardenOverride('?gardenDay=3651'), null);
  assert.equal(getGardenOverride('?gardenDay=-1'), null);
  assert.equal(getGardenOverride('?gardenDay=2.5'), null);
  assert.equal(getGardenOverride('?gardenDay=abc'), null);
  assert.equal(getGardenOverride('?gardenDay='), null);
  assert.equal(getGardenOverride('?foo=1'), null);
  assert.equal(getGardenOverride(''), null);
});

test('effectiveElapsedDays：合法 override 優先，否則依真實時間（最低 0）', () => {
  const now = 10 * DAY;
  const plantedAt = 8 * DAY; // 已經過 2 天
  assert.equal(effectiveElapsedDays(plantedAt, now, 6), 6);
  assert.equal(effectiveElapsedDays(plantedAt, now, 0), 0);
  assert.equal(effectiveElapsedDays(plantedAt, now, null), 2);
  assert.equal(effectiveElapsedDays(now - 0.5 * DAY, now, null), 0.5);
  assert.equal(effectiveElapsedDays(now + DAY, now, null), 0);
  assert.equal(effectiveElapsedDays(Number.NaN, now, null), 0);
  assert.equal(effectiveElapsedDays(plantedAt, now, -1), 2);
  assert.equal(effectiveElapsedDays(plantedAt, now, 1.5), 2);
  assert.equal(effectiveElapsedDays(plantedAt, now, Number.NaN), 2);
});

test('effectiveElapsedDays：override 不影響真實階段資料，只改呈現天數', () => {
  const plantedAt = 0;
  const now = 2.5 * DAY;
  assert.equal(getPlantStage(effectiveElapsedDays(plantedAt, now, null)), 'sprout');
  assert.equal(getPlantStage(effectiveElapsedDays(plantedAt, now, 0)), 'seed');
  assert.equal(getPlantStage(effectiveElapsedDays(plantedAt, now, 3)), 'bud');
  assert.equal(getPlantStage(effectiveElapsedDays(plantedAt, now, 6)), 'bloom');
});

test('sowPlot：建立新種植槽（wateredAt 為 null）', () => {
  const plot = sowPlot(1, 'rose', 1000);
  assert.deepEqual(plot, { id: 1, kind: 'rose', plantedAt: 1000, wateredAt: null });
});

test('waterPlot：回傳新物件、更新 wateredAt，不改原物件', () => {
  const original = sowPlot(2, 'tomato', 5000);
  const snapshot = { ...original };
  const watered = waterPlot(original, 9000);

  assert.notEqual(watered, original);
  assert.equal(watered.id, 2);
  assert.equal(watered.kind, 'tomato');
  assert.equal(watered.plantedAt, 5000);
  assert.equal(watered.wateredAt, 9000);
  assert.equal(original.wateredAt, null);
  assert.deepEqual(original, snapshot);

  // 再次澆水也不修改前一個回傳物件
  const wateredAgain = waterPlot(watered, 12000);
  assert.equal(wateredAgain.wateredAt, 12000);
  assert.equal(watered.wateredAt, 9000);
  assert.notEqual(wateredAgain, watered);
});

test('真實時間成長：播種後 0／2／3／5 天對應 seed／sprout／bud／bloom', () => {
  const plot = sowPlot(3, 'sunflower', 0);
  assert.equal(getPlantStage(effectiveElapsedDays(plot.plantedAt, 0, null)), 'seed');
  assert.equal(getPlantStage(effectiveElapsedDays(plot.plantedAt, 2 * DAY, null)), 'sprout');
  assert.equal(getPlantStage(effectiveElapsedDays(plot.plantedAt, 3 * DAY, null)), 'bud');
  assert.equal(getPlantStage(effectiveElapsedDays(plot.plantedAt, 5 * DAY, null)), 'bloom');
});
