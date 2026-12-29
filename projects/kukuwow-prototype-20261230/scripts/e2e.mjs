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

  // 等回到待命，測角色互動、語系、取消、能力卡、重看短劇
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'idle'`, 5000);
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
  return { respondMs, dom };
}

async function runPerf() {
  await setViewport(1440, 900, false);
  await cdp.send('Network.enable');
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
        if (!/favicon/i.test(text)) consoleErrors.push(text);
      }
    });
    cdp.on('Runtime.exceptionThrown', (p) => {
      consoleErrors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'exception');
    });
    cdp.on('Log.entryAdded', (p) => {
      if (p.entry?.level === 'error' && !/favicon/i.test(p.entry.text || '')) consoleErrors.push(p.entry.text);
    });
    cdp.on('Network.requestWillBeSent', (p) => {
      networkUrls.add(p.request.url);
    });
    cdp.on('Network.responseReceived', (p) => {
      if (p.response.status >= 400) httpErrors.push(`${p.response.status} ${p.response.url}`);
    });

    const desktop = await runDesktopFlow();
    const beforeMobileErrors = consoleErrors.length;
    const mobile = await runMobile();
    const perf = await runPerf();

    const external = [...networkUrls].filter((u) => {
      try {
        const url = new URL(u);
        return url.protocol.startsWith('http') && url.host !== EXPECT_HOST;
      } catch {
        return false;
      }
    });
    record('無第三方網路請求（零外部 CDN／追蹤）', external.length === 0, external.slice(0, 5).join(', '));
    record('Console 無致命錯誤', consoleErrors.length === 0 && httpErrors.length === 0, [...consoleErrors.slice(0, 2), ...httpErrors].join(' | '));

    const summary = {
      time: new Date().toISOString(),
      base: BASE,
      desktop: { respondMs: desktop.respondMs },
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
