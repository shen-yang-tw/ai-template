#!/usr/bin/env node
/**
 * 零依賴 Chrome DevTools Protocol e2e 測試：
 * - 桌機 1440x900 與手機 390x844 實拍截圖（screenshots/）
 * - DOM 邊界／溢出／遮擋／觸控尺寸檢查（evidence/dom-*.json）
 * - 核心流程：送出 → 飛到正面 respond（量測 ≤4s）→ 選項卡 → 工作（暫停／繼續）→ 換模型 → 完成上架
 * - 控制卡、看紀錄、取消、任務板／成品架推近與返回、角色互動、語系切換、短劇重看
 * - 效能：4G 節流首屏可互動時間、raf FPS、無第三方請求、console 無錯誤（evidence/perf.json）
 *
 * 用法：node scripts/e2e.mjs（需先啟動 out/ 伺服器，預設 http://127.0.0.1:8931/）
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.E2E_URL || 'http://127.0.0.1:8931/';
const CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome';
const DEBUG_PORT = 9333;
const EXPECT_HOST = new URL(BASE).host;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${JSON.stringify(msg.error.data || '')})`));
        else resolve(msg.result);
      } else if (msg.method) {
        const cbs = this.handlers.get(msg.method) || [];
        for (const cb of cbs) cb(msg.params);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, cb) {
    const list = this.handlers.get(method) || [];
    list.push(cb);
    this.handlers.set(method, list);
  }
  once(method) {
    return new Promise((resolve) => {
      const cb = (params) => {
        const list = this.handlers.get(method) || [];
        this.handlers.set(method, list.filter((f) => f !== cb));
        resolve(params);
      };
      this.on(method, cb);
    });
  }
}

async function launchChrome() {
  const userDir = `/tmp/opencode/chrome-kw-e2e-${process.pid}`;
  const child = spawn(
    CHROME,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
      '--mute-audio',
      `--remote-debugging-port=${DEBUG_PORT}`,
      `--user-data-dir=${userDir}`,
      '--window-size=1440,900',
      'about:blank',
    ],
    { stdio: 'ignore' }
  );
  let wsUrl = null;
  for (let i = 0; i < 80; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page && page.webSocketDebuggerUrl) {
        wsUrl = page.webSocketDebuggerUrl;
        break;
      }
    } catch {
      /* 尚未就緒 */
    }
    await sleep(150);
  }
  if (!wsUrl) throw new Error('Chrome CDP 無法連線');
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  return { child, cdp: new CDP(ws), ws };
}

const results = [];
let consoleErrors = [];
let networkUrls = new Set();
let httpErrors = [];
let openrouterHandler = null;
let openrouterRequests = [];
const CORS_HEADERS = [
  { name: 'Access-Control-Allow-Origin', value: '*' },
  { name: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization, X-Title' },
  { name: 'Access-Control-Allow-Methods', value: 'POST, OPTIONS' },
  { name: 'Content-Type', value: 'application/json' },
];
let cdp;
const evidenceDir = path.join(ROOT, 'evidence');
const shotDir = path.join(ROOT, 'screenshots');
mkdirSync(evidenceDir, { recursive: true });
mkdirSync(shotDir, { recursive: true });

function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`);
}

async function evaluate(expression, awaitPromise = false) {
  const res = await cdp.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise,
    userGesture: true,
  });
  if (res.exceptionDetails) {
    throw new Error(
      `evaluate exception: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`
    );
  }
  return res.result.value;
}

async function waitFor(expression, timeout = 10000, interval = 60) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(`Boolean(${expression})`)) return Date.now() - start;
    await sleep(interval);
  }
  throw new Error(`waitFor timeout ${timeout}ms: ${expression}`);
}

async function screenshot(filename) {
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
    captureBeyondViewport: false,
  });
  writeFileSync(path.join(shotDir, filename), Buffer.from(data, 'base64'));
  return filename;
}

async function setViewport(width, height, mobile) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
    screenWidth: width,
    screenHeight: height,
  });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
}

async function navigate() {
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url: BASE });
  await loaded;
  await waitFor(`document.querySelector('[data-testid="stage"]') && document.documentElement.getAttribute('data-kw-ready') === '1'`, 12000);
}

async function resetFresh() {
  await cdp.send('Storage.clearDataForOrigin', {
    origin: new URL(BASE).origin,
    storageTypes: 'local_storage',
  });
  await navigate();
}

async function submitText(text) {
  await evaluate(`(() => {
    const input = document.querySelector('[data-testid="input"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, ${JSON.stringify(text)});
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-testid="dock"]').requestSubmit();
    return true;
  })()`);
}

async function clickTestId(id) {
  const ok = await evaluate(`(() => {
    const el = document.querySelector('[data-testid="${id}"]');
    if (!el) return false;
    el.click();
    return true;
  })()`);
  if (!ok) throw new Error(`clickTestId: not found ${id}`);
}

async function skipDemo() {
  if (await evaluate(`Boolean(document.querySelector('[data-testid="demo-skip"]'))`)) {
    await clickTestId('demo-skip');
    await waitFor(`!document.querySelector('[data-testid="demo-caption"]')`, 4000);
    await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'respond'`, 6000);
    await sleep(350);
  }
}

async function navigateTo(url) {
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url });
  await loaded;
  await waitFor(
    `document.querySelector('[data-testid="stage"]') && document.documentElement.getAttribute('data-kw-ready') === '1'`,
    12000
  );
  await sleep(120);
}

