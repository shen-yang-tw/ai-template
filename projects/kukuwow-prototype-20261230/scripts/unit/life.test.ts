// life.test.ts — M1/M2 純函式單元測試（SDD-STAGE2.md §9：node --test scripts/unit/*.test.ts）
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getPeriod,
  getClockOverride,
  getDayOverride,
  periodActivityKey,
  computeDaysTogether,
  plantStage,
  petStage,
  affinityLevel,
  nextAffinity,
  describeAway,
} from '../../src/lib/life.ts';

const HOUR = 3600000;
const MIN = 60000;

test('getPeriod：四時段邊界（早晨 6–10／午後 11–16／傍晚 17–21／夜晚 22–5）', () => {
  assert.equal(getPeriod(6), 'morning');
  assert.equal(getPeriod(8), 'morning');
  assert.equal(getPeriod(10), 'morning');
  assert.equal(getPeriod(11), 'afternoon');
  assert.equal(getPeriod(14), 'afternoon');
  assert.equal(getPeriod(16), 'afternoon');
  assert.equal(getPeriod(17), 'evening');
  assert.equal(getPeriod(19), 'evening');
  assert.equal(getPeriod(21), 'evening');
  assert.equal(getPeriod(22), 'night');
  assert.equal(getPeriod(23), 'night');
  assert.equal(getPeriod(0), 'night');
  assert.equal(getPeriod(3), 'night');
  assert.equal(getPeriod(5), 'night');
});

test('getPeriod：hour 對 24 取模並整數化（含負數與小數）', () => {
  assert.equal(getPeriod(24), 'night'); // 24 % 24 = 0 → 夜晚
  assert.equal(getPeriod(25), 'night'); // 25 % 24 = 1
  assert.equal(getPeriod(30), 'morning'); // 30 % 24 = 6
  assert.equal(getPeriod(-1), 'night'); // -1 → 23
  assert.equal(getPeriod(-14), 'morning'); // -14 → 10
  assert.equal(getPeriod(8.9), 'morning'); // 截尾 8
  assert.equal(getPeriod(21.7), 'evening'); // 截尾 21
});

test('getClockOverride：合法 0–23 整數；非法/缺回 null', () => {
  assert.equal(getClockOverride('?clock=08'), 8);
  assert.equal(getClockOverride('?clock=0'), 0);
  assert.equal(getClockOverride('?clock=23'), 23);
  assert.equal(getClockOverride('clock=9'), 9); // 可不含 '?'
  assert.equal(getClockOverride('?day=5&clock=22'), 22); // 多參數
  assert.equal(getClockOverride('?clock=24'), null);
  assert.equal(getClockOverride('?clock=-1'), null);
  assert.equal(getClockOverride('?clock=8.5'), null);
  assert.equal(getClockOverride('?clock=abc'), null);
  assert.equal(getClockOverride('?clock='), null);
  assert.equal(getClockOverride(''), null);
  assert.equal(getClockOverride('?foo=1'), null);
});

test('getDayOverride：合法 1–3650 整數；非法/缺回 null', () => {
  assert.equal(getDayOverride('?day=1'), 1);
  assert.equal(getDayOverride('?day=20'), 20);
  assert.equal(getDayOverride('?day=3650'), 3650);
  assert.equal(getDayOverride('day=5'), 5);
  assert.equal(getDayOverride('?day=0'), null);
  assert.equal(getDayOverride('?day=3651'), null);
  assert.equal(getDayOverride('?day=-5'), null);
  assert.equal(getDayOverride('?day=1.5'), null);
  assert.equal(getDayOverride('?day=x'), null);
  assert.equal(getDayOverride('?day='), null);
  assert.equal(getDayOverride(''), null);
});

test('periodActivityKey：四時段對應文案 key', () => {
  assert.equal(periodActivityKey('morning'), 'activityMorning');
  assert.equal(periodActivityKey('afternoon'), 'activityAfternoon');
  assert.equal(periodActivityKey('evening'), 'activityEvening');
  assert.equal(periodActivityKey('night'), 'activityNight');
});

test('computeDaysTogether：override 合法優先，不改寫真實資料', () => {
  const now = Date.parse('2026-06-10T12:00:00Z');
  const first = '2026-06-01T00:00:00Z';
  assert.equal(computeDaysTogether(first, now, 5), 5);
  assert.equal(computeDaysTogether(first, now, 3650), 3650);
  assert.equal(computeDaysTogether(first, now, 0), 10); // override 非法→退回真實起算（6/1→6/10 = 第 10 天）
  assert.equal(computeDaysTogether(first, now, 3651), 10);
});

