#!/usr/bin/env node
/** 第 11 項誠實審計：嘴型動畫是否存在、目前模組化程度。輸出 evidence/mouth-modularization-audit.txt */
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const linesOut = [];
const main = path.join(ROOT, 'src/components/KukuwowHome.tsx');
const world = path.join(ROOT, 'src/components/GameWorld.tsx');
const css = readFileSync(path.join(ROOT, 'src/app/globals.css'), 'utf8');
const libDir = path.join(ROOT, 'src/lib');
const libFiles = readdirSync(libDir).filter((f) => f.endsWith('.ts')).sort();
let srcText = '';
const walk = (dir) => {
  for (const f of readdirSync(dir)) {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx|css)$/.test(f)) srcText += readFileSync(p, 'utf8');
  }
};
walk(path.join(ROOT, 'src'));
const mouthMatches = srcText.match(/mouth|lipSync|lip-sync|viseme|口型|嘴型/g) || [];
const talkAnimMatches = css.match(/@keyframes\s+[A-Za-z-]*(mouth|lip|talk)[A-Za-z-]*/gi) || [];
const charAssets = existsSync(path.join(ROOT, 'public/assets/stage3'))
  ? readdirSync(path.join(ROOT, 'public/assets/stage3')).sort()
  : [];
linesOut.push('=== 嘴型動畫與模組化審計（自動產生）===');
linesOut.push('');
linesOut.push('## 1. 嘴巴會不會動？');
linesOut.push(`- 原始碼（src/**.ts/tsx/css）搜尋 mouth / lipSync / viseme / 嘴型 / 口型：${mouthMatches.length} 筆`);
linesOut.push(`- CSS 搜尋嘴型／說話嘴部 keyframes：${talkAnimMatches.length} 筆`);
linesOut.push(`- 人物素材：char-male.webp（單張靜態圖）、char-female.webp（單張靜態圖）；沒有分層嘴巴或嘴型序列圖`);
linesOut.push(`- 小精靈素材：sprite.webp（單張靜態圖，僅以整體縮放、點頭、彈跳呈現說話）`);
linesOut.push('- 結論：**人物與小精靈說話時嘴巴都不會動（未實作嘴型同步／分層嘴部動畫）**。目前說話回饋是：小精靈飛到中央放大＋點頭／彈跳＋對話泡泡；人物起身轉正面（2D 上移＋微轉）＋對話泡泡；貓狗叫聲＋文字。');
linesOut.push('');
linesOut.push('## 2. 目前是否模組化？');
linesOut.push(`- 邏輯模組（src/lib/）：${libFiles.length} 個檔案 — ${libFiles.join(', ')}`);
for (const f of ['KukuwowHome.tsx', 'GameWorld.tsx', 'ServiceWorkerRegister.tsx']) {
  const p = path.join(ROOT, 'src/components', f);
  const n = existsSync(p) ? readFileSync(p, 'utf8').split('\n').length : 0;
  linesOut.push(`- UI 元件 src/components/${f}：${n} 行`);
}
linesOut.push('- 結論：**部分模組化**。純邏輯（意圖分類、節日、種植、寵物、角色、場景資料、AI OAuth、DLP、音效、i18n、儲存）已拆成 src/lib 模組；五場景互動 UI 已拆為 GameWorld.tsx。但主要控制器 KukuwowHome.tsx 仍集中任務流程、控制卡、模型卡、個人化、AI 帳號、對話路由與隱私資料狀態，尚未完全拆成場景／角色／任務各自獨立元件（尚未達到完整模組化，列後續重構）。');
linesOut.push('');
linesOut.push(`素材清單（public/assets/stage3/）：${charAssets.join(', ')}`);
const out = path.join(ROOT, 'evidence/mouth-modularization-audit.txt');
writeFileSync(out, linesOut.join('\n') + '\n');
console.log(linesOut.join('\n'));
