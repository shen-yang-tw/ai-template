// dlp.ts — 酷酷窩 Stage 2 M7-DLP 敏感資料護欄純函式（見 SDD-STAGE2.md §2 M7、§9）
// 送出真實 AI 前掃描使用者輸入；命中即 Fail-Closed 不送出。
// 僅使用可抹除的 TypeScript 語法（type／interface／function），不用 enum／namespace。

export type SensitiveType = 'taiwan_id' | 'credit_card' | 'password' | 'api_key' | 'private_key';

export interface SensitiveFinding {
  type: SensitiveType;
}

/**
 * Luhn 檢查：digits 需為純數字字串，從右往左每第二位 ×2（>9 減 9），總和 % 10 === 0 為有效。
 * 非純數字字串（含空字串）一律回 false。
 */
export function luhnValid(digits: string): boolean {
  if (typeof digits !== 'string' || !/^\d+$/.test(digits)) return false;
  let sum = 0;
  const parity = digits.length % 2;
  for (let i = 0; i < digits.length; i += 1) {
    let d = Number(digits[i]);
    if (i % 2 === parity) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/**
 * 偵測敏感資料並依類型去重回傳（同一類型出現多次只記一筆）。
 * 規則（M7）：
 * - 台灣身分證：英字開頭 + 1/2 + 8 位數字，前後不得再接英數字（避免誤傷長字串）。
 * - 信用卡：13–19 碼數字（數字間可有一個空格或連字符）且通過 Luhn。
 * - 密碼：password/passwd/密碼 + ：= 冒號 + 非空白值。
 * - API key：sk- 開頭 ≥16 碼，或 api_key/apiKey/API-KEY + ：= + ≥12 碼值（可帶引號）。
 * - 私鑰：-----BEGIN ... PRIVATE KEY----- 片段。
 * 一般句子（如「幫我整理昨天的檔案」）不得誤報。
 */
export function detectSensitive(input: string): SensitiveFinding[] {
  if (typeof input !== 'string' || input.length === 0) return [];
  const findings: SensitiveFinding[] = [];
  const push = (type: SensitiveType): void => {
    if (!findings.some((f) => f.type === type)) findings.push({ type });
  };

  if (/(?:^|[^A-Za-z0-9])([A-Za-z][12]\d{8})(?=$|[^A-Za-z0-9])/.test(input)) {
    push('taiwan_id');
  }

  const cardRe = /(?<![0-9-])(\d(?: |-)?(?:\d(?: |-)?){11,17}\d)(?![0-9-])/g;
  for (const match of input.matchAll(cardRe)) {
    const digits = match[1].replace(/[ -]/g, '');
    if (digits.length >= 13 && digits.length <= 19 && luhnValid(digits)) {
      push('credit_card');
      break;
    }
  }

  if (/(password|passwd|密碼)\s*[:=：]\s*\S+/i.test(input)) push('password');
  if (/(\bsk-[A-Za-z0-9_-]{16,}|api[_-]?key\s*[:=：]\s*['"]?[A-Za-z0-9_-]{12,})/i.test(input)) {
    push('api_key');
  }
  if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(input)) push('private_key');

  return findings;
}
