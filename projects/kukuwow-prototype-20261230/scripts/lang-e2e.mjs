#!/usr/bin/env node
/**
 * 第 10 項：以真實不同瀏覽器語系重新開啟頁面（全新設定檔、清除 localStorage），
 * 證明介面文字／placeholder／場景按鈕會跟著作業系統或瀏覽器語系自動切換。
 * 用法：node scripts/lang-e2e.mjs [url]
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL_ARG = process.argv[2] || process.env.LANG_URL || 'http://127.0.0.1:8931/';
const CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome';
const SHOTS = path.join(ROOT, 'screenshots');
const EVID = path.join(ROOT, 'evidence');
mkdirSync(SHOTS, { recursive: true });
mkdirSync(EVID, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runLocale(locale, short) {
  const port = 9400 + (short === 'zh' ? 1 : 2);
  const child = spawn(
    CHROME,
    [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
      `--lang=${locale}`, `--accept-lang=${locale}`,
      `--remote-debugging-port=${port}`,
      `--user-data-dir=/tmp/opencode/lang-${short}-${Date.now()}`,
      '--window-size=390,844', 'about:blank',
    ],
    { stdio: 'ignore' }
  );
  let wsUrl = null;
  for (let i = 0; i < 80; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const p = list.find((t) => t.type === 'page');
      if (p) { wsUrl = p.webSocketDebuggerUrl; break; }
    } catch {}
    await sleep(150);
  }
  if (!wsUrl) throw new Error('Chrome CDP failed');
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0;
  const pend = new Map();
  const errs = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data.toString());
    if (m.id && pend.has(m.id)) {
      const { resolve, reject } = pend.get(m.id);
      pend.delete(m.id);
      m.error ? reject(new Error(m.error.message)) : resolve(m.result);
    } else if (m.method === 'Runtime.exceptionThrown') {
      errs.push(m.params.exceptionDetails?.text || 'exception');
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const i = ++id; pend.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const loaded = new Promise((resolve) => {
    const cb = () => resolve();
    // simple polling fallback below
    setTimeout(resolve, 6000);
    found: { void cb; }
  });
  await send('Page.navigate', { url: URL_ARG });
  await loaded;
  for (let i = 0; i < 80; i++) {
    if (await evaluate(`document.documentElement.getAttribute('data-kw-ready') === '1' && Boolean(document.querySelector('[data-testid="stage"]'))`)) break;
    await sleep(120);
  }
  await sleep(400);
  if (await evaluate(`Boolean(document.querySelector('[data-testid="demo-skip"]'))`)) {
    await evaluate(`document.querySelector('[data-testid="demo-skip"]').click()`);
    await sleep(500);
  }
  const info = await evaluate(`(() => ({
    navigatorLanguage: navigator.language,
    navigatorLanguages: navigator.languages,
    htmlLang: document.documentElement.lang,
    brand: document.querySelector('.brand-name')?.textContent || '',
    placeholder: document.querySelector('[data-testid="input"]')?.getAttribute('placeholder') || '',
    callText: document.querySelector('[data-testid="call-sprite-btn"]')?.textContent || '',
    scenes: [...document.querySelectorAll('.scene-btn')].map((b) => b.textContent),
    boardHint: document.querySelector('[data-testid="task-board"]')?.getAttribute('aria-label') || '',
    aiAccount: (() => { const el = document.querySelector('[data-testid="ai-account-btn"]'); return el ? (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '') : ''; })(),
    engineer: (() => { const el = document.querySelector('[data-testid="engineer-toggle"]'); return el ? (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '') : ''; })(),
    aiGuide: document.querySelector('[data-testid="ai-guide-prompt"]')?.textContent || '',
    title: document.title,
    localLang: localStorage.getItem('kw_lang'),
    bodyText: document.body.innerText,
  }))()`);
  // 關閉 demo 後的主動 AI 引導，避免擋截圖
  if (await evaluate(`Boolean(document.querySelector('[data-testid="ai-guide-skip"]'))`)) {
    await evaluate(`document.querySelector('[data-testid="ai-guide-skip"]').click()`);
    await sleep(250);
  }
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  const shotPath = path.join(SHOTS, `lang-${short}-390x844.png`);
  writeFileSync(shotPath, Buffer.from(shot.data, 'base64'));
  ws.close();
  child.kill('SIGTERM');
  return { ...info, errs, shotPath, shotBytes: statSync(shotPath).size };
}

const zh = await runLocale('zh-TW', 'zh');
const en = await runLocale('en-US', 'en');
const checks = [
  ['zh navigator.language 為 zh-TW 開頭', /^zh/i.test(zh.navigatorLanguage), zh.navigatorLanguage],
  ['en navigator.language 為 en-US 開頭', /^en/i.test(en.navigatorLanguage), en.navigatorLanguage],
  ['zh html lang = zh-Hant', zh.htmlLang === 'zh-Hant', zh.htmlLang],
  ['en html lang = en', en.htmlLang === 'en', en.htmlLang],
  ['zh placeholder 中文', /說一句話/.test(zh.placeholder), zh.placeholder],
  ['en placeholder 英文', /Say something/i.test(en.placeholder), en.placeholder],
  ['zh 呼叫按鈕中文', /呼叫小精靈/.test(zh.callText), zh.callText.trim()],
  ['en 呼叫按鈕英文', /Call sprite/i.test(en.callText), en.callText.trim()],
  ['zh 場景按鈕中文', zh.scenes.includes('客廳') && zh.scenes.includes('庭院'), zh.scenes.join(',')],
  ['en 場景按鈕英文', en.scenes.includes('Living room') && en.scenes.includes('Courtyard'), en.scenes.join(',')],
  ['首次偵測不寫死 localStorage kw_lang', zh.localLang === null && en.localLang === null, `${zh.localLang}/${en.localLang}`],
  ['zh 我的 AI 帳號入口中文', /我的 AI 帳號/.test(zh.aiAccount), zh.aiAccount.trim()],
  ['en 我的 AI 帳號入口英文', /My AI account/i.test(en.aiAccount), en.aiAccount.trim()],
  ['zh 工程師模式按鈕中文', /工程師模式/.test(zh.engineer), zh.engineer.trim()],
  ['en 工程師模式按鈕英文', /Engineer mode/i.test(en.engineer), en.engineer.trim()],
  ['zh demo 後 AI 引導中文', /串接你自己的 AI 帳號/.test(zh.aiGuide), zh.aiGuide.slice(0, 40)],
  ['en demo 後 AI 引導英文', /Link your own AI account/i.test(en.aiGuide), en.aiGuide.slice(0, 40)],
  ['en 介面無殘留中文（品牌除外）', !/[\u4e00-\u9fff]/.test(en.bodyText.replace(/酷酷窩/g, '')), (en.bodyText.match(/[\u4e00-\u9fff]+/g) || []).slice(0, 6).join(',')],
  ['無 console/頁面例外', zh.errs.length === 0 && en.errs.length === 0, JSON.stringify([...zh.errs, ...en.errs])],
];
let ok = true;
const lines = [
  '=== 語言自動偵測實測（Chrome 全新設定檔、--lang 指定）===',
  `url: ${URL_ARG}`,
  `zh: ${JSON.stringify({ lang: zh.navigatorLanguage, langs: zh.navigatorLanguages, htmlLang: zh.htmlLang, placeholder: zh.placeholder, call: zh.callText.trim(), scenes: zh.scenes, aiAccount: zh.aiAccount.trim(), engineer: zh.engineer.trim(), aiGuide: zh.aiGuide.slice(0, 30), shot: path.basename(zh.shotPath) })}`,
  `en: ${JSON.stringify({ lang: en.navigatorLanguage, langs: en.navigatorLanguages, htmlLang: en.htmlLang, placeholder: en.placeholder, call: en.callText.trim(), scenes: en.scenes, aiAccount: en.aiAccount.trim(), engineer: en.engineer.trim(), aiGuide: en.aiGuide.slice(0, 30), shot: path.basename(en.shotPath) })}`,
  '',
];
for (const [name, pass, detail] of checks) {
  if (!pass) ok = false;
  lines.push(`[${pass ? 'PASS' : 'FAIL'}] ${name} — ${detail}`);
}
lines.push(`\nOVERALL: ${ok ? 'PASS' : 'FAIL'}`);
writeFileSync(path.join(EVID, 'lang-check.txt'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
process.exit(ok ? 0 : 1);