async function fillInput(testId, text) {
  const ok = await evaluate(`(() => {
    const el = document.querySelector('[data-testid="${testId}"]');
    if (!el) return false;
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(text)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  if (!ok) throw new Error(`fillInput: not found ${testId}`);
}

async function getProfile() {
  return evaluate(`JSON.parse(localStorage.getItem('kw_profile_v1') || '{}')`);
}

async function enableOpenRouterMock(handler) {
  openrouterHandler = handler;
  await cdp.send('Fetch.enable', {
    patterns: [{ urlPattern: 'https://openrouter.ai/*', requestStage: 'Request' }],
  });
}

async function disableOpenRouterMock() {
  openrouterHandler = null;
  try {
    await cdp.send('Fetch.disable');
  } catch {
    /* 尚未啟用時忽略 */
  }
}

async function collectDomChecks(label, { mobile }) {
  const data = await evaluate(`(() => {
    const ids = ['stage','task-board','shelf','dock','input','send-btn','mic-btn','sprite','character-hotspot'];
    const rects = {};
    for (const id of ids) {
      const el = document.querySelector('[data-testid="' + id + '"]');
      if (!el) { rects[id] = null; continue; }
      const r = el.getBoundingClientRect();
      rects[id] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) };
    }
    const topBtns = [...document.querySelectorAll('.top-btn')].map((el) => {
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), label: el.getAttribute('aria-label') };
    });
    const overflow = {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: document.documentElement.scrollWidth,
      scrollHeight: document.documentElement.scrollHeight,
      bodyScrollWidth: document.body.scrollWidth,
    };
    const spriteEl = document.querySelector('[data-testid="sprite"]');
    const plaque = document.querySelector('[data-testid="sprite-plaque"]')?.getBoundingClientRect();
    const bubble = document.querySelector('[data-testid="sprite-bubble"]')?.getBoundingClientRect();
    return { viewport: { w: window.innerWidth, h: window.innerHeight }, rects, topBtns, overflow, phase: spriteEl?.dataset.phase, plaque: plaque ? { x: Math.round(plaque.x), y: Math.round(plaque.y), right: Math.round(plaque.right), bottom: Math.round(plaque.bottom) } : null, bubble: bubble ? { x: Math.round(bubble.x), y: Math.round(bubble.y), right: Math.round(bubble.right), bottom: Math.round(bubble.bottom) } : null };
  })()`);
  const fails = [];
  const W = data.viewport.w;
  const H = data.viewport.h;
  for (const [id, r] of Object.entries(data.rects)) {
    if (!r) { fails.push(`${id} missing`); continue; }
    if (r.x < -1 || r.y < -1 || r.right > W + 1 || r.bottom > H + 1) {
      fails.push(`${id} out of viewport: ${JSON.stringify(r)}`);
    }
  }
  if (data.overflow.scrollWidth > W + 1 || data.overflow.bodyScrollWidth > W + 1) {
    fails.push(`horizontal overflow: ${JSON.stringify(data.overflow)}`);
  }
  if (data.topBtns.some((b) => b.w < 40 || b.h < 40)) fails.push(`top buttons too small: ${JSON.stringify(data.topBtns)}`);
  if (mobile && data.topBtns.some((b) => b.w < 44 || b.h < 44)) fails.push(`mobile top buttons <44: ${JSON.stringify(data.topBtns)}`);
  const minTargets = ['send-btn', 'mic-btn'];
  for (const id of minTargets) {
    const r = data.rects[id];
    if (r && (r.w < 44 || r.h < 44)) fails.push(`${id} touch target <44: ${JSON.stringify(r)}`);
  }
  if (data.plaque && (data.plaque.x < -1 || data.plaque.right > W + 1 || data.plaque.y < -1)) {
    fails.push(`plaque clipped: ${JSON.stringify(data.plaque)}`);
  }
  if (data.bubble && (data.bubble.x < -1 || data.bubble.right > W + 1 || data.bubble.y < -1)) {
    fails.push(`bubble clipped: ${JSON.stringify(data.bubble)}`);
  }
  writeFileSync(path.join(evidenceDir, `dom-${label}.json`), JSON.stringify({ data, fails }, null, 2));
  record(`DOM ${label} 無裁切/溢出/遮擋、按鈕尺寸合格`, fails.length === 0, fails.join('; '));
  return data;
}

async function runDesktopFlow() {
  await setViewport(1440, 900, false);
  await resetFresh();
  record('首次開啟自動播放短劇（可跳過）', await evaluate(`Boolean(document.querySelector('[data-testid="demo-caption"]'))`));
  await screenshot('desktop-demo.png');
  await skipDemo();
  await screenshot('desktop-1440x900.png');
  const dom = await collectDomChecks('desktop', { mobile: false });

  // 核心流程
  const t0 = Date.now();
  await submitText('幫我整理昨天的檔案');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'toFront'`, 2000, 30);
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'respond'`, 5000, 30);
  const respondMs = Date.now() - t0;
  record('小精靈飛到正前方 respond ≤ 4000ms', respondMs <= 4000, `${respondMs}ms`);
  await waitFor(`Boolean(document.querySelector('[data-testid="option-start"]'))`, 2000);
  await sleep(900);
  await screenshot('desktop-respond.png');
  const repeatOk = await evaluate(`/幫我整理昨天的檔案/.test(document.querySelector('[data-testid="sprite-bubble"]')?.textContent || '')`);
  record('小精靈複述使用者重點', Boolean(repeatOk));

  await clickTestId('option-start');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'working'`, 3000, 30);
  await screenshot('desktop-working.png');

  // 控制卡＋暫停/繼續
  await clickTestId('sprite-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="control-card"]'))`, 1500);
  await clickTestId('control-pause');
  await sleep(250);
  const p1 = Number(await evaluate(`document.querySelector('[data-testid="progress-readout"]').textContent`));
  await sleep(700);
  const p2 = Number(await evaluate(`document.querySelector('[data-testid="progress-readout"]').textContent`));
  record('暫停時任務進度停止', p1 === p2, `${p1} -> ${p2}`);
  await clickTestId('control-pause');
  await sleep(500);
  const p3 = Number(await evaluate(`document.querySelector('[data-testid="progress-readout"]').textContent`));
  record('繼續後任務進度前進', p3 > p2, `${p2} -> ${p3}`);

  // 換模型（不中斷任務）
  await clickTestId('control-switch');
  await waitFor(`Boolean(document.querySelector('[data-testid="model-card-fast"]'))`, 2000);
  const modelCardsCount = await evaluate(`document.querySelectorAll('.model-card').length`);
  record('模型卡含四張模型＋找不到想要的', modelCardsCount === 5, `count=${modelCardsCount}`);
  await sleep(500);
  await screenshot('desktop-models.png');
  await clickTestId('model-card-fast');
  const modelNow = await evaluate(`document.querySelector('[data-testid="sprite"]').dataset.model`);
  record('點模型卡即切換、小精靈外觀模型變更', modelNow === 'fast', `model=${modelNow}`);
  await sleep(1500);
  record('切換模型後模型卡關閉、任務未中斷', await evaluate(`!document.querySelector('[data-testid="models-layer"]') && ['working','done'].includes(document.querySelector('[data-testid="sprite"]').dataset.phase)`));

  // 看紀錄
  await clickTestId('sprite-btn');
  await clickTestId('control-records');
  const recordsCount = await evaluate(`document.querySelectorAll('[data-testid="records-list"] li').length`);
  record('控制卡看紀錄有內容', recordsCount >= 3, `items=${recordsCount}`);
  await clickTestId('control-advanced');
  const advText = await evaluate(`document.querySelector('.advanced-line')?.textContent || ''`);
  record('進階資訊顯示模型名稱與額度', advText.includes('Gemini Flash'), advText.slice(0, 40));
  await clickTestId('control-close');

  // 等完成
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'done'`, 12000, 80);
  const progressDone = Number(await evaluate(`document.querySelector('[data-testid="progress-readout"]').textContent`));
  record('任務完成、進度 100%', progressDone === 100, `${progressDone}%`);
  await screenshot('desktop-done.png');

  // 成品架推近與返回
  await clickTestId('shelf');
  await waitFor(`Boolean(document.querySelector('[data-testid="product-item"]'))`, 2000);
  record('成品架全螢幕顯示完成品', true);
  await screenshot('desktop-shelf-modal.png');
  await clickTestId('product-edit');
  await waitFor(`!document.querySelector('[data-testid="shelf-modal"]')`, 1500);
  record('成品架返回房間', true);

  // 任務板推近與返回
  await clickTestId('task-board');
  await waitFor(`Boolean(document.querySelector('[data-testid="board-modal"]'))`, 1500);
  const boardDone = await evaluate(`document.querySelector('[data-testid="board-modal"]')?.textContent.includes('已完成')`);
  record('任務板全螢幕顯示已完成狀態', Boolean(boardDone));
  await screenshot('desktop-board-modal.png');
  await clickTestId('board-back');
  await waitFor(`!document.querySelector('[data-testid="board-modal"]')`, 1500);

  // 第一件任務完成後：個人化邀請（先打理個人化再繼續其他測試）
  await waitFor(`Boolean(document.querySelector('[data-testid="personalization-panel"]'))`, 7000);
  await sleep(250);
  await sleep(450);
  await screenshot('desktop-personalize.png');
  await fillInput('personalize-name-input', '阿晨');
  await clickTestId('personalize-name-save');
  await sleep(150);
  const nameBubble = await evaluate(`document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''`);
  record('首次任務完成後出現個人化邀請、可幫角色取名', /阿晨/.test(nameBubble), nameBubble.slice(0, 40));
  await clickTestId('relation-bestfriend');
  await clickTestId('style-night');
  await sleep(150);
  const styleNight = await evaluate(`document.querySelector('[data-testid="stage"]').dataset.style`);
  record('個人化可選關係與家的風格（暖夜燈）', styleNight === 'night', `style=${styleNight}`);
  await clickTestId('personalize-later');
  await waitFor(`!document.querySelector('[data-testid="personalization-panel"]')`, 2000);
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'idle'`, 3000);
  await clickTestId('character-hotspot');
  record('點角色有生活化對話回應', await evaluate(`Boolean(document.querySelector('[data-testid="character-bubble"]')?.textContent)`));
  await clickTestId('capabilities-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="caps-modal"]'))`, 1500);
  record('我會什麼能力清單可開', await evaluate(`document.querySelectorAll('.cap-card').length >= 7`));
  await screenshot('desktop-caps.png');
  await clickTestId('caps-back');

  await submitText('換英文');
  await sleep(200);
  const enPlaceholder = await evaluate(`document.querySelector('[data-testid="input"]').getAttribute('placeholder')`);
  record('口語「換英文」切換英文介面', /Say something/i.test(enPlaceholder || ''), enPlaceholder);
  await submitText('換中文');
  await sleep(200);
  const zhPlaceholder = await evaluate(`document.querySelector('[data-testid="input"]').getAttribute('placeholder')`);
  record('口語「換中文」切回中文介面', /說一句話/.test(zhPlaceholder || ''), zhPlaceholder);

  // 取消流程
  await submitText('整理照片');
  await waitFor(`Boolean(document.querySelector('[data-testid="option-later"]'))`, 5000);
  await clickTestId('option-later');
  const cancelBubble = await evaluate(`document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''`);
  record('選「先不用」取消任務並白話回報', /取消/.test(cancelBubble), cancelBubble);
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'idle'`, 4000);
  // 模型搜尋卡
  await submitText('換模型');
  await waitFor(`Boolean(document.querySelector('[data-testid="model-card-search"]'))`, 2500);
  await clickTestId('model-card-search');
  await waitFor(`Boolean(document.querySelector('[data-testid="model-search"]'))`, 1500);
  record('模型卡最後一張「找不到想要的？」可開搜尋卡', true);
  await clickTestId('caps-back').catch(() => {});
  await evaluate(`document.querySelector('[data-testid="models-layer"] .icon-close')?.click()`);
  await sleep(300);

  // 重看短劇
  await clickTestId('replay-demo-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="demo-caption"]'))`, 1500);
  record('重看短劇可重新播放', true);
  await clickTestId('demo-skip');
  await sleep(300);
  return { respondMs, dom };
}

