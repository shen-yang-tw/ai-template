// growth.ts — Stage 5 時間成長：人物年齡階段、外型變化、寵物與植物狀態

export type HumanStage = 'child' | 'teen' | 'young' | 'adult' | 'senior';

export interface GrowthState {
  ageYears: number;
  humanStage: HumanStage;
  heightFactor: number;
  hairGrey: number;
  petAgeYears: number;
  petStage: 'baby' | 'adult' | 'senior';
  plantDays: number;
  plantStage: 'seed' | 'sprout' | 'bud' | 'bloom';
  behavior: 'energetic' | 'calm' | 'slow';
}

const DAY_MS = 86400000;

function humanStageOf(ageYears: number): HumanStage {
  if (ageYears < 13) return 'child';
  if (ageYears < 20) return 'teen';
  if (ageYears < 35) return 'young';
  if (ageYears < 60) return 'adult';
  return 'senior';
}

function heightFactorOf(stage: HumanStage): number {
  switch (stage) {
    case 'child':
      return 0.78;
    case 'teen':
      return 0.9;
    case 'young':
      return 1;
    case 'adult':
      return 1.02;
    case 'senior':
      return 0.97;
    default:
      return 1;
  }
}

export function computeGrowth(
  firstVisitIso: string | null,
  nowMs: number,
  opts?: { dayOverride?: number | null; startAge?: number; petStartAge?: number },
): GrowthState {
  let elapsedDays = 0;
  if (
    opts?.dayOverride !== undefined &&
    opts.dayOverride !== null &&
    Number.isFinite(opts.dayOverride)
  ) {
    elapsedDays = Math.max(0, opts.dayOverride);
  } else if (typeof firstVisitIso === 'string' && firstVisitIso.length > 0) {
    const parsed = Date.parse(firstVisitIso);
    if (Number.isFinite(parsed) && Number.isFinite(nowMs)) {
      elapsedDays = Math.max(0, Math.floor((nowMs - parsed) / DAY_MS));
    }
  }

  const startAge =
    typeof opts?.startAge === 'number' && Number.isFinite(opts.startAge) ? opts.startAge : 25;
  const petStartAge =
    typeof opts?.petStartAge === 'number' && Number.isFinite(opts.petStartAge)
      ? opts.petStartAge
      : 1;

  const ageYears = startAge + elapsedDays / 365;
  const humanStage = humanStageOf(ageYears);
  const heightFactor = heightFactorOf(humanStage);

  let hairGrey = 0;
  if (humanStage === 'senior') {
    hairGrey = Math.min(0.8, Math.max(0, (ageYears - 60) / 25));
  } else if (humanStage === 'adult') {
    hairGrey = Math.max(0, (ageYears - 45) / 80);
  }

  const petAgeYears = petStartAge + elapsedDays / 365;
  const petStage: GrowthState['petStage'] =
    petAgeYears < 2 ? 'baby' : petAgeYears < 8 ? 'adult' : 'senior';

  const plantDays = elapsedDays;
  const plantStage: GrowthState['plantStage'] =
    plantDays < 1 ? 'seed' : plantDays < 3 ? 'sprout' : plantDays < 6 ? 'bud' : 'bloom';

  const behavior: GrowthState['behavior'] =
    ageYears < 20 ? 'energetic' : ageYears < 60 ? 'calm' : 'slow';

  return {
    ageYears,
    humanStage,
    heightFactor,
    hairGrey,
    petAgeYears,
    petStage,
    plantDays,
    plantStage,
    behavior,
  };
}

const GROWTH_LABELS: Record<HumanStage, { zh: string; en: string }> = {
  child: { zh: '兒童', en: 'Child' },
  teen: { zh: '青少年', en: 'Teen' },
  young: { zh: '青年', en: 'Young adult' },
  adult: { zh: '成人', en: 'Adult' },
  senior: { zh: '長者', en: 'Senior' },
};

export function growthLabel(stage: HumanStage, lang: 'zh' | 'en'): string {
  const label = GROWTH_LABELS[stage] ?? GROWTH_LABELS.young;
  return lang === 'en' ? label.en : label.zh;
}
