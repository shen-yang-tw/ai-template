#!/usr/bin/env node
/** 第六階段國際化稽核：字典 zh/en 鍵對齊 + 讀取 e2e-stage6 英文模式各面板 CJK 掃描結果。 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DICTS } from '../src/lib/i18n.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const zhKeys = Object.keys(DICTS.zh).sort();
const enKeys = Object.keys(DICTS.en).sort();
const onlyZh = zhKeys.filter((k) => !enKeys.includes(k));
const onlyEn = enKeys.filter((k) => !zhKeys.includes(k));
const flow = JSON.parse(readFileSync(path.join(ROOT, 'evidence/flow-test-stage6.json'), 'utf8'));
const i18nChecks = flow.results.filter((r) => r.name.startsWith('12 '));
const passed = i18nChecks.filter((r) => r.ok).length;
const failed = i18nChecks.filter((r) => !r.ok);
const lines = [
  '=== 第六階段國際化稽核 evidence/stage6-i18n-audit.txt ===',
  `時間：${new Date().toISOString()}`,
  `zh keys=${zhKeys.length} / en keys=${enKeys.length} / 僅 zh=${JSON.stringify(onlyZh)} / 僅 en=${JSON.stringify(onlyEn)}`,
  `字典鍵完全對齊：${onlyZh.length === 0 && onlyEn.length === 0 ? 'PASS' : 'FAIL'}`,
  `英文模式各面板 CJK 掃描（e2e-stage6）：${passed}/${i18nChecks.length} PASS`,
  ...i18nChecks.map((r) => `[${r.ok ? 'PASS' : 'FAIL'}] ${r.name} — ${r.detail}`),
  `新增鍵檢查：${['bathroomEmptyHint','petHelloNamed','petCardCatLine','petCardDogLine','petFeed','petPet','togetherTeaLabel','togetherPlayLabel','togetherTidyLabel','outfitHoodie','outfitDress','doTogetherPetBubble','doTogetherSpriteBubble'].every((k) => k in DICTS.zh && k in DICTS.en) ? 'PASS' : 'FAIL'}`,
  `RESULT: ${onlyZh.length === 0 && onlyEn.length === 0 && failed.length === 0 ? 'PASS' : 'FAIL'}`,
];
writeFileSync(path.join(ROOT, 'evidence/stage6-i18n-audit.txt'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
process.exit(onlyZh.length === 0 && onlyEn.length === 0 && failed.length === 0 ? 0 : 1);