async function runMobile() {
  await setViewport(390, 844, true);
  await resetFresh();
  record('手機首次開啟短劇可跳過', await evaluate(`Boolean(document.querySelector('[data-testid="demo-skip"]'))`));
  await skipDemo();
  await screenshot('mobile-390x844.png');
  const dom = await collectDomChecks('mobile', { mobile: true });

  const t0 = Date.now();
  await submitText('幫我整理昨天的檔案');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'respond'`, 5000, 30);
  const respondMs = Date.now() - t0;
  await waitFor(`Boolean(document.querySelector('[data-testid="option-start"]'))`, 2000);
  await sleep(900);
  const optCheck = await evaluate(`(() => {
    const cards = [...document.querySelectorAll('.option-card')].map((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), right: Math.round(r.right), bottom: Math.round(r.bottom), h: Math.round(r.height) }; });
    const bubble = document.querySelector('[data-testid="sprite-bubble"]')?.getBoundingClientRect();
    const sprite = document.querySelector('[data-testid="sprite"] button')?.getBoundingClientRect();
    return { cards, bubble: bubble ? { x: Math.round(bubble.x), y: Math.round(bubble.y), right: Math.round(bubble.right), bottom: Math.round(bubble.bottom) } : null, sprite: sprite ? { x: Math.round(sprite.x), y: Math.round(sprite.y), right: Math.round(sprite.right), bottom: Math.round(sprite.bottom) } : null, innerWidth: innerWidth, innerHeight: innerHeight };
  })()`);
  const optFails = [];
  for (const c of optCheck.cards) {
    if (c.x < -1 || c.right > optCheck.innerWidth + 1 || c.y < -1 || c.bottom > optCheck.innerHeight + 1) optFails.push(`option out ${JSON.stringify(c)}`);
    if (c.h < 44) optFails.push(`option too short ${c.h}`);
  }
  if (optCheck.bubble && (optCheck.bubble.x < -1 || optCheck.bubble.right > optCheck.innerWidth + 1 || optCheck.bubble.y < -1)) optFails.push(`bubble clipped ${JSON.stringify(optCheck.bubble)}`);
  if (optCheck.sprite && (optCheck.sprite.x < -1 || optCheck.sprite.right > optCheck.innerWidth + 1 || optCheck.sprite.y < -1)) optFails.push(`sprite out ${JSON.stringify(optCheck.sprite)}`);
  record('手機選項卡/氣泡/小精靈在視窗內', optFails.length === 0, optFails.join('; '));
  writeFileSync(path.join(evidenceDir, 'dom-mobile-options.json'), JSON.stringify(optCheck, null, 2));
  await screenshot('mobile-390x844-options.png');
  await clickTestId('option-start');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'working'`, 3500, 40);
  await screenshot('mobile-390x844-working.png');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'done'`, 12000, 80);
  await screenshot('mobile-390x844-done.png');
  record('手機完整流程可完成', true, `respond=${respondMs}ms`);

  // Stage 2 手機：個人化面板、互動卡、狀態面板都要在視窗內
  await waitFor(`Boolean(document.querySelector('[data-testid="personalization-panel"]'))`, 7000);
  await sleep(450);
  const pCheck = await evaluate(`(() => { const el = document.querySelector('.personalize-panel'); const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), right: Math.round(r.right), bottom: Math.round(r.bottom), w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, btnH: Math.round(document.querySelector('[data-testid="personalize-later"]').getBoundingClientRect().height) }; })()`);
  const pFails = [];
  if (pCheck.x < -1 || pCheck.y < -1 || pCheck.right > pCheck.w + 1 || pCheck.bottom > pCheck.h + 1) pFails.push(JSON.stringify(pCheck));
  if (pCheck.sw > pCheck.w + 1) pFails.push(`overflow ${pCheck.sw}>${pCheck.w}`);
  if (pCheck.btnH < 44) pFails.push(`btnH=${pCheck.btnH}`);
  record('手機個人化面板在視窗內、無溢出、按鈕≥44px', pFails.length === 0, pFails.join('; '));
  await screenshot('mobile-390x844-personalize.png');
  await clickTestId('style-festival');
  await sleep(150);
  await clickTestId('personalize-later');
  await waitFor(`!document.querySelector('[data-testid="personalization-panel"]')`, 2000);
  await sleep(300);
  await clickTestId('life-status');
  await waitFor(`Boolean(document.querySelector('[data-testid="interaction-card"]'))`, 1500);
  await sleep(400);
  const iCheck = await evaluate(`(() => { const el = document.querySelector('[data-testid="interaction-card"]'); const r = el.getBoundingClientRect(); const btns = [...el.querySelectorAll('.interaction-btn')].map(b => b.getBoundingClientRect().height); return { x: Math.round(r.x), y: Math.round(r.y), right: Math.round(r.right), bottom: Math.round(r.bottom), w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, minBtn: Math.round(Math.min(...btns)) }; })()`);
  const iFails = [];
  if (iCheck.x < -1 || iCheck.y < -1 || iCheck.right > iCheck.w + 1 || iCheck.bottom > iCheck.h + 1) iFails.push(JSON.stringify(iCheck));
  if (iCheck.sw > iCheck.w + 1) iFails.push(`overflow ${iCheck.sw}>${iCheck.w}`);
  if (iCheck.minBtn < 44) iFails.push(`btnH=${iCheck.minBtn}`);
  record('手機角色互動卡在視窗內、四選項按鈕≥44px', iFails.length === 0, iFails.join('; '));
  await screenshot('mobile-390x844-interaction.png');
  await clickTestId('interaction-status');
  await sleep(400);
  const sCheck = await evaluate(`(() => { const el = document.querySelector('[data-testid="status-panel"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), right: Math.round(r.right), bottom: Math.round(r.bottom), w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth }; })()`);
  const sFails = sCheck && (sCheck.x < -1 || sCheck.y < -1 || sCheck.right > sCheck.w + 1 || sCheck.bottom > sCheck.h + 1 || sCheck.sw > sCheck.w + 1) ? [JSON.stringify(sCheck)] : [];
  record('手機角色狀態面板在視窗內、無溢出', Boolean(sCheck) && sFails.length === 0, sFails.join('; '));
  await screenshot('mobile-390x844-status.png');
  await clickTestId('status-close');
  return { respondMs, dom };
}

async function runPerf() {
  await setViewport(1440, 900, false);
  await cdp.send('Network.enable');
  // 效能量測必須是冷啟動：繞過並清除 Service Worker 快取（否則 SW cache-first 會讓 4G 量測失真）
  try {
    await cdp.send('Network.setBypassServiceWorker', { bypass: true });
  } catch {
    /* 舊版 Chrome 可能沒有此指令 */
  }
  await evaluate(`(async () => {
    try { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map((r) => r.unregister())); } catch {}
    try { const keys = await caches.keys(); await Promise.all(keys.map((k) => caches.delete(k))); } catch {}
    return true;
  })()`, true).catch(() => {});
  await cdp.send('Network.clearBrowserCache');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await cdp.send('Storage.clearDataForOrigin', {
    origin: new URL(BASE).origin,
    storageTypes: 'local_storage',
  });
  const startNav = Date.now();
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url: BASE });
  await loaded;
  await waitFor(
    `document.documentElement.getAttribute('data-kw-ready') === '1' && (() => { const img = document.querySelector('.room-img'); return img && img.complete && img.naturalWidth > 0; })()`,
    15000,
    25
  );
  const interactive4gMs = Date.now() - startNav;
  const navTiming = await evaluate(`(() => { const n = performance.getEntriesByType('navigation')[0] || {}; return { dcl: Math.round(n.domContentLoadedEventEnd || 0), load: Math.round(n.loadEventEnd || 0), transfer: Math.round(n.transferSize || 0) }; })()`);

  // 恢復正常網路測 FPS 與飛到正面時間
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: false });
  await resetFresh();
  await skipDemo();
  const t0 = Date.now();
  await submitText('幫我整理昨天的檔案');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'respond'`, 5000, 20);
  const respondMs = Date.now() - t0;
  const fps = await evaluate(
    `new Promise((resolve) => {
      let frames = 0;
      const start = performance.now();
      function tick(now) {
        frames += 1;
        if (now - start >= 3000) {
          resolve(Math.round((frames / (now - start)) * 1000 * 10) / 10);
        } else {
          requestAnimationFrame(tick);
        }
      }
      requestAnimationFrame(tick);
    })`,
    true
  );
  const perf = {
    interactive4gMs,
    budgetMs: 3000,
    navTiming,
    respondMs,
    respondBudgetMs: 4000,
    avgFps: fps,
    fpsTarget: 50,
    consoleErrors: [...consoleErrors],
    networkHosts: [...new Set([...networkUrls].map((u) => { try { return new URL(u).host; } catch { return 'invalid'; } }))],
  };
  writeFileSync(path.join(evidenceDir, 'perf.json'), JSON.stringify(perf, null, 2));
  record('4G 等效首屏可互動 ≤ 3000ms', interactive4gMs <= 3000, `${interactive4gMs}ms (DCL ${navTiming.dcl}ms)`);
  record('飛行段平均 FPS ≥ 50', fps >= 50, `${fps} fps`);
  record('飛到正面 respond ≤ 4000ms（效能重測）', respondMs <= 4000, `${respondMs}ms`);
  return perf;
}


async function runStage2() {
  await setViewport(1440, 900, false);
  await resetFresh();
  await skipDemo();

  // 1) 離線返回摘要（把 lastVisit 改舊、firstVisit 改 10 天前後重載）
  await evaluate(`(() => {
    const p = JSON.parse(localStorage.getItem('kw_profile_v1'));
    p.lastVisit = new Date(Date.now() - (3 * 3600 + 12 * 60) * 1000).toISOString();
    p.firstVisit = new Date(Date.now() - 9 * 86400000).toISOString();
    p.invited = true;
    localStorage.setItem('kw_profile_v1', JSON.stringify(p));
    return true;
  })()`);
  await navigateTo(BASE);
  await waitFor(`(document.querySelector('[data-testid="sprite-bubble"]')?.textContent || '').includes('離開')`, 4500);
  const summary = await evaluate(`document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''`);
  record('離線返回：小精靈飛到正面白話摘要離開期間變化', /離開/.test(summary) && /小時/.test(summary), summary.slice(0, 90));
  await sleep(500);
  await screenshot('desktop-return-summary.png');

  // 2) 時段與成長（?clock / ?day 測試鉤）
  await navigateTo(BASE + '?clock=08&day=1');
  await waitFor(`document.querySelector('[data-testid="stage"]')?.dataset.period === 'morning'`, 3000);
  const morning = await evaluate(`({ period: document.querySelector('[data-testid="stage"]').dataset.period, life: document.querySelector('[data-testid="life-status"]')?.textContent || '' })`);
  record('真實時間時段：早晨（?clock=08）狀態牌顯示早晨活動', morning.period === 'morning' && /早晨|早餐/.test(morning.life), morning.life.slice(0, 50));
  await sleep(500);
  await screenshot('desktop-day-1440x900.png');

  await navigateTo(BASE + '?clock=23&day=20');
  await waitFor(`document.querySelector('[data-testid="stage"]')?.dataset.period === 'night'`, 3000);
  const night = await evaluate(`({ period: document.querySelector('[data-testid="stage"]').dataset.period, life: document.querySelector('[data-testid="life-status"]')?.textContent || '' })`);
  record('真實時間時段：夜晚（?clock=23）狀態牌顯示夜晚活動', night.period === 'night' && /夜晚/.test(night.life), night.life.slice(0, 50));

  // 3) 點角色 → 互動選項卡
  await clickTestId('life-status');
  await waitFor(`Boolean(document.querySelector('[data-testid="interaction-card"]'))`, 1500);
  const interactionBtns = await evaluate(`['interaction-chat','interaction-do','interaction-status','interaction-outfit'].every(id => Boolean(document.querySelector('[data-testid="' + id + '"]')))`);
  record('點角色出現四項互動選項（聊天／一起做事／看狀態／換衣服）', Boolean(interactionBtns));
  await sleep(450);
  await screenshot('desktop-interaction.png');

  await clickTestId('interaction-status');
  await waitFor(`Boolean(document.querySelector('[data-testid="status-panel"]'))`, 1500);
  const status = await evaluate(`({
    plant: document.querySelector('[data-testid="status-plant"]')?.textContent || '',
    pet: document.querySelector('[data-testid="status-pet"]')?.textContent || '',
    days: document.querySelector('[data-testid="status-days"]')?.textContent || '',
    ai: document.querySelector('[data-testid="status-ai"]')?.textContent || '',
    affinity: document.querySelector('[data-testid="status-affinity"]')?.textContent || ''
  })`);
  record('看狀態面板：成長（?day=20 開花／成貓）、天數、親密度、AI 模式', /開花/.test(status.plant) && /成貓/.test(status.pet) && status.days === '20' && /本機示範/.test(status.ai) && /初識|熟悉/.test(status.affinity), JSON.stringify(status).slice(0, 120));
  await sleep(450);
  await screenshot('desktop-night-status.png');
  await clickTestId('status-close');

  // 4) 聊天（本機示範模式）
  const affBefore = Number((await getProfile()).affinity || 0);
  await clickTestId('character-hotspot');
  await clickTestId('interaction-chat');
  await waitFor(`Boolean(document.querySelector('[data-testid="chat-panel"]'))`, 1500);
  const initialMsgs = await evaluate(`document.querySelectorAll('.chat-msg').length`);
  await fillInput('chat-input', '今天過得怎麼樣？');
  await evaluate(`document.querySelector('.chat-form').requestSubmit()`);
  await waitFor(`document.querySelectorAll('.chat-msg').length >= ${initialMsgs + 2}`, 3000);
  const chatMsgs = await evaluate(`[...document.querySelectorAll('.chat-msg')].map(el => el.textContent.trim())`);
  const affAfter = Number((await getProfile()).affinity || 0);
  record('和角色聊天（本機示範）有回覆且親密度增加', chatMsgs.some((m) => m.includes('今天過得怎麼樣')) && chatMsgs.length >= 2 && affAfter > affBefore, `aff ${affBefore}->${affAfter}`);
  await sleep(350);
  await screenshot('desktop-chat.png');
  await clickTestId('chat-close');

  // 5) 換衣服
  await clickTestId('character-hotspot');
  await clickTestId('interaction-outfit');
  await waitFor(`Boolean(document.querySelector('[data-testid="outfit-panel"]'))`, 1500);
  await clickTestId('outfit-tee');
  await sleep(150);
  const outfitNow = (await getProfile()).outfit;
  const outfitBubble = await evaluate(`document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''`);
  record('換衣服選項卡生效並記住穿搭', outfitNow === 'tee' && /白色 T 恤/.test(outfitBubble), `outfit=${outfitNow}`);

  // 6) 一起做事
  await clickTestId('character-hotspot');
  await clickTestId('interaction-do');
  await waitFor(`Boolean(document.querySelector('[data-testid="option-later"]'))`, 5000);
  const taskText = await evaluate(`document.querySelector('.board-task-text')?.textContent || ''`);
  record('「一起做事」觸發小精靈完整任務流程', /下午茶/.test(taskText), taskText);
  await clickTestId('option-later');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'idle'`, 4000);

  // 7) 離線／上線提示條
  await evaluate(`window.dispatchEvent(new Event('offline'))`);
  await waitFor(`Boolean(document.querySelector('[data-testid="offline-banner"]'))`, 1500);
  const offText = await evaluate(`document.querySelector('[data-testid="offline-banner"]')?.textContent || ''`);
  record('離線提示條出現且白話說明', /離線/.test(offText) && /AI/.test(offText), offText.slice(0, 60));
  await evaluate(`window.dispatchEvent(new Event('online'))`);
  await waitFor(`!document.querySelector('[data-testid="offline-banner"]')`, 1500);
  record('恢復連線提示條消失', true);

  // 8) 口語改造我的家
  await submitText('我想改造我的家');
  await waitFor(`Boolean(document.querySelector('[data-testid="personalization-panel"]'))`, 2000);
  await fillInput('personalize-name-input', '阿晨');
  await clickTestId('personalize-name-save');
  await clickTestId('style-festival');
  await sleep(120);
  const st = await evaluate(`document.querySelector('[data-testid="stage"]').dataset.style`);
  record('口語「改造我的家」可開個人化並切換節慶風格、改名', st === 'festival' && (await getProfile()).name === '阿晨', `style=${st}`);
  await clickTestId('personalize-later');
  await waitFor(`!document.querySelector('[data-testid="personalization-panel"]')`, 1500);
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'idle'`, 2500);

  // 9) DLP 敏感資料阻擋（身分證與信用卡）
  const logsBeforeDlp = await evaluate(`localStorage.getItem('kw_logs_v1') || ''`);
  await submitText('我的身分證是 A123456789');
  await sleep(350);
  const dlpBubble = await evaluate(`document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''`);
  const dlpOptions = await evaluate(`Boolean(document.querySelector('[data-testid="option-start"]'))`);
  const logsAfterDlp = await evaluate(`localStorage.getItem('kw_logs_v1') || ''`);
  record('敏感資料（身分證）被阻擋不送出、不記原文', /敏感|不會把它送/.test(dlpBubble) && !dlpOptions && logsAfterDlp.includes('已阻擋敏感資料外送') && !logsAfterDlp.includes('A123456789'), dlpBubble.slice(0, 50));
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'idle'`, 5500);
  await submitText('卡號 4111 1111 1111 1111');
  await sleep(300);
  const dlpCard = await evaluate(`document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''`);
  record('敏感資料（信用卡）被阻擋不送出', /敏感|不會把它送/.test(dlpCard), dlpCard.slice(0, 40));
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'idle'`, 5500);

  // 10) AI 帳號面板與 PKCE 授權 URL
  await clickTestId('sprite-btn');
  await clickTestId('control-ai');
  await waitFor(`Boolean(document.querySelector('[data-testid="ai-account-panel"]'))`, 1500);
  const aiStatusDemo = await evaluate(`document.querySelector('[data-testid="ai-status"]')?.textContent || ''`);
  record('AI 帳號面板：未連結時為本機示範模式、無外部請求', /本機示範/.test(aiStatusDemo), aiStatusDemo);
  await sleep(450);
  await screenshot('desktop-ai-panel.png');
  await clickTestId('ai-connect-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="ai-auth-link"]'))`, 3000);
  const authInfo = await evaluate(`({
    href: document.querySelector('[data-testid="ai-auth-link"]').getAttribute('href'),
    pkce: sessionStorage.getItem('kw_oauth_pkce_v1'),
    instructions: document.querySelector('[data-testid="ai-auth-instructions"]')?.textContent || ''
  })`);
  const authUrl = new URL(authInfo.href);
  const pkce = JSON.parse(authInfo.pkce || '{}');
  const challengeExpected = createHash('sha256').update(pkce.verifier || '').digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  record('OAuth 連結產生 PKCE S256 授權網址、verifier 存 sessionStorage 與中文說明', authUrl.origin === 'https://openrouter.ai' && authUrl.pathname === '/auth' && authUrl.searchParams.get('code_challenge_method') === 'S256' && authUrl.searchParams.get('code_challenge') === challengeExpected && authUrl.searchParams.get('state') === pkce.state && authInfo.instructions.includes('英文') && (pkce.verifier || '').length >= 43, 'state=' + String(pkce.state).slice(0, 6) + '…');
  await clickTestId('ai-auth-cancel');
  const pkceCleared = await evaluate(`sessionStorage.getItem('kw_oauth_pkce_v1')`);
  record('取消授權會清除 verifier', pkceCleared === null);
  await clickTestId('ai-close');

  // 11) OAuth 回跳 mock 換金鑰
  const TEST_KEY = 'sk-or-v1-e2etestkey-0123456789';
  await enableOpenRouterMock(async (req) => {
    if (req.url.includes('/auth/keys')) return { code: 200, body: { key: TEST_KEY } };
    return { code: 200, body: { choices: [{ message: { content: 'AI 整理完成：3 個資料夾、12 個檔案，重要檔案放最前面。' } }] } };
  });
  openrouterRequests.length = 0;
  const seedPkce = { verifier: 'e2e-verifier-'.padEnd(64, 'x'), state: 'e2e-state-123', createdAt: Date.now(), callbackUrl: BASE };
  await evaluate(`sessionStorage.setItem('kw_oauth_pkce_v1', ${JSON.stringify(JSON.stringify(seedPkce))}); true`);
  await navigateTo(BASE + '?code=e2e-code-abc&state=e2e-state-123');
  await waitFor(`localStorage.getItem('kw_ai_key_v1') === ${JSON.stringify(TEST_KEY)}`, 5000);
  await sleep(350);
  const oauthState = await evaluate(`({
    pkce: sessionStorage.getItem('kw_oauth_pkce_v1'),
    search: location.search,
    key: localStorage.getItem('kw_ai_key_v1'),
    body: document.body.innerText,
    status: document.querySelector('[data-testid="ai-status"]')?.textContent || ''
  })`);
  const exchangeReq = openrouterRequests.find((r) => r.url.includes('/auth/keys') && r.method === 'POST');
  const exchangeBody = exchangeReq ? JSON.parse(exchangeReq.body) : {};
  record('OAuth 回跳：state 驗證、換金鑰、verifier 用後即刪、URL 清理', exchangeBody.code === 'e2e-code-abc' && exchangeBody.code_verifier === seedPkce.verifier && oauthState.pkce === null && oauthState.search === '' && oauthState.status.includes('已連結'), 'status=' + oauthState.status.slice(0, 20));
  record('金鑰只存本機、不出現在畫面', oauthState.key === TEST_KEY && !oauthState.body.includes(TEST_KEY));
  await sleep(500);
  await screenshot('desktop-ai-connected.png');

  // 12) 已連結：真實 AI 任務（mock OpenRouter 回應）
  openrouterRequests.length = 0;
  await submitText('幫我整理昨天的檔案');
  await waitFor(`Boolean(document.querySelector('[data-testid="option-start"]'))`, 5000);
  await clickTestId('option-start');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'done'`, 10000);
  const chatReq = openrouterRequests.find((r) => r.url.includes('/chat/completions') && r.method === 'POST');
  const chatBody = chatReq ? JSON.parse(chatReq.body) : {};
  const authHeaderEntry = chatReq ? Object.entries(chatReq.headers || {}).find(([k]) => k.toLowerCase() === 'authorization') : null;
  const authHeader = authHeaderEntry ? authHeaderEntry[1] : '';
  record('已連結時用使用者金鑰呼叫 OpenRouter 完成真實任務', String(authHeader).includes(TEST_KEY) && chatBody.model === 'openrouter/auto' && JSON.stringify(chatBody.messages || []).includes('幫我整理昨天的檔案'), 'model=' + chatBody.model);
  await clickTestId('shelf');
  await waitFor(`Boolean(document.querySelector('[data-testid="product-body"]'))`, 1500);
  const aiProduct = await evaluate(`({ body: document.querySelector('[data-testid="product-body"]')?.textContent || '', badge: document.querySelector('[data-testid="product-item"] .result-badge')?.textContent || '' })`);
  record('AI 成品含模型回覆與「AI 回覆」標示', /AI 整理完成/.test(aiProduct.body) && /AI 回覆/.test(aiProduct.badge), aiProduct.badge + ' / ' + aiProduct.body.slice(0, 30));
  await sleep(450);
  await screenshot('desktop-ai-done.png');
  await clickTestId('shelf-back');
  await waitFor(`!document.querySelector('[data-testid="shelf-modal"]')`, 1500);
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'idle'`, 5000);

  // 13) 匯出資料（金鑰不入檔）
  await clickTestId('capabilities-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="caps-modal"]'))`, 1500);
  await evaluate(`window.__kwExportText=''; const __origCreate=URL.createObjectURL.bind(URL); URL.createObjectURL=(b)=>{ try{ b.text().then(t=>{window.__kwExportText=t;}); }catch{} return __origCreate(b); }; true`);
  await clickTestId('export-data-btn');
  await sleep(350);
  const exportText = await evaluate(`window.__kwExportText || ''`);
  record('匯出本機資料且不含 AI 金鑰', exportText.includes('"profile"') && exportText.includes('阿晨') && !exportText.includes(TEST_KEY), `bytes=${exportText.length}`);
  await clickTestId('caps-back');

  // 14) 自訂模型 429 → 自動改用備援 auto 成功
  await clickTestId('sprite-btn');
  await clickTestId('control-ai');
  await waitFor(`Boolean(document.querySelector('[data-testid="ai-model-input"]'))`, 1500);
  await fillInput('ai-model-input', 'acme/model-x');
  await clickTestId('ai-model-save');
  await clickTestId('ai-close');
  openrouterRequests.length = 0;
  await enableOpenRouterMock(async (req) => {
    const body = JSON.parse(req.postData || '{}');
    if (body.model === 'acme/model-x') return { code: 429, body: { error: { message: 'rate limited' } } };
    if (body.model === 'openrouter/auto') return { code: 200, body: { choices: [{ message: { content: '備援模型回覆：已整理完成。' } }] } };
    return { code: 400, body: {} };
  });
  await submitText('觸發備援模型');
  await waitFor(`Boolean(document.querySelector('[data-testid="option-start"]'))`, 5000);
  await clickTestId('option-start');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'done'`, 10000);
  const modelsCalled = openrouterRequests.filter((r) => r.url.includes('/chat/completions')).map((r) => JSON.parse(r.body).model);
  await clickTestId('shelf');
  await waitFor(`Boolean(document.querySelector('[data-testid="product-body"]'))`, 1500);
  const fbBody = await evaluate(`document.querySelector('[data-testid="product-body"]')?.textContent || ''`);
  record('429 額度時自動改用備援模型重試成功', modelsCalled[0] === 'acme/model-x' && modelsCalled[1] === 'openrouter/auto' && /備援模型回覆/.test(fbBody), modelsCalled.join(' -> '));
  await clickTestId('shelf-back');
  await waitFor(`!document.querySelector('[data-testid="shelf-modal"]')`, 1500);
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'idle'`, 5000);

  // 15) 401 授權失效 → 白話說明、清除金鑰、仍以本機示範完成
  await enableOpenRouterMock(async () => ({ code: 401, body: { error: { message: 'unauthorized' } } }));
  await submitText('測試授權失效');
  await waitFor(`Boolean(document.querySelector('[data-testid="option-start"]'))`, 5000);
  await clickTestId('option-start');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'done'`, 10000);
  const authToast = await evaluate(`document.querySelector('[data-testid="toast"]')?.textContent || ''`);
  const keyAfter401 = await evaluate(`localStorage.getItem('kw_ai_key_v1')`);
  await clickTestId('shelf');
  await waitFor(`Boolean(document.querySelector('[data-testid="product-body"]'))`, 1500);
  const fb401 = await evaluate(`document.querySelector('[data-testid="product-body"]')?.textContent || ''`);
  record('401 授權失效：白話說明、清除金鑰、改用示範結果完成', /授權失效/.test(authToast) && keyAfter401 === null && /本機示範結果/.test(fb401), authToast.slice(0, 32));
  await clickTestId('shelf-back');
  await waitFor(`!document.querySelector('[data-testid="shelf-modal"]')`, 1500);
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'idle'`, 5000);
  await disableOpenRouterMock();

  // 16) 重連後中斷連結
  await evaluate(`localStorage.setItem('kw_ai_key_v1', 'sk-or-v1-reconnect-test'); true`);
  await navigateTo(BASE);
  await waitFor(`document.querySelector('[data-testid="stage"]')?.dataset.ai === 'connected'`, 3000);
  await clickTestId('sprite-btn');
  await clickTestId('control-ai');
  await waitFor(`Boolean(document.querySelector('[data-testid="ai-disconnect-btn"]'))`, 1500);
  const connectedText = await evaluate(`document.querySelector('[data-testid="ai-status"]')?.textContent || ''`);
  await clickTestId('ai-disconnect-btn');
  await sleep(200);
  const keyGone = await evaluate(`localStorage.getItem('kw_ai_key_v1')`);
  const statusDemo = await evaluate(`document.querySelector('[data-testid="ai-status"]')?.textContent || ''`);
  record('中斷連結清除本機金鑰並回到示範模式', connectedText.includes('已連結') && keyGone === null && /本機示範/.test(statusDemo), statusDemo);
  await clickTestId('ai-close');

  // 17) PWA manifest / service worker
  const manifestOk = await evaluate(`Boolean(document.querySelector('link[rel="manifest"]'))`);
  const manifestName = await evaluate(`fetch(document.querySelector('link[rel="manifest"]').href).then(r => r.json()).then(j => j.name).catch(() => '')`, true);
  const swInfo = await evaluate(`navigator.serviceWorker && navigator.serviceWorker.ready ? navigator.serviceWorker.ready.then(r => ({ scope: r.scope, active: Boolean(r.active) })) : Promise.resolve(null)`, true);
  record('PWA manifest 與 Service Worker 註冊成功', Boolean(manifestOk) && Boolean(manifestName) && Boolean(swInfo && swInfo.active), JSON.stringify({ manifestName, swInfo }));

  // 18) 刪除全部本機資料（兩段確認）
  await clickTestId('capabilities-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="caps-modal"]'))`, 1500);
  const keysBefore = await evaluate(`Object.keys(localStorage).filter(k => k.startsWith('kw_')).length`);
  await clickTestId('delete-data-btn');
  await sleep(120);
  const armedLabel = await evaluate(`document.querySelector('[data-testid="delete-data-btn"]')?.textContent || ''`);
  await clickTestId('delete-data-btn');
  await sleep(300);
  const keysAfter = await evaluate(`Object.keys(localStorage).filter(k => k.startsWith('kw_')).length`);
  const stageReset = await evaluate(`document.querySelector('[data-testid="stage"]').dataset.ai`);
  record('刪除全部資料需兩段確認、清空本機 kw_* 鍵並重置', keysBefore > 0 && /確認/.test(armedLabel) && keysAfter === 0 && stageReset === 'demo', `${keysBefore}->${keysAfter}`);

  return { summary };
}

