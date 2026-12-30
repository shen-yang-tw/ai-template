// garden.ts — 酷酷窩 Stage 3 庭院種植純函式（見 SDD-STAGE3.md §1.8、§2）
// 工具鏈限定：僅使用可抹除的 TypeScript 語法（type／interface／function），
// 不使用 enum／namespace，以便 Node 24 `node --test scripts/unit/*.test.ts` 直接執行。

export type SeedKind = 'rose' | 'sunflower' | 'lavender' | 'tomato' | 'herb';
export type PlantStage = 'seed' | 'sprout' | 'bud' | 'bloom';

export interface GardenPlot {
  id: number;
  kind: SeedKind;
  plantedAt: number;
  wateredAt: number | null;
}

export const SEED_KINDS: SeedKind[] = ['rose', 'sunflower', 'lavender', 'tomato', 'herb'];

const DAY_MS = 86400000;

const KIND_KEYS: Record<SeedKind, string> = {
  rose: 'seedRose',
  sunflower: 'seedSunflower',
  lavender: 'seedLavender',
  tomato: 'seedTomato',
  herb: 'seedHerb',
};

const STAGE_KEYS: Record<PlantStage, string> = {
  seed: 'plantStageSeed',
  sprout: 'plantStageSprout',
  bud: 'plantStageBud',
  bloom: 'plantStageBloom',
};

export function kindKey(kind: SeedKind): string {
  return KIND_KEYS[kind] ?? 'seedRose';
}

export function stageKey(stage: PlantStage): string {
  return STAGE_KEYS[stage] ?? 'plantStageSeed';
}

function normalizeElapsed(elapsedDays: number): number {
  return Number.isFinite(elapsedDays) && elapsedDays > 0 ? elapsedDays : 0;
}

/** 依真實經過天數換算階段：<1 種子、<3 發芽、<5 花苞、>=5 開花。 */
export function getPlantStage(elapsedDays: number): PlantStage {
  const elapsed = normalizeElapsed(elapsedDays);
  if (elapsed < 1) return 'seed';
  if (elapsed < 3) return 'sprout';
  if (elapsed < 5) return 'bud';
  return 'bloom';
}

/** 自 plantedAt 起算的完整經過天數（無條件捨去、最低 0；無效回 0）。 */
export function getDaysSince(plantedAt: number, nowMs: number): number {
  if (!Number.isFinite(plantedAt) || !Number.isFinite(nowMs)) return 0;
  const diff = nowMs - plantedAt;
  if (!Number.isFinite(diff) || diff <= 0) return 0;
  return Math.floor(diff / DAY_MS);
}

/** 距離下一個階段還有幾天（門檻 1／3／5 天；已開花回 0）。 */
export function getDaysToNextStage(elapsedDays: number): number {
  const elapsed = normalizeElapsed(elapsedDays);
  if (elapsed < 1) return Math.ceil(1 - elapsed);
  if (elapsed < 3) return Math.ceil(3 - elapsed);
  if (elapsed < 5) return Math.ceil(5 - elapsed);
  return 0;
}

/** `?gardenDay=N` 測試鉤：僅接受 0–3650 整數；非法或缺失回 null。 */
export function getGardenOverride(search: string): number | null {
  if (typeof search !== 'string') return null;
  const qs = search.startsWith('?') ? search.slice(1) : search;
  if (qs.length === 0) return null;
  const raw = new URLSearchParams(qs).get('gardenDay');
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isInteger(value) || value < 0 || value > 3650) return null;
  return value;
}

/**
 * 實際呈現用經過天數：
 * override 為合法整數 0–3650 時優先採用（僅影響顯示，不改寫 plantedAt）；
 * 否則以 (nowMs - plantedAt) / 一天 計算，最低 0，無效回 0。
 */
export function effectiveElapsedDays(
  plantedAt: number,
  nowMs: number,
  override: number | null,
): number {
  if (
    override !== null &&
    Number.isInteger(override) &&
    override >= 0 &&
    override <= 3650
  ) {
    return override;
  }
  if (!Number.isFinite(plantedAt) || !Number.isFinite(nowMs)) return 0;
  const diff = nowMs - plantedAt;
  if (!Number.isFinite(diff) || diff <= 0) return 0;
  return diff / DAY_MS;
}

export function sowPlot(id: number, kind: SeedKind, nowMs: number): GardenPlot {
  return {
    id,
    kind,
    plantedAt: nowMs,
    wateredAt: null,
  };
}

/** 回傳新物件並設定 wateredAt；不改動原 plot。 */
export function waterPlot(plot: GardenPlot, nowMs: number): GardenPlot {
  return {
    ...plot,
    wateredAt: nowMs,
  };
}
