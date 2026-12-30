// festival.ts — 酷酷窩 Stage 3 節日判斷純函式（見 SDD-STAGE3.md §1.8、§2）
// 工具鏈限定：僅使用可抹除的 TypeScript 語法（type／interface／function），
// 不使用 enum／namespace，以便 Node 24 `node --test scripts/unit/*.test.ts` 直接執行。

export type FestivalId =
  | 'mid_autumn'
  | 'cny'
  | 'lantern'
  | 'dragon_boat'
  | 'qixi'
  | 'christmas'
  | 'new_year'
  | 'none';

export interface FestivalInfo {
  id: FestivalId;
  nameKey: string;
  activityKey: string;
  messageKey: string;
  emoji: string;
}

export const FESTIVALS: Record<Exclude<FestivalId, 'none'>, FestivalInfo> = {
  mid_autumn: {
    id: 'mid_autumn',
    nameKey: 'festivalMidAutumn',
    activityKey: 'festivalActivityMidAutumn',
    messageKey: 'festivalMessageMidAutumn',
    emoji: '🥮',
  },
  cny: {
    id: 'cny',
    nameKey: 'festivalCny',
    activityKey: 'festivalActivityCny',
    messageKey: 'festivalMessageCny',
    emoji: '🎊',
  },
  lantern: {
    id: 'lantern',
    nameKey: 'festivalLantern',
    activityKey: 'festivalActivityLantern',
    messageKey: 'festivalMessageLantern',
    emoji: '🏮',
  },
  dragon_boat: {
    id: 'dragon_boat',
    nameKey: 'festivalDragonBoat',
    activityKey: 'festivalActivityDragonBoat',
    messageKey: 'festivalMessageDragonBoat',
    emoji: '🐉',
  },
  qixi: {
    id: 'qixi',
    nameKey: 'festivalQixi',
    activityKey: 'festivalActivityQixi',
    messageKey: 'festivalMessageQixi',
    emoji: '💫',
  },
  christmas: {
    id: 'christmas',
    nameKey: 'festivalChristmas',
    activityKey: 'festivalActivityChristmas',
    messageKey: 'festivalMessageChristmas',
    emoji: '🎄',
  },
  new_year: {
    id: 'new_year',
    nameKey: 'festivalNewYear',
    activityKey: 'festivalActivityNewYear',
    messageKey: 'festivalMessageNewYear',
    emoji: '🎆',
  },
};

const NO_FESTIVAL: FestivalInfo = {
  id: 'none',
  nameKey: 'festivalNone',
  activityKey: '',
  messageKey: '',
  emoji: '',
};

function parseCalendarNumber(value: string): number {
  if (!/^\d+$/.test(value)) return 0;
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : 0;
}

/** 以瀏覽器／Node 內建 Intl 農曆換算取得農曆月、日；失敗回 { month: 0, day: 0 }。 */
export function getLunarMonthDay(date: Date): { month: number; day: number } {
  try {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
      return { month: 0, day: 0 };
    }
    const formatter = new Intl.DateTimeFormat('en-u-ca-chinese', {
      month: 'numeric',
      day: 'numeric',
    });
    const parts = formatter.formatToParts(date);
    let month = 0;
    let day = 0;
    for (const part of parts) {
      if (part.type === 'month') month = parseCalendarNumber(part.value);
      else if (part.type === 'day') day = parseCalendarNumber(part.value);
    }
    if (month <= 0 || day <= 0) return { month: 0, day: 0 };
    return { month, day };
  } catch {
    return { month: 0, day: 0 };
  }
}

/** 判斷指定日期對應的節日；平日回 id: 'none' 的空節日資訊。 */
export function getFestival(date: Date): FestivalInfo {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return NO_FESTIVAL;
  }

  const month = date.getMonth() + 1;
  const day = date.getDate();

  // 公曆節日優先
  if (month === 1 && day === 1) return FESTIVALS.new_year;
  if (month === 12 && day === 25) return FESTIVALS.christmas;

  // 農曆節日
  const lunar = getLunarMonthDay(date);
  if (lunar.month === 8 && lunar.day === 15) return FESTIVALS.mid_autumn;
  if (lunar.month === 1 && lunar.day === 1) return FESTIVALS.cny;
  if (lunar.month === 1 && lunar.day === 15) return FESTIVALS.lantern;
  if (lunar.month === 5 && lunar.day === 5) return FESTIVALS.dragon_boat;
  if (lunar.month === 7 && lunar.day === 7) return FESTIVALS.qixi;

  return NO_FESTIVAL;
}