async function main() {
  const { child, cdp: conn, ws } = await launchChrome();
  cdp = conn;
  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await cdp.send('Network.clearBrowserCache');
    await cdp.send('Log.enable');
    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        const text = (p.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        // 真實 4xx/5xx 由 Network.responseReceived 的 httpErrors 檢查（排除 mock OpenRouter）；
        // 這裡略過 Chrome 對 fetch 非 2xx 的通用 "Failed to load resource" 訊息，避免重複誤判。
        if (!/favicon/i.test(text) && !/^Failed to load resource/.test(text)) consoleErrors.push(text);
      }
    });
    cdp.on('Runtime.exceptionThrown', (p) => {
      consoleErrors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'exception');
    });
    cdp.on('Log.entryAdded', (p) => {
      if (p.entry?.level === 'error' && !/favicon/i.test(p.entry.text || '')) {
        if (String(p.entry.url || '').startsWith('https://openrouter.ai/')) return;
        if (/^Failed to load resource/.test(p.entry.text || '')) return;
        consoleErrors.push(p.entry.text || 'log error');
      }
    });
    cdp.on('Network.requestWillBeSent', (p) => {
      networkUrls.add(p.request.url);
    });
    cdp.on('Network.responseReceived', (p) => {
      if (p.response.status >= 400 && !p.response.url.startsWith('https://openrouter.ai/')) httpErrors.push(`${p.response.status} ${p.response.url}`);
    });
    cdp.on('Fetch.requestPaused', async (p) => {
      const req = p.request;
      try {
        if (req.method === 'OPTIONS') {
          await cdp.send('Fetch.fulfillRequest', {
            requestId: p.requestId,
            responseCode: 204,
            responseHeaders: CORS_HEADERS,
            body: '',
          });
          return;
        }
        openrouterRequests.push({ url: req.url, method: req.method, headers: req.headers || {}, body: req.postData || '' });
        let resp = { code: 200, body: {} };
        if (openrouterHandler) {
          try {
            resp = await openrouterHandler(req);
          } catch {
            resp = { code: 500, body: {} };
          }
        }
        const bodyB64 = Buffer.from(JSON.stringify(resp.body)).toString('base64');
        await cdp.send('Fetch.fulfillRequest', {
          requestId: p.requestId,
          responseCode: resp.code,
          responseHeaders: CORS_HEADERS,
          body: bodyB64,
        });
      } catch {
        /* 請求可能已被取消 */
      }
    });

    const desktop = await runDesktopFlow();
    const stage2 = await runStage2();
    const beforeMobileErrors = consoleErrors.length;
    const mobile = await runMobile();
    const perf = await runPerf();

    const external = [...networkUrls].filter((u) => {
      try {
        const url = new URL(u);
        return url.protocol.startsWith('http') && url.host !== EXPECT_HOST && url.host !== 'openrouter.ai';
      } catch {
        return false;
      }
    });
    record('無第三方網路請求（僅允許使用者主動連結的 OpenRouter；無 CDN／追蹤）', external.length === 0, external.slice(0, 5).join(', '));
    record('Console 無致命錯誤', consoleErrors.length === 0 && httpErrors.length === 0, [...consoleErrors.slice(0, 2), ...httpErrors].join(' | '));

    const summary = {
      time: new Date().toISOString(),
      base: BASE,
      desktop: { respondMs: desktop.respondMs },
      stage2: { summary: stage2.summary },
      mobile: { respondMs: mobile.respondMs, consoleErrorsBeforeMobile: beforeMobileErrors },
      perf,
      results,
      consoleErrors,
      externalRequests: external,
      httpErrors,
      pass: results.every((r) => r.ok) && consoleErrors.length === 0 && httpErrors.length === 0,
    };
    writeFileSync(path.join(evidenceDir, 'flow-test.json'), JSON.stringify(summary, null, 2));
    const lines = [];
    lines.push('=== 酷酷窩動畫小樣原型 e2e 實跑結果 ===');
    lines.push(`時間：${summary.time}`);
    lines.push(`網址：${BASE}`);
    for (const r of results) lines.push(`[${r.ok ? 'PASS' : 'FAIL'}] ${r.name}${r.detail ? ' — ' + r.detail : ''}`);
    lines.push(`\nconsoleErrors: ${consoleErrors.length}`);
    lines.push(`externalRequests: ${external.length}`);
    lines.push(`\nperf: ${JSON.stringify(perf, null, 2)}`);
    lines.push(`\nOVERALL: ${summary.pass ? 'PASS' : 'FAIL'}`);
    writeFileSync(path.join(evidenceDir, 'flow-test.txt'), lines.join('\n') + '\n');
    console.log(lines.slice(0, 3).join('\n'));
    console.log(`OVERALL: ${summary.pass ? 'PASS' : 'FAIL'}`);
    process.exitCode = summary.pass ? 0 : 1;
  } finally {
    try {
      ws.close();
    } catch {
      /* ignore */
    }
    child.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('E2E 執行失敗：', err);
  writeFileSync(
    path.join(evidenceDir, 'flow-test.txt'),
    `E2E 執行失敗：${err.stack || err}\n` + results.map((r) => `[${r.ok ? 'PASS' : 'FAIL'}] ${r.name} — ${r.detail}`).join('\n')
  );
  process.exit(1);
});