test('computeDaysTogether：首次拜訪起算（不足一天算第 1 天；無效回 1）', () => {
  const now = Date.parse('2026-06-10T12:00:00Z');
  assert.equal(computeDaysTogether(null, now, null), 1);
  assert.equal(computeDaysTogether('not-a-date', now, null), 1);
  assert.equal(computeDaysTogether('', now, null), 1);
  assert.equal(computeDaysTogether('2026-06-10T11:00:00Z', now, null), 1); // 1 小時 → 第 1 天
  assert.equal(computeDaysTogether('2026-06-09T12:00:00Z', now, null), 2); // 恰滿一天 → 第 2 天
  assert.equal(computeDaysTogether('2026-06-08T12:01:00Z', now, null), 2); // 接近 2 天但不足 → 第 2 天
  assert.equal(computeDaysTogether('2026-06-08T12:00:00Z', now, null), 3); // 恰滿两天 → 第 3 天
  assert.equal(computeDaysTogether('2026-06-11T00:00:00Z', now, null), 1); // 未來時間 → 1
});

test('plantStage：1–2 小芽、3–6 小盆、>=7 開花（含 i18nKey）', () => {
  assert.deepEqual(plantStage(1), { stage: 'sprout', i18nKey: 'growthPlantSprout' });
  assert.deepEqual(plantStage(2), { stage: 'sprout', i18nKey: 'growthPlantSprout' });
  assert.deepEqual(plantStage(3), { stage: 'small', i18nKey: 'growthPlantSmall' });
  assert.deepEqual(plantStage(6), { stage: 'small', i18nKey: 'growthPlantSmall' });
  assert.deepEqual(plantStage(7), { stage: 'bloom', i18nKey: 'growthPlantBloom' });
  assert.deepEqual(plantStage(300), { stage: 'bloom', i18nKey: 'growthPlantBloom' });
});

test('petStage：1–13 幼貓、14–59 成貓、>=60 穩重貓（含 i18nKey）', () => {
  assert.deepEqual(petStage(1), { stage: 'kitten', i18nKey: 'growthPetKitten' });
  assert.deepEqual(petStage(13), { stage: 'kitten', i18nKey: 'growthPetKitten' });
  assert.deepEqual(petStage(14), { stage: 'adult', i18nKey: 'growthPetAdult' });
  assert.deepEqual(petStage(59), { stage: 'adult', i18nKey: 'growthPetAdult' });
  assert.deepEqual(petStage(60), { stage: 'senior', i18nKey: 'growthPetSenior' });
  assert.deepEqual(petStage(70), { stage: 'senior', i18nKey: 'growthPetSenior' });
});

test('affinityLevel：0–9／10–29／30–59／60+ 四級與 key', () => {
  assert.deepEqual(affinityLevel(0), { level: 0, i18nKey: 'affinity0' });
  assert.deepEqual(affinityLevel(9), { level: 0, i18nKey: 'affinity0' });
  assert.deepEqual(affinityLevel(10), { level: 1, i18nKey: 'affinity1' });
  assert.deepEqual(affinityLevel(29), { level: 1, i18nKey: 'affinity1' });
  assert.deepEqual(affinityLevel(30), { level: 2, i18nKey: 'affinity2' });
  assert.deepEqual(affinityLevel(59), { level: 2, i18nKey: 'affinity2' });
  assert.deepEqual(affinityLevel(60), { level: 3, i18nKey: 'affinity3' });
  assert.deepEqual(affinityLevel(100), { level: 3, i18nKey: 'affinity3' });
});

test('nextAffinity：+1 並夾在 0–100', () => {
  assert.equal(nextAffinity(0), 1);
  assert.equal(nextAffinity(59), 60);
  assert.equal(nextAffinity(99), 100);
  assert.equal(nextAffinity(100), 100);
  assert.equal(nextAffinity(-10), 0); // -9 夾回 0
});

test('describeAway：>=30 分鐘才摘要；29 分鐘與未來時間回 false/0/0', () => {
  const now = Date.parse('2026-06-10T12:00:00Z');
  assert.deepEqual(describeAway(null, now), { shouldSummarize: false, hours: 0, minutes: 0 });
  assert.deepEqual(describeAway(Number.NaN, now), { shouldSummarize: false, hours: 0, minutes: 0 });
  // 29 分鐘：不摘要
  assert.deepEqual(describeAway(now - 29 * MIN, now), {
    shouldSummarize: false,
    hours: 0,
    minutes: 0,
  });
  // 恰 30 分鐘：摘要，0 小時 30 分
  assert.deepEqual(describeAway(now - 30 * MIN, now), {
    shouldSummarize: true,
    hours: 0,
    minutes: 30,
  });
  // 1 小時 35 分
  assert.deepEqual(describeAway(now - (HOUR + 35 * MIN), now), {
    shouldSummarize: true,
    hours: 1,
    minutes: 35,
  });
  // 25 小時 30 分
  assert.deepEqual(describeAway(now - (25 * HOUR + 30 * MIN), now), {
    shouldSummarize: true,
    hours: 25,
    minutes: 30,
  });
  // 未來時間（previous > now）：不摘要
  assert.deepEqual(describeAway(now + 60 * MIN, now), {
    shouldSummarize: false,
    hours: 0,
    minutes: 0,
  });
});
