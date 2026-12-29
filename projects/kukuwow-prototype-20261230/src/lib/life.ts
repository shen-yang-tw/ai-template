// life.ts — 酷酷窩 Stage 2 M1-Life／M2-LifeState 純函式（見 SDD-STAGE2.md §2、§9）
// 工具鏈限定：僅使用可抹除的 TypeScript 語法（type／interface／function），
// 不使用 enum／namespace，以便 Node 24 `node --test scripts/unit/*.test.ts` 直接執行。

export type Period = 'morning' | 'afternoon' | 'evening' | 'night';

/**
 * 依真實時段小时換算四時段（M1）：
 * 早晨 06–10、午後 11–16、傍晚 17–21、夜晚 22–05。
 * hour 先整數化（截尾）並對 24 取模（負數歸正）；非有限值退回夜晚。
 */
export function getPeriod(hour: number): Period {
  if (!Number.isFinite(hour)) return 'night';
  const h = ((Math.trunc(hour) % 24) + 24) % 24;
  if (h >= 6 && h <= 10) return 'morning';
  if (h >= 11 && h <= 16) return 'afternoon';
  if (h >= 17 && h <= 21) return 'evening';
  return 'night';
}

/** 自 search 字串（可含或不含開頭 '?'）取得參數原始值；缺回 null。 */
function getRawParam(search: string, name: string): string | null {
  if (typeof search !== 'string') return null;
  const qs = search.startsWith('?') ? search.slice(1) : search;
  if (qs.length === 0) return null;
  const params = new URLSearchParams(qs);
  return params.get(name);
}

/** 解析參數為嚴格整數字串（可帶正負號），再轉數值；非法回 null。 */
function parseIntegerParam(search: string, name: string): number | null {
  const raw = getRawParam(search, name);
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (!/^[+-]?\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isInteger(value) ? value : null;
}

/** `?clock=HH` 測試鉤（M1）：僅接受 0–23 整數；非法或缺失回 null（改採真實時間）。 */
export function getClockOverride(search: string): number | null {
  const value = parseIntegerParam(search, 'clock');
  if (value === null || value < 0 || value > 23) return null;
  return value;
}

/** `?day=N` 確定性測試鉤（M2）：僅接受 1–3650 整數；非法或缺失回 null（改採真實首次開啟日）。 */
export function getDayOverride(search: string): number | null {
  const value = parseIntegerParam(search, 'day');
  if (value === null || value < 1 || value > 3650) return null;
  return value;
}

/** 時段對應白話活動文案 i18n key（M1 狀態牌／生活台詞）。 */
export function periodActivityKey(period: Period): string {
  switch (period) {
    case 'morning':
      return 'activityMorning';
    case 'afternoon':
      return 'activityAfternoon';
    case 'evening':
      return 'activityEvening';
    default:
      return 'activityNight';
  }
}

/**
 * 「在一起第 N 天」（M1／M2）：
 * 1. `?day=N` 覆寫合法（1–3650 整數）時優先採用，不改寫使用者真實資料；
 * 2. 否则由首次拜訪 ISO 起算：同日（含不足一天）算第 1 天，滿一天進位；
 * 3. firstVisitIso 缺漏／無效／晚於現在 → 回 1。
 */
export function computeDaysTogether(
  firstVisitIso: string | null,
  nowMs: number,
  overrideDay: number | null
): number {
  if (
    overrideDay !== null &&
    Number.isInteger(overrideDay) &&
    overrideDay >= 1 &&
    overrideDay <= 3650
  ) {
    return overrideDay;
  }
  if (typeof firstVisitIso !== 'string' || firstVisitIso.length === 0) return 1;
  const firstMs = Date.parse(firstVisitIso);
  if (!Number.isFinite(firstMs) || !Number.isFinite(nowMs) || nowMs < firstMs) return 1;
  const elapsedDays = Math.floor((nowMs - firstMs) / 86400000);
  return elapsedDays + 1;
}

/** 植物階段（M2）：1–2 天小芽、3–6 天小盆、7 天以上開花（不製造焦慮）。 */
export function plantStage(days: number): { stage: 'sprout' | 'small' | 'bloom'; i18nKey: string } {
  const d = Number.isFinite(days) ? Math.floor(days) : 0;
  if (d <= 2) return { stage: 'sprout', i18nKey: 'growthPlantSprout' };
  if (d <= 6) return { stage: 'small', i18nKey: 'growthPlantSmall' };
  return { stage: 'bloom', i18nKey: 'growthPlantBloom' };
}

/** 寵物階段（M2）：1–13 天幼貓、14–59 天成貓、60 天以上穩重貓。 */
export function petStage(days: number): { stage: 'kitten' | 'adult' | 'senior'; i18nKey: string } {
  const d = Number.isFinite(days) ? Math.floor(days) : 0;
  if (d <= 13) return { stage: 'kitten', i18nKey: 'growthPetKitten' };
  if (d <= 59) return { stage: 'adult', i18nKey: 'growthPetAdult' };
  return { stage: 'senior', i18nKey: 'growthPetSenior' };
}

/** 親密度等級（M4）：0–9 初識、10–29 熟悉、30–59 好朋友、60+ 摯友。 */
export function affinityLevel(points: number): {
  level: 0 | 1 | 2 | 3;
  i18nKey: 'affinity0' | 'affinity1' | 'affinity2' | 'affinity3';
} {
  const p = Number.isFinite(points) ? points : 0;
  if (p < 10) return { level: 0, i18nKey: 'affinity0' };
  if (p < 30) return { level: 1, i18nKey: 'affinity1' };
  if (p < 60) return { level: 2, i18nKey: 'affinity2' };
  return { level: 3, i18nKey: 'affinity3' };
}

/** 每次互動親密度 +1，夾在 0–100（M4）。 */
export function nextAffinity(points: number): number {
  const p = Number.isFinite(points) ? Math.trunc(points) : 0;
  return Math.min(100, Math.max(0, p + 1));
}

/**
 * 離線返回摘要判斷（M3）：上次拜訪時間有效且經過 ≥30 分鐘才摘要；
 * hours／minutes 為經過時間的小時與剩餘分鐘；未來時間或無效輸入回 false/0/0。
 */
export function describeAway(
  previousVisitMs: number | null,
  nowMs: number
): { shouldSummarize: boolean; hours: number; minutes: number } {
  const noSummary = { shouldSummarize: false, hours: 0, minutes: 0 };
  if (previousVisitMs === null || !Number.isFinite(previousVisitMs) || !Number.isFinite(nowMs)) {
    return noSummary;
  }
  const elapsedMs = nowMs - previousVisitMs;
  if (elapsedMs < 0) return noSummary;
  if (elapsedMs < 30 * 60 * 1000) return noSummary;
  return {
    shouldSummarize: true,
    hours: Math.floor(elapsedMs / 3600000),
    minutes: Math.floor((elapsedMs % 3600000) / 60000),
  };
}
