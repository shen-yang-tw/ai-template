/** 酷酷窩第三階段：人物台詞鍵與基本資料（純資料／純函式）。 */
import type { Period } from './life';

export type CharacterId = 'male' | 'female';

export const CHARACTER_IDS: CharacterId[] = ['male', 'female'];

export function characterAsset(id: CharacterId): string {
  return id === 'male' ? 'assets/stage3/char-male.webp' : 'assets/stage3/char-female.webp';
}

export function characterNameKey(id: CharacterId): string {
  return id === 'male' ? 'characterMaleName' : 'characterFemaleName';
}

export function periodCap(period: Period): string {
  return period === 'morning'
    ? 'Morning'
    : period === 'afternoon'
      ? 'Afternoon'
      : period === 'evening'
        ? 'Evening'
        : 'Night';
}

/** 依人物與時段回傳 2 句招呼台詞的 i18n key。 */
export function characterGreetingKeys(id: CharacterId, period: Period): string[] {
  const p = periodCap(period);
  return [`charGreet${p}1`, `charGreet${p}2`];
}

/** 底部對話框對人物說話時的本機回覆 key（依親密度等級選句，個人物件由 UI 帶入名字）。 */
export function characterReplyKeys(level: number): string[] {
  if (level >= 2) return ['charReplyClose1', 'charReplyClose2', 'charReplyClose3'];
  if (level >= 1) return ['charReplyWarm1', 'charReplyWarm2', 'charReplyWarm3'];
  return ['charReplyNew1', 'charReplyNew2', 'charReplyNew3'];
}
