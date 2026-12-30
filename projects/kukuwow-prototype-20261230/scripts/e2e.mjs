#!/usr/bin/env node
/**
 * 酷酷窩第三階段整合 e2e（Chrome headless CDP，桌面 1440x900 + 手機 390x844）
 * 覆蓋使用者 12 項修正＋核心回歸（任務、控制卡、模型卡、AI OAuth/mock 任務、DLP、PWA、隱私、音效）。
 * 用法：node scripts/e2e.mjs（需先啟動 out/ 伺服器 http://127.0.0.1:8931/）
 */
import { spawn, execFileSync } from 'node:child_process';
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
    this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${JSON.stringify(msg.error.data || '')})`));
        else resolve(msg.result);
      } else if (msg.method) {
        for (const cb of this.handlers.get(msg.method) || []) cb(msg.params);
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
  on(method, cb) { const l = this.handlers.get(method) || []; l.push(cb); this.handlers.set(method, l); }
  once(method) {
    return new Promise((resolve) => {
      const cb = (params) => {
        const l = this.handlers.get(method) || [];
        this.handlers.set(method, l.filter((f) => f !== cb));
        resolve(params);
      };
      this.on(method, cb);
    });
  }
}

let cdp;
let consoleErrors = [];
let httpErrors = [];
let networkUrls = new Set();
let openrouterHandler = null;
let openrouterRequests = [];
const results = [];
const CORS_HEADERS = [
  { name: 'Access-Control-Allow-Origin', value: '*' },
  { name: 'Access-Control-Allow-Headers', value: 'Content-Type, Authorization, X-Title' },
  { name: 'Access-Control-Allow-Methods', value: 'POST, OPTIONS' },
  { name: 'Content-Type', value: 'application/json' },
];
const evidenceDir = path.join(ROOT, 'evidence');
const shotDir = path.join(ROOT, 'screenshots');
mkdirSync(evidenceDir, { recursive: true });
mkdirSync(shotDir, { recursive: true });

function record(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '') });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`);
}

async function launchChrome() {
  const userDir = `/tmp/opencode/chrome-kw-s3-${process.pid}`;
  const child = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars',
    '--mute-audio', '--autoplay-policy=no-user-gesture-required',
    `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${userDir}`, '--window-size=1440,900', 'about:blank',
  ], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 80; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) { wsUrl = page.webSocketDebuggerUrl; break; }
    } catch { /* wait */ }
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

async function evaluate(expression, awaitPromise = false) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise, userGesture: true });
  if (res.exceptionDetails) {
    throw new Error(`evaluate exception: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`);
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
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  writeFileSync(path.join(shotDir, filename), Buffer.from(data, 'base64'));
  return filename;
}
async function setViewport(width, height, mobile) {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile, screenWidth: width, screenHeight: height });
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: mobile ? 5 : 1 });
}
async function navigateTo(url) {
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url });
  await loaded;
  await waitFor(`document.querySelector('[data-testid="stage"]') && document.documentElement.getAttribute('data-kw-ready') === '1'`, 12000);
  await sleep(180);
}
async function clearStorage() {
  await cdp.send('Storage.clearDataForOrigin', { origin: new URL(BASE).origin, storageTypes: 'local_storage' });
}
async function resetFresh() {
  await clearStorage();
  await navigateTo(BASE);
}
async function skipDemo() {
  if (await evaluate(`Boolean(document.querySelector('[data-testid="demo-skip"]'))`)) {
    await evaluate(`document.querySelector('[data-testid="demo-skip"]').click()`);
    await waitFor(`!document.querySelector('[data-testid="demo-caption"]')`, 4000);
    await sleep(300);
  }
}
async function clickTestId(id) {
  const ok = await evaluate(`(() => { const el = document.querySelector('[data-testid="${id}"]'); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error(`clickTestId: not found ${id}`);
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
async function submitText(text) {
  await fillInput('input', text);
  await evaluate(`document.querySelector('[data-testid="dock"]').requestSubmit()`);
}
async function getJSON(key, fallback) {
  const raw = await evaluate(`localStorage.getItem(${JSON.stringify(key)})`);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}
async function getProfile() { return getJSON('kw_profile_v1', {}); }
async function getProducts() { return getJSON('kw_products_v1', []); }
async function enableMock(handler) {
  openrouterHandler = handler;
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: 'https://openrouter.ai/*', requestStage: 'Request' }] });
}
async function disableMock() {
  openrouterHandler = null;
  try { await cdp.send('Fetch.disable'); } catch { /* ignore */ }
}
async function rotateTo(target) {
  await evaluate(`(() => {
    const el = document.querySelector('[data-testid="scene-world"]');
    const cur = Number(el.dataset.viewAngle || 0);
    const tileW = innerHeight * 16 / 9;
    const delta = ((${target} - cur) % 360 + 360) % 360;
    const dx = -(delta / 180) * tileW;
    const rect = el.getBoundingClientRect();
    const x0 = rect.left + rect.width * 0.5, y0 = rect.top + rect.height * 0.45;
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, clientX: x0, clientY: y0, button: 0 }));
    el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 7, clientX: x0 + dx, clientY: y0 }));
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, clientX: x0 + dx, clientY: y0 }));
    return true;
  })()`);
  await sleep(180);
}
async function openAIAccount() {
  if ((await evaluate(`document.querySelector('[data-testid="sprite"]')?.dataset.visible`)) !== 'true') await clickTestId('call-sprite-btn');
  await clickTestId('sprite-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="control-card"]'))`, 1500);
  await clickTestId('control-ai');
  await waitFor(`Boolean(document.querySelector('[data-testid="ai-account-panel"]'))`, 1500);
}

/* ================================ 桌面測試 ================================ */
async function runDesktop() {
  await setViewport(1440, 900, false);
  await resetFresh();
  // --- 2/7：demo 後隱藏、唯一輸入框、呼叫按鈕、開場一男一女 ---
  record('首次開啟短劇播放、小精靈現身', await evaluate(`Boolean(document.querySelector('[data-testid="demo-caption"]')) && document.querySelector('[data-testid="sprite"]')?.dataset.visible === 'true'`));
  await screenshot('desktop-demo.png');
  await skipDemo();
  const afterDemo = await evaluate(`({
    vis: document.querySelector('[data-testid="sprite"]')?.dataset.visible,
    phase: document.querySelector('[data-testid="sprite"]')?.dataset.phase,
    call: Boolean(document.querySelector('[data-testid="call-sprite-btn"]')),
    inputCount: document.querySelectorAll('input,textarea').length,
    chatInput: Boolean(document.querySelector('[data-testid="chat-input"]')),
    spriteCount: document.querySelectorAll('[data-testid="sprite"]').length,
    mainPlaceholder: document.querySelector('[data-testid="input"]')?.getAttribute('placeholder') || '',
  })`);
  record('Demo 結束小精靈自動隱藏、回到待機', afterDemo.vis === 'false' && afterDemo.phase === 'idle', JSON.stringify(afterDemo));
  record('畫面只有唯一訊息輸入框＋呼叫小精靈按鈕、無 chat-input', afterDemo.inputCount === 1 && afterDemo.chatInput === false && afterDemo.call === true, `inputs=${afterDemo.inputCount}`);
  const twoChars = await evaluate(`(() => {
    const ids = ['character-male','character-female'];
    return ids.map((id) => { const el = document.querySelector('[data-testid="' + id + '"]'); if (!el) return { id, ok: false }; const r = el.getBoundingClientRect(); return { id, ok: r.width > 20 && r.height > 60 && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1 }; });
  })()`);
  record('開場客廳同時有一男一女兩位人物且可點', twoChars.every((c) => c.ok), JSON.stringify(twoChars));
  record('小精靈正面朝前（data-facing=front、無負 scaleX）', await evaluate(`document.querySelector('[data-testid="sprite"]')?.dataset.facing === 'front' && !getComputedStyle(document.querySelector('.sprite-bob')).transform.startsWith('matrix(-')`));
  await screenshot('desktop-1440x900.png');
  await screenshot('desktop-living-two-characters.png');

  // --- 2：呼叫小精靈飛到中央放大 ---
  await clickTestId('call-sprite-btn');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.visible === 'true' && document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'respond'`, 2000);
  await sleep(1250);
  const called = await evaluate(`(() => { const el = document.querySelector('[data-testid="sprite"]'); const r = el.getBoundingClientRect(); return { bubble: document.querySelector('[data-testid="sprite-bubble"]')?.textContent || '', cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, vw: innerWidth, vh: innerHeight }; })()`);
  record('按呼叫後小精靈飛到畫面中央放大對著使用者說話', Math.abs(called.cx - called.vw / 2) < 40 && called.bubble.length > 0 && called.w >= 190, `bubble=${called.bubble} w=${called.w}`);
  await screenshot('desktop-call-sprite.png');

  // --- 1：聊天 vs 任務 ---
  const prodBefore = (await getProducts()).length;
  await submitText('你是誰');
  await waitFor(`(document.querySelector('[data-testid="sprite-bubble"]')?.textContent || '').includes('小精靈')`, 3000);
  await sleep(200);
  const identity = await evaluate(`({ bubble: document.querySelector('[data-testid="sprite-bubble"]')?.textContent || '', options: Boolean(document.querySelector('[data-testid="option-start"]')) })`);
  const prodAfterIdentity = (await getProducts()).length;
  record('問「你是誰」直接回答自我介紹、不成為成品也不出任務選項卡', /我是酷酷窩的小精靈/.test(identity.bubble) && !identity.options && prodAfterIdentity === prodBefore, identity.bubble.slice(0, 36));
  await screenshot('desktop-chat-identity.png');

  // spriteHide=600 自動隱藏
  await navigateTo(`${BASE}?spriteHide=600&clock=14`);
  await sleep(300);
  record('再次開啟小精靈保持隱藏', (await evaluate(`document.querySelector('[data-testid="sprite"]')?.dataset.visible`)) === 'false');
  await clickTestId('call-sprite-btn');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.visible === 'true'`, 1500);
  await submitText('謝謝你');
  await waitFor(`(document.querySelector('[data-testid="sprite-bubble"]')?.textContent || '').includes('不客氣')`, 2500);
  await sleep(1200);
  record('小精靈回覆後自動再隱藏（?spriteHide=600 實測）', (await evaluate(`document.querySelector('[data-testid="sprite"]')?.dataset.visible`)) === 'false');

  // 意圖模糊 → clarify
  await clickTestId('call-sprite-btn');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.visible === 'true'`, 1500);
  await submitText('幫我');
  await waitFor(`Boolean(document.querySelector('[data-testid="intent-options"]'))`, 2500);
  const clarify = await evaluate(`({ bubble: document.querySelector('[data-testid="sprite-bubble"]')?.textContent || '', chatBtn: Boolean(document.querySelector('[data-testid="intent-chat-btn"]')), taskBtn: Boolean(document.querySelector('[data-testid="intent-task-btn"]')) })`);
  record('模糊請求（「幫我」）以白話選項卡詢問想聊天還是交辦', /聊聊天|完成一件事/.test(clarify.bubble) && clarify.chatBtn && clarify.taskBtn);
  await screenshot('desktop-intent-clarify.png');
  await clickTestId('intent-chat-btn');
  await sleep(250);
  record('clarify 選「聊聊天」不會建立任務', (await getProducts()).length === prodBefore && (await evaluate(`document.querySelectorAll('.board-task').length`)) === 0);

  // 任務流程（含暫停、控制卡、模型卡）
  await submitText('幫我整理昨天的檔案');
  await waitFor(`Boolean(document.querySelector('[data-testid="option-start"]'))`, 5000);
  const repeat = await evaluate(`document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''`);
  record('交辦工作「幫我整理昨天的檔案」走任務流程並複述重點', /幫我整理昨天的檔案/.test(repeat), repeat.slice(0, 40));
  await clickTestId('option-start');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'working'`, 3000, 30);
  await clickTestId('sprite-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="control-card"]'))`, 1500);
  await clickTestId('control-pause');
  await sleep(250);
  const p1 = Number(await evaluate(`document.querySelector('[data-testid="progress-readout"]').textContent`));
  await sleep(600);
  const p2 = Number(await evaluate(`document.querySelector('[data-testid="progress-readout"]').textContent`));
  await clickTestId('control-pause');
  await sleep(400);
  const p3 = Number(await evaluate(`document.querySelector('[data-testid="progress-readout"]').textContent`));
  record('控制卡暫停／繼續有效', p1 === p2 && p3 > p2, `${p1}->${p2}->${p3}`);
  await clickTestId('control-switch');
  await waitFor(`Boolean(document.querySelector('[data-testid="model-card-fast"]'))`, 2000);
  await clickTestId('model-card-fast');
  record('模型卡可切換（外觀模型變更）', (await evaluate(`document.querySelector('[data-testid="sprite"]')?.dataset.model`)) === 'fast');
  await sleep(1400);
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'done'`, 12000, 80);
  const prodAfterTask = await getProducts();
  record('任務完成、成品上架且為本機示範結果', prodAfterTask.length === prodBefore + 1 && /本機示範結果/.test(prodAfterTask[0]?.body || ''), `products=${prodAfterTask.length}`);
  await sleep(400);
  await screenshot('desktop-task-done.png');

  // 第一次任務完成 → 個人化邀請
  await waitFor(`Boolean(document.querySelector('[data-testid="personalization-panel"]'))`, 6000);
  await sleep(450);
  await screenshot('desktop-personalize.png');
  await fillInput('personalize-name-input', '阿晨');
  await clickTestId('personalize-name-save');
  await clickTestId('relation-family');
  await clickTestId('style-festival');
  await sleep(150);
  record('任務完成後才邀請個人化，可改名／關係／家風格', (await getProfile()).name === '阿晨' && (await getProfile()).relation === 'family' && (await getProfile()).style === 'festival');
  await clickTestId('personalize-later');
  await waitFor(`!document.querySelector('[data-testid="personalization-panel"]')`, 2000);
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.visible === 'false'`, 2000);
  record('關閉個人化後小精靈回到隱藏', true);

  // --- 4：人物互動（起身面向、單一輸入框、卡片無輸入框）---
  const tfBefore = await evaluate(`getComputedStyle(document.querySelector('[data-testid="character-male"] .char-sprite')).transform`);
  const prodCountBeforeChar = (await getProducts()).length;
  await clickTestId('character-male');
  await sleep(500);
  const charState = await evaluate(`({
    state: document.querySelector('[data-testid="character-male"]')?.dataset.state,
    tf: getComputedStyle(document.querySelector('[data-testid="character-male"] .char-sprite')).transform,
    bubble: document.querySelector('[data-testid="character-bubble-male"]')?.textContent || '',
    cardInputs: document.querySelectorAll('[data-testid="interaction-card"] input, [data-testid="interaction-card"] textarea').length,
    allInputs: document.querySelectorAll('input,textarea').length,
    placeholder: document.querySelector('[data-testid="input"]')?.getAttribute('placeholder') || '',
    target: document.querySelector('[data-testid="active-target"]')?.textContent || '',
    chatInput: Boolean(document.querySelector('[data-testid="chat-input"]')),
  })`);
  record('點人物起身面向使用者回應（狀態 responding、transform 改變、說話）', charState.state === 'responding' && charState.tf !== tfBefore && charState.bubble.length > 0, `bubble=${charState.bubble.slice(0, 24)}`);
  record('人物卡片沒有第二個輸入框、底部仍是唯一對話框', charState.cardInputs === 0 && charState.allInputs === 1 && charState.target === 'male' && /阿晨/.test(charState.placeholder) && !charState.chatInput, `inputs=${charState.allInputs}`);
  await screenshot('desktop-character-respond.png');
  await submitText('今天好嗎');
  await sleep(350);
  const charReply = await evaluate(`document.querySelector('[data-testid="character-bubble-male"]')?.textContent || ''`);
  record('用底部同一個對話框跟人物聊天有回覆、不產生成品', charReply.length > 0 && (await getProducts()).length === prodCountBeforeChar, charReply.slice(0, 26));
  await clickTestId('character-female');
  await sleep(450);
  record('點女性人物（小晴）也有起身回應與對話泡泡', (await evaluate(`document.querySelector('[data-testid="character-female"]')?.dataset.state`)) === 'responding' && (await evaluate(`(document.querySelector('[data-testid="character-bubble-female"]')?.textContent || '').length > 0`)));
  // 人物卡片按鈕：狀態／換衣服／一起做事
  await clickTestId('interaction-status');
  await waitFor(`Boolean(document.querySelector('[data-testid="status-panel"]'))`, 1500);
  record('人物卡片「看狀態」可開', true);
  await clickTestId('status-close');
  await clickTestId('character-male');
  await clickTestId('interaction-outfit');
  await waitFor(`Boolean(document.querySelector('[data-testid="outfit-panel"]'))`, 1500);
  await clickTestId('outfit-tee');
  await sleep(200);
  record('人物卡片「換衣服」有效並記住', (await getProfile()).outfit === 'tee');
  await clickTestId('character-male');
  await clickTestId('interaction-do');
  await waitFor(`Boolean(document.querySelector('[data-testid="option-later"]'))`, 4500);
  const doTask = await evaluate(`document.querySelector('.board-task-text')?.textContent || ''`);
  record('人物卡片「一起做事」觸發任務流程', /下午茶/.test(doTask), doTask);
  await clickTestId('option-later');
  await sleep(1200);
  await evaluate(`document.querySelector('[data-testid="target-chip-clear"]')?.click()`).catch(() => {});

  // 貓、狗互動（叫聲＋文字＋同一輸入框）
  const seqBeforePet = Number(await evaluate(`document.querySelector('[data-testid="stage"]')?.dataset.audioEventSeq || 0`));
  await clickTestId('pet-cat');
  await sleep(300);
  const catClick = await evaluate(`({
    bubble: document.querySelector('[data-testid="pet-bubble-cat"]')?.textContent || '',
    ev: document.querySelector('[data-testid="stage"]')?.dataset.audioEvent || '',
    seq: Number(document.querySelector('[data-testid="stage"]')?.dataset.audioEventSeq || 0),
    target: document.querySelector('[data-testid="active-target"]')?.textContent || '',
    placeholder: document.querySelector('[data-testid="input"]')?.getAttribute('placeholder') || '',
    log: document.querySelector('[data-testid="audio-event-log"]')?.textContent || '',
  })`);
  record('點貓有喵叫聲事件＋文字回應並切換同一對話對象', /喵/.test(catClick.bubble) && catClick.ev === 'meow' && catClick.seq > seqBeforePet && catClick.target === 'cat' && /小橘貓/.test(catClick.placeholder) && catClick.log.includes('meow'), `ev=${catClick.ev} bubble=${catClick.bubble.slice(0, 16)}`);
  await submitText('你餓了嗎');
  await sleep(300);
  const catReply = await evaluate(`document.querySelector('[data-testid="pet-bubble-cat"]')?.textContent || ''`);
  record('對貓輸入文字有動物語言文字回覆並再次叫一聲', /喵/.test(catReply) && Number(await evaluate(`document.querySelector('[data-testid="stage"]')?.dataset.audioEventSeq || 0`)) > catClick.seq, catReply.slice(0, 30));
  await screenshot('desktop-pet-cat.png');
  await clickTestId('pet-dog');
  await sleep(300);
  const dogClick = await evaluate(`({ bubble: document.querySelector('[data-testid="pet-bubble-dog"]')?.textContent || '', ev: document.querySelector('[data-testid="stage"]')?.dataset.audioEvent || '' })`);
  record('點狗有汪叫聲事件＋文字回應', /汪/.test(dogClick.bubble) && dogClick.ev === 'bark', dogClick.bubble.slice(0, 22));
  await submitText('要散步嗎');
  await sleep(300);
  const dogReply = await evaluate(`document.querySelector('[data-testid="pet-bubble-dog"]')?.textContent || ''`);
  record('對狗輸入文字有回覆', /汪/.test(dogReply), dogReply.slice(0, 30));
  await clickTestId('target-chip-clear');
  record('可切回小精靈對話對象（只有一個輸入框）', (await evaluate(`document.querySelector('[data-testid="active-target"]')?.textContent`)) === 'sprite' && (await evaluate(`document.querySelectorAll('input,textarea').length`)) === 1);

  // 植物卡（室內）
  await clickTestId('plant-hotspot');
  await waitFor(`Boolean(document.querySelector('[data-testid="plant-card"]'))`, 1500);
  const plantCard = await evaluate(`({ text: document.querySelector('[data-testid="plant-card"]')?.textContent || '', stage: document.querySelector('[data-testid="plant-card-stage"]')?.textContent || '' })`);
  record('碰室內植物顯示生長狀況卡片（種類／階段／天數）', /室內盆栽/.test(plantCard.text) && plantCard.stage.length > 0, plantCard.stage);
  await sleep(350);
  await screenshot('desktop-plant-card.png');
  await clickTestId('plant-card-close');

  // --- DLP 敏感資料 ---
  await clickTestId('call-sprite-btn');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.visible === 'true'`, 1500);
  const prodBeforeDlp = (await getProducts()).length;
  await submitText('我的身分證是 A123456789');
  await sleep(350);
  const dlpBubble = await evaluate(`document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''`);
  const logsStr = await evaluate(`localStorage.getItem('kw_logs_v1') || ''`);
  record('DLP 敏感資料被擋、不送出、不記原文、不成品', /敏感|不會把它送/.test(dlpBubble) && logsStr.includes('已阻擋敏感資料外送') && !logsStr.includes('A123456789') && (await getProducts()).length === prodBeforeDlp, dlpBubble.slice(0, 30));

  // --- AI 帳號 OAuth mock、真聊天、真任務 ---
  const TEST_KEY = 'sk-or-v1-e2etestkey-0123456789';
  await enableMock(async (req) => {
    if (req.url.includes('/auth/keys')) return { code: 200, body: { key: TEST_KEY } };
    if (req.url.includes('/chat/completions')) {
      const body = JSON.parse(req.postData || '{}');
      const isTask = JSON.stringify(body.messages || []).includes('整理昨天的檔案');
      return { code: 200, body: { choices: [{ message: { content: isTask ? 'AI 整理完成：3 個資料夾、12 個檔案，重要檔案放最前面。' : '辛苦你了，先喝口水休息一下。' } }] } };
    }
    return { code: 400, body: {} };
  });
  await sleep(4500); // 等 DLP 小精靈隱藏後再開 AI 帳號流程
  await openAIAccount();
  await sleep(300);
  await screenshot('desktop-ai-panel.png');
  await clickTestId('ai-connect-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="ai-auth-link"]'))`, 3000);
  const authInfo = await evaluate(`({ href: document.querySelector('[data-testid="ai-auth-link"]').getAttribute('href'), pkce: sessionStorage.getItem('kw_oauth_pkce_v1') })`);
  const authUrl = new URL(authInfo.href);
  const pkce = JSON.parse(authInfo.pkce || '{}');
  const challengeExpected = createHash('sha256').update(pkce.verifier || '').digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  record('AI 帳號連結產生 PKCE S256 授權網址', authUrl.origin === 'https://openrouter.ai' && authUrl.searchParams.get('code_challenge_method') === 'S256' && authUrl.searchParams.get('code_challenge') === challengeExpected && authUrl.searchParams.get('state') === pkce.state);
  await clickTestId('ai-auth-cancel');
  const seedPkce = { verifier: 'e2e-verifier-'.padEnd(64, 'x'), state: 'e2e-state-123', createdAt: Date.now(), callbackUrl: BASE };
  await evaluate(`sessionStorage.setItem('kw_oauth_pkce_v1', ${JSON.stringify(JSON.stringify(seedPkce))}); true`);
  await navigateTo(`${BASE}?code=e2e-code-abc&state=e2e-state-123&spriteHide=600&clock=14`);
  await waitFor(`localStorage.getItem('kw_ai_key_v1') === ${JSON.stringify(TEST_KEY)}`, 5000);
  await sleep(350);
  const oauthState = await evaluate(`({ pkce: sessionStorage.getItem('kw_oauth_pkce_v1'), search: location.search, key: localStorage.getItem('kw_ai_key_v1'), body: document.body.innerText })`);
  record('OAuth 回跳換金鑰、verifier 用後即刪、URL 清理、金鑰不顯示', oauthState.pkce === null && !/code=|state=/.test(oauthState.search) && oauthState.key === TEST_KEY && !oauthState.body.includes(TEST_KEY), oauthState.search.slice(0, 40));
  await screenshot('desktop-ai-connected.png');
  await evaluate(`document.querySelector('[data-testid="ai-account-panel"] .icon-close')?.click()`);
  openrouterRequests.length = 0;
  await submitText('今天有點累');
  await waitFor(`(document.querySelector('[data-testid="sprite-bubble"]')?.textContent || '').includes('辛苦你了')`, 5000);
  const chatReq = openrouterRequests.find((r) => r.url.includes('/chat/completions'));
  const aiChat = await evaluate(`document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''`);
  record('已連結時小精靈一般聊天真的呼叫 OpenRouter 並標示 AI 回覆、不成品', Boolean(chatReq) && /AI 回覆/.test(aiChat) && /辛苦你了/.test(aiChat) && (await getProducts()).length === prodBeforeDlp, aiChat.slice(0, 36));
  await screenshot('desktop-sprite-ai-chat.png');
  await sleep(1200);
  record('AI 聊天後小精靈也會自動隱藏', (await evaluate(`document.querySelector('[data-testid="sprite"]')?.dataset.visible`)) === 'false');
  await clickTestId('call-sprite-btn');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.visible === 'true'`, 1500);
  const reqCountBeforeIdentity = openrouterRequests.length;
  await submitText('你是誰');
  await waitFor(`(document.querySelector('[data-testid="sprite-bubble"]')?.textContent || '').includes('小精靈')`, 2500);
  record('已連結時「你是誰」仍直接回答（不呼叫模型、不成品）', openrouterRequests.length === reqCountBeforeIdentity && /我是酷酷窩的小精靈/.test(await evaluate(`document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''`)));
  await sleep(1000);
  const prodBeforeAiTask = (await getProducts()).length;
  await submitText('幫我整理昨天的檔案');
  await waitFor(`Boolean(document.querySelector('[data-testid="option-start"]'))`, 5000);
  await clickTestId('option-start');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'done'`, 10000);
  const productsAi = await getProducts();
  record('已連結時真實 AI 任務完成成品含 AI 回覆內容', productsAi.length === prodBeforeAiTask + 1 && productsAi[0].isAi === true && /AI 整理完成/.test(productsAi[0].body || ''), productsAi[0]?.body?.slice(0, 26));
  await sleep(500);
  const shelfShot = await screenshot('desktop-ai-task.png');
  void shelfShot;
  await disableMock();
  await sleep(4500);

  // --- 6：音效切背景自動停／回來恢復 ---
  await clearStorage();
  await navigateTo(`${BASE}?clock=14&spriteHide=600`);
  await sleep(300);
  await evaluate(`document.querySelector('[data-testid="sound-btn"]').click()`);
  await waitFor(`document.querySelector('[data-testid="stage"]')?.dataset.audioState === 'playing'`, 3000);
  const audioOn = await evaluate(`({ s: document.querySelector('[data-testid="stage"]').dataset.audioState, c: document.querySelector('[data-testid="stage"]').dataset.audioContext })`);
  await evaluate(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); return true; })()`);
  await sleep(400);
  const audioHidden = await evaluate(`({ s: document.querySelector('[data-testid="stage"]').dataset.audioState, c: document.querySelector('[data-testid="stage"]').dataset.audioContext })`);
  await evaluate(`(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); return true; })()`);
  await sleep(500);
  const audioBack = await evaluate(`({ s: document.querySelector('[data-testid="stage"]').dataset.audioState, c: document.querySelector('[data-testid="stage"]').dataset.audioContext })`);
  await evaluate(`window.dispatchEvent(new Event('pagehide'))`);
  await sleep(300);
  const audioHide2 = await evaluate(`document.querySelector('[data-testid="stage"]').dataset.audioState`);
  await evaluate(`window.dispatchEvent(new Event('pageshow'))`);
  await sleep(400);
  const audioShow2 = await evaluate(`document.querySelector('[data-testid="stage"]').dataset.audioState`);
  record('音效切背景／pagehide 自動暫停（suspended），回來才恢復', audioOn.s === 'playing' && audioOn.c === 'running' && audioHidden.s === 'paused' && audioHidden.c === 'suspended' && audioBack.s === 'playing' && audioBack.c === 'running' && audioHide2 === 'paused' && audioShow2 === 'playing', JSON.stringify({ audioOn, audioHidden, audioBack, audioHide2, audioShow2 }));
  await evaluate(`document.querySelector('[data-testid="sound-btn"]').click()`);
  await sleep(200);

  // --- 5：夜景不壓暗（截圖 + brightness-check.py）---
  await navigateTo(`${BASE}?clock=14`);
  await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.period === 'afternoon'`, 3000);
  await sleep(500);
  await screenshot('stage3-day.png');
  const dayStyle = await evaluate(`({ overlay: Boolean(document.querySelector('.period-overlay')), bg: getComputedStyle(document.querySelector('.style-overlay')).opacity })`);
  await navigateTo(`${BASE}?clock=23`);
  await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.period === 'night'`, 3000);
  await sleep(500);
  await screenshot('stage3-night.png');
  const nightStyle = await evaluate(`({ tint: getComputedStyle(document.querySelector('.window-tint')).opacity, lamp: getComputedStyle(document.querySelector('.lamp-glow')).opacity, bg: getComputedStyle(document.querySelector('.style-overlay')).opacity, periodOverlay: Boolean(document.querySelector('.period-overlay')) })`);
  record('夜晚只用窗戶暮光＋燈光細節、無全螢幕深色遮罩', !dayStyle.overlay && !nightStyle.periodOverlay && nightStyle.tint === '1' && nightStyle.lamp === '1' && nightStyle.bg === '0', JSON.stringify(nightStyle));
  let brightPass = false; let brightDetail = '';
  try {
    const out = execFileSync('python3', [path.join(ROOT, 'scripts/brightness-check.py')], { cwd: ROOT, encoding: 'utf8' });
    brightPass = true; brightDetail = out.trim().split('\n').slice(-1)[0];
  } catch (e) { brightDetail = String(e.stdout || e.message).slice(-200); }
  record('夜景與日景平均亮度差 ≤12%（主場景清楚可互動）', brightPass, brightDetail);
  await screenshot('desktop-night-clear.png');

  // --- 8：五場景 ---
  await clickTestId('scene-btn-living');
  await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene === 'living'`, 2000);
  const sceneChecks = [];
  for (const id of ['bedroom', 'kitchen', 'bathroom', 'courtyard']) {
    await clickTestId(`scene-btn-${id}`);
    await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene === '${id}'`, 2500);
    await waitFor(`(() => { const img = document.querySelector('.scene-tile img'); return img && img.complete && img.naturalWidth > 0; })()`, 5000);
    await sleep(350);
    const info = await evaluate(`(() => ({
      scene: document.querySelector('[data-testid="scene-world"]')?.dataset.scene,
      bgLoaded: (() => { const img = document.querySelector('.scene-tile img'); return Boolean(img && img.complete && img.naturalWidth > 0); })(),
      male: Boolean(document.querySelector('[data-testid="character-male"]')),
      female: Boolean(document.querySelector('[data-testid="character-female"]')),
      plant: Boolean(document.querySelector('[data-testid="plant-hotspot"]')),
    }))()`);
    sceneChecks.push({ id, ...info });
    await screenshot(`stage3-${id}.png`);
  }
  record('五場景齊全（客廳／臥室／廚房／浴室／庭院），背景皆正常載入且有植物互動', sceneChecks.length === 4 && sceneChecks.every((c) => c.scene === c.id && c.bgLoaded && c.plant && (c.id === 'bathroom' ? !c.male && !c.female : c.male && c.female)), JSON.stringify(sceneChecks.map((c) => `${c.id}:${c.bgLoaded}`)));
  await clickTestId('scene-next');
  await sleep(250);
  record('場景列左右箭頭可循環切換（庭院→客廳）', (await evaluate(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene`)) === 'living');
  await clickTestId('scene-btn-courtyard');
  await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene === 'courtyard'`, 2500);

  // --- 8：庭院種植真實時間、節日、池塘、涼亭 ---
  await navigateTo(`${BASE}?date=2026-09-25&gardenDay=0&clock=14`);
  await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene === 'courtyard'`, 2500);
  await sleep(400);
  const fest = await evaluate(`({ banner: document.querySelector('[data-testid="festival-banner"]')?.textContent || '', meta: document.querySelector('[data-testid="scene-meta"]')?.textContent || '', plot0: document.querySelector('[data-testid="garden-plot-0"]')?.dataset.stage || '' })`);
  record('中秋節（?date=2026-09-25）庭院顯示節日旗幟與烤肉活動', /中秋節/.test(fest.banner) && /庭院烤肉/.test(fest.banner) && fest.meta.includes('mid_autumn'), fest.banner);
  record('花圃初始植物在 ?gardenDay=0 為種子階段', fest.plot0 === 'seed', fest.plot0);
  await screenshot('stage3-garden-seed.png');
  await clickTestId('garden-plot-1');
  await waitFor(`Boolean(document.querySelector('[data-testid="seed-chooser"]'))`, 1500);
  await clickTestId('seed-sunflower');
  await waitFor(`Boolean(document.querySelector('[data-testid="plant-card"]'))`, 1500);
  const sowCard = await evaluate(`({ kind: document.querySelector('[data-testid="plant-card-kind"]')?.textContent || '', stage: document.querySelector('[data-testid="plant-card-stage"]')?.textContent || '' })`);
  const garden = await getJSON('kw_garden_v1', []);
  record('庭院可播種（向日葵）並顯示生長卡、資料存 localStorage', garden[1]?.kind === 'sunflower' && typeof garden[1]?.plantedAt === 'number' && /向日葵/.test(sowCard.kind) && /種子/.test(sowCard.stage), JSON.stringify({ kind: sowCard.kind, stage: sowCard.stage }));
  await clickTestId('plant-card-close');
  // 把 plot1 種植時間改為 6 天前（模擬真實時間經過）後重載、不用 gardenDay 覆寫
  await evaluate(`(() => { const g = JSON.parse(localStorage.getItem('kw_garden_v1')); g[1].plantedAt = Date.now() - 6 * 86400000; localStorage.setItem('kw_garden_v1', JSON.stringify(g)); return true; })()`);
  await navigateTo(`${BASE}?date=2026-09-25&clock=14`);
  await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene === 'courtyard'`, 2500);
  await sleep(400);
  const bloomStage = await evaluate(`document.querySelector('[data-testid="garden-plot-1"]')?.dataset.stage`);
  record('植物依真實時間天數成長：種下 6 天後重載自動變成開花', bloomStage === 'bloom', `stage=${bloomStage}`);
  await screenshot('stage3-garden-bloom.png');
  await clickTestId('garden-plot-1');
  await waitFor(`Boolean(document.querySelector('[data-testid="plant-card"]'))`, 1500);
  const bloomCard = await evaluate(`({ kind: document.querySelector('[data-testid="plant-card-kind"]')?.textContent || '', stage: document.querySelector('[data-testid="plant-card-stage"]')?.textContent || '', text: document.querySelector('[data-testid="plant-card"]')?.textContent || '', watered: document.querySelector('[data-testid="plant-card-watered"]')?.textContent || '' })`);
  await clickTestId('water-plot-btn');
  await sleep(250);
  const wateredAfter = await evaluate(`document.querySelector('[data-testid="plant-card-watered"]')?.textContent || ''`);
  const gardenAfterWater = await getJSON('kw_garden_v1', []);
  record('植物卡顯示階段與天數，按澆水會更新時間並保存', /向日葵/.test(bloomCard.kind) && /開花/.test(bloomCard.stage) && /6/.test(bloomCard.text) && wateredAfter !== bloomCard.watered && Boolean(gardenAfterWater[1]?.wateredAt), `watered=${wateredAfter}`);
  await clickTestId('plant-card-close');
  await clickTestId('plant-hotspot');
  await waitFor(`Boolean(document.querySelector('[data-testid="plant-card"]'))`, 1500);
  record('室內植物卡也可從庭院植物熱點開啟', /室內盆栽/.test(await evaluate(`document.querySelector('[data-testid="plant-card"]')?.textContent || ''`)));
  await clickTestId('plant-card-close');

  // 池塘投石／餵魚
  await clickTestId('pond-throw-btn');
  await waitFor(`document.querySelector('[data-testid="pond"]')?.dataset.fishReaction === 'startled'`, 1500);
  await sleep(250);
  const pondThrow = await evaluate(`({ koi: document.querySelectorAll('.koi-startle').length, turtle: document.querySelectorAll('.turtle-hide').length, ripple: Boolean(document.querySelector('.pond-ripple')), msg: document.querySelector('[data-testid="pond-message"]')?.textContent || '', ev: document.querySelector('[data-testid="stage"]')?.dataset.audioEvent || '' })`);
  record('投入小石子到池塘：魚群受驚快速游開、烏龜縮頭、水波紋與文字', pondThrow.koi === 2 && pondThrow.turtle === 1 && pondThrow.ripple && /水波|魚/.test(pondThrow.msg) && pondThrow.ev === 'splash', `koi=${pondThrow.koi}`);
  await sleep(300);
  await screenshot('stage3-pond-startled.png');
  await sleep(3000);
  await clickTestId('pond-feed-btn');
  await waitFor(`document.querySelector('[data-testid="pond"]')?.dataset.fishReaction === 'feeding'`, 1500);
  await sleep(200);
  record('餵魚時魚群聚集（feeding 狀態與文字）', (await evaluate(`document.querySelectorAll('.koi-feed').length`)) === 2 && /飼料/.test(await evaluate(`document.querySelector('[data-testid="pond-message"]')?.textContent || ''`)));
  await sleep(3000);
  // 涼亭喝茶
  const affBeforeTea = Number((await getProfile()).affinity || 0);
  await clickTestId('pavilion-tea-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="pavilion-message"]'))`, 1500);
  const teaMsg = await evaluate(`document.querySelector('[data-testid="pavilion-message"]')?.textContent || ''`);
  const affAfterTea = Number((await getProfile()).affinity || 0);
  record('涼亭喝茶有熱茶文字回應與親密度 +1', /茶/.test(teaMsg) && affAfterTea === affBeforeTea + 1, `aff ${affBeforeTea}->${affAfterTea}`);
  await sleep(300);
  await screenshot('stage3-pavilion-tea.png');
  // 中秋烤肉
  const affBeforeFest = affAfterTea;
  await clickTestId('festival-activity-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="festival-message"]'))`, 1500);
  const festMsg = await evaluate(`document.querySelector('[data-testid="festival-message"]')?.textContent || ''`);
  const affAfterFest = Number((await getProfile()).affinity || 0);
  record('中秋節活動「庭院烤肉」可點並有節日文字與親密度 +2', /烤肉|中秋/.test(festMsg) && affAfterFest === affBeforeFest + 2, festMsg.slice(0, 30));
  await sleep(300);
  await screenshot('stage3-courtyard-midautumn.png');
  // 聖誕節與平日
  await navigateTo(`${BASE}?date=2026-12-25&clock=14`);
  await sleep(400);
  const xmas = await evaluate(`({ banner: document.querySelector('[data-testid="festival-banner"]')?.textContent || '', meta: document.querySelector('[data-testid="scene-meta"]')?.textContent || '' })`);
  await clickTestId('festival-activity-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="festival-message"]'))`, 1500);
  const xmasMsg = await evaluate(`document.querySelector('[data-testid="festival-message"]')?.textContent || ''`);
  record('聖誕節（?date=2026-12-25）有對應節日活動與訊息', /聖誕節/.test(xmas.banner) && /交換禮物/.test(xmas.banner) && /聖誕/.test(xmasMsg) && xmas.meta.includes('christmas'), xmas.banner);
  await sleep(300);
  await screenshot('stage3-courtyard-christmas.png');
  await navigateTo(`${BASE}?date=2026-12-30&clock=14`);
  await sleep(350);
  record('平日（?date=2026-12-30）沒有節日旗幟', !(await evaluate(`Boolean(document.querySelector('[data-testid="festival-banner"]'))`)));

  // --- 9：360 度旋轉（pointer 拖曳）＋截圖 + seam-check.py ---
  await clickTestId('scene-btn-living');
  await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene === 'living'`, 2000);
  await sleep(350);
  const rotBefore = await evaluate(`({ angle: document.querySelector('[data-testid="scene-world"]')?.dataset.viewAngle, tf: document.querySelector('[data-testid="scene-rotator"]')?.style.transform })`);
  await rotateTo(90);
  const rot90 = await evaluate(`({ angle: Number(document.querySelector('[data-testid="scene-world"]')?.dataset.viewAngle), tf: document.querySelector('[data-testid="scene-rotator"]')?.style.transform })`);
  record('拖曳背景可 360° 旋轉（角度變 90°、transform 改變）', Math.abs(rot90.angle - 90) <= 2 && rot90.tf !== rotBefore.tf, `angle=${rot90.angle}`);
  await screenshot('rot-90.png');
  await rotateTo(180); await screenshot('rot-180.png');
  await rotateTo(270); await screenshot('rot-270.png');
  await rotateTo(359);
  const rot359 = await evaluate(`Number(document.querySelector('[data-testid="scene-world"]')?.dataset.viewAngle)`);
  await screenshot('rot-359.png');
  await rotateTo(0);
  const rot0 = await evaluate(`Number(document.querySelector('[data-testid="scene-world"]')?.dataset.viewAngle)`);
  await screenshot('rot-0.png');
  record('角度可連續循環回到 0°（359° → 0°）', Math.abs(rot359 - 359) <= 2 && rot0 === 0, `${rot359}->${rot0}`);
  let seamPass = false; let seamDetail = '';
  try {
    const out = execFileSync('python3', [path.join(ROOT, 'scripts/seam-check.py')], { cwd: ROOT, encoding: 'utf8' });
    seamPass = true; seamDetail = out.trim().split('\n').slice(-1)[0];
  } catch (e) { seamDetail = String(e.stdout || e.message).slice(-200); }
  record('鏡像接續無黑邊、359° 與 0° 相似度 ≥95%（seam-check.py）', seamPass, seamDetail);
  await rotateTo(0);

  // --- PWA / 隱私 / 離線回歸 ---
  const pwa = await evaluate(`Promise.all([
    navigator.serviceWorker && navigator.serviceWorker.ready ? navigator.serviceWorker.ready.then(r => ({ active: Boolean(r.active), scope: r.scope })) : Promise.resolve(null),
    fetch(document.querySelector('link[rel="manifest"]').href).then(r => r.json()).then(j => j.name).catch(() => ''),
  ])`, true);
  record('PWA manifest 與 Service Worker 註冊成功', Boolean(pwa[0]?.active) && /酷酷窩/.test(pwa[1] || ''), JSON.stringify(pwa));
  await evaluate(`window.dispatchEvent(new Event('offline'))`);
  await waitFor(`Boolean(document.querySelector('[data-testid="offline-banner"]'))`, 1500);
  const offBanner = await evaluate(`document.querySelector('[data-testid="offline-banner"]')?.textContent || ''`);
  await evaluate(`window.dispatchEvent(new Event('online'))`);
  await waitFor(`!document.querySelector('[data-testid="offline-banner"]')`, 1500);
  record('離線提示條出現與消失', /離線/.test(offBanner), offBanner.slice(0, 30));
  // 匯出資料（含花圃）不含金鑰
  await clickTestId('capabilities-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="caps-modal"]'))`, 1500);
  await evaluate(`window.__kwExportText=''; const __orig=URL.createObjectURL.bind(URL); URL.createObjectURL=(b)=>{ try{ b.text().then(t=>{window.__kwExportText=t;}); }catch{} return __orig(b); }; true`);
  await clickTestId('export-data-btn');
  await sleep(350);
  const exportText = await evaluate(`window.__kwExportText || ''`);
  record('匯出本機資料含花圃/設定且不含 AI 金鑰', exportText.includes('"profile"') && exportText.includes('"garden"') && !exportText.includes(TEST_KEY), `bytes=${exportText.length}`);
  await clickTestId('caps-back');
  // 刪除全部資料（兩段確認）
  await clickTestId('capabilities-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="caps-modal"]'))`, 1500);
  const keysBefore = await evaluate(`Object.keys(localStorage).filter(k => k.startsWith('kw_')).length`);
  await clickTestId('delete-data-btn');
  await sleep(120);
  const armed = await evaluate(`document.querySelector('[data-testid="delete-data-btn"]')?.textContent || ''`);
  await clickTestId('delete-data-btn');
  await sleep(350);
  const keysAfter = await evaluate(`Object.keys(localStorage).filter(k => k.startsWith('kw_')).length`);
  const resetScene = await evaluate(`({ ai: document.querySelector('[data-testid="stage"]')?.dataset.ai, target: document.querySelector('[data-testid="active-target"]')?.textContent, scene: document.querySelector('[data-testid="scene-world"]')?.dataset.scene })`);
  record('刪除全部資料需兩段確認、清空 kw_* 並重置場景/對話', keysBefore > 0 && /確認/.test(armed) && keysAfter === 0 && resetScene.ai === 'demo' && resetScene.scene === 'living' && resetScene.target === 'sprite', `${keysBefore}->${keysAfter} ${JSON.stringify(resetScene)}`);
  return { prodAfterTask: prodAfterTask.length };
}

/* ================================ 手機測試 ================================ */
async function runMobile() {
  await setViewport(390, 844, true);
  await resetFresh();
  record('手機首次開啟短劇可跳過', await evaluate(`Boolean(document.querySelector('[data-testid="demo-skip"]'))`));
  await skipDemo();
  await sleep(350);
  await screenshot('mobile-390x844.png');
  const ids = ['scene-rail','life-status','task-board','shelf','dock','input','call-sprite-btn','send-btn','mic-btn','character-male','character-female','pet-cat','pet-dog','plant-hotspot'];
  const dom = await evaluate(`(() => {
    const ids = ${JSON.stringify(ids)};
    const rects = {};
    for (const id of ids) { const el = document.querySelector('[data-testid="' + id + '"]'); if (!el) { rects[id] = null; continue; } const r = el.getBoundingClientRect(); rects[id] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) }; }
    const sceneBtns = [...document.querySelectorAll('.scene-btn')].map((b) => { const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; });
    return { w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, rects, sceneBtns, inputs: document.querySelectorAll('input,textarea').length, spriteVis: document.querySelector('[data-testid="sprite"]')?.dataset.visible };
  })()`);
  const domFails = [];
  for (const [id, r] of Object.entries(dom.rects)) {
    if (!r) { domFails.push(`${id} missing`); continue; }
    if (r.x < -1 || r.y < -1 || r.right > dom.w + 1 || r.bottom > dom.h + 1) domFails.push(`${id} out ${JSON.stringify(r)}`);
  }
  if (dom.sw > dom.w + 1) domFails.push(`overflow ${dom.sw}>${dom.w}`);
  for (const need44 of ['scene-rail', 'input']) { const r = dom.rects[need44]; if (r && r.h < 44) domFails.push(`${need44} h=${r.h}`); }
  for (const need44 of ['call-sprite-btn', 'send-btn', 'mic-btn', 'task-board', 'shelf']) { const r = dom.rects[need44]; if (r && (r.h < 44 || r.w < 44)) domFails.push(`${need44} size=${r.w}x${r.h}`); }
  if (dom.sceneBtns.some((b) => b.h < 44)) domFails.push(`sceneBtn h=${dom.sceneBtns.map((b) => b.h)}`);
  record('手機主畫面：唯一輸入框、小精靈隱藏、所有主要元件在視窗內且無溢出', dom.inputs === 1 && dom.spriteVis === 'false' && domFails.length === 0, domFails.join('; '));

  // 手機庭院版面
  await clickTestId('scene-btn-courtyard');
  await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene === 'courtyard'`, 2500);
  await waitFor(`(() => { const img = document.querySelector('.scene-tile img'); return img && img.complete && img.naturalWidth > 0; })()`, 5000);
  await sleep(450);
  await screenshot('stage3-courtyard-mobile.png');
  const cyIds = ['character-male','character-female','pet-cat','pet-dog','garden-plot-0','garden-plot-1','garden-plot-2','pond','pond-throw-btn','pond-feed-btn','pavilion-tea-btn','plant-hotspot'];
  const cy = await evaluate(`(() => {
    const ids = ${JSON.stringify(cyIds)};
    const rects = {};
    for (const id of ids) { const el = document.querySelector('[data-testid="' + id + '"]'); if (!el) { rects[id] = null; continue; } const r = el.getBoundingClientRect(); rects[id] = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) }; }
    return { w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, rects };
  })()`);
  const cyFails = [];
  for (const [id, r] of Object.entries(cy.rects)) {
    if (!r) { cyFails.push(`${id} missing`); continue; }
    if (r.x < -1 || r.y < -1 || r.right > cy.w + 1 || r.bottom > cy.h + 1) cyFails.push(`${id} out ${JSON.stringify(r)}`);
  }
  for (const id of ['pond-throw-btn','pond-feed-btn','pavilion-tea-btn']) { const r = cy.rects[id]; if (r && r.h < 44) cyFails.push(`${id} h=${r.h}`); }
  if (cy.sw > cy.w + 1) cyFails.push(`overflow ${cy.sw}>${cy.w}`);
  record('手機庭院：人物／寵物／花圃／池塘／涼亭全在視窗內、按鈕 ≥44px', cyFails.length === 0, cyFails.join('; '));

  // 手機真實觸控左右滑動（360 旋轉）與拖曳 FPS
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 320, y: 430, id: 1 }] });
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 320 - i * 30, y: 430, id: 1 }] });
    await sleep(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(250);
  const angleAfterSwipe = await evaluate(`Number(document.querySelector('[data-testid="scene-world"]')?.dataset.viewAngle || 0)`);
  record('手機觸控左右滑動可 360° 旋轉場景（角度 >0）', angleAfterSwipe > 5, `angle=${angleAfterSwipe}`);
  await screenshot('mobile-390x844-rotated.png');
  const dragFps = await evaluate(`new Promise((resolve) => {
    const el = document.querySelector('[data-testid="scene-world"]');
    const rect = el.getBoundingClientRect();
    let frames = 0; const start = performance.now();
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, clientX: rect.left + rect.width * 0.7, clientY: rect.top + rect.height * 0.4, button: 0 }));
    function tick(now) {
      frames += 1;
      const t = (now - start) / 1000;
      const x = rect.left + rect.width * 0.7 - (Math.sin(t * 2) * 120);
      el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 9, clientX: x, clientY: rect.top + rect.height * 0.4 }));
      if (now - start >= 1500) {
        el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9, clientX: x, clientY: rect.top + rect.height * 0.4 }));
        resolve(Math.round((frames / ((now - start) / 1000)) * 10) / 10);
      } else requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  })`, true);
  record('手機拖曳旋轉 FPS ≥45', dragFps >= 45, `${dragFps} fps`);

  // 手機呼叫小精靈、聊天、clarify
  await clickTestId('call-sprite-btn');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.visible === 'true' && document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'respond'`, 2000);
  await sleep(450);
  await screenshot('mobile-390x844-call-sprite.png');
  await submitText('你好');
  await waitFor(`(() => { const t = document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''; return t.length > 0 && t !== '我在！想跟我說什麼？'; })()`, 2500);
  const mobileGreeting = await evaluate(`document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''`);
  record('手機呼叫小精靈後用底部輸入框聊天有回應', /嗨|你好|在聽|陪/.test(mobileGreeting), mobileGreeting.slice(0, 26));
  await clickTestId('call-sprite-btn');
  await sleep(250);
  await submitText('幫我');
  await waitFor(`Boolean(document.querySelector('[data-testid="intent-options"]'))`, 2500);
  await sleep(300);
  await screenshot('mobile-390x844-intent.png');
  const intentCardOk = await evaluate(`(() => { const cards = [...document.querySelectorAll('[data-testid="intent-options"] .option-card')]; const rects = cards.map((c) => c.getBoundingClientRect()); return cards.length === 2 && rects.every((r) => r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.height >= 44); })()`);
  record('手機意圖澄清選項卡在視窗內且可按', intentCardOk);
  await clickTestId('intent-chat-btn');
  await sleep(200);

  // 手機人物／寵物互動、卡片無第二輸入框
  await clickTestId('pet-cat');
  await sleep(300);
  const mobilePet = await evaluate(`({ bubble: document.querySelector('[data-testid="pet-bubble-cat"]')?.textContent || '', ev: document.querySelector('[data-testid="stage"]')?.dataset.audioEvent || '', target: document.querySelector('[data-testid="active-target"]')?.textContent || '' })`);
  record('手機點貓也有喵叫聲事件與文字回應', /喵/.test(mobilePet.bubble) && mobilePet.ev === 'meow' && mobilePet.target === 'cat');
  await clickTestId('target-chip-clear');
  await clickTestId('character-male');
  await sleep(450);
  const mobileChar = await evaluate(`(() => { const card = document.querySelector('[data-testid="interaction-card"]'); const btns = card ? [...card.querySelectorAll('button')].map((b) => b.getBoundingClientRect().height) : []; return { state: document.querySelector('[data-testid="character-male"]')?.dataset.state, inputs: card ? card.querySelectorAll('input,textarea').length : -1, minBtn: btns.length ? Math.round(Math.min(...btns)) : 0, bubble: document.querySelector('[data-testid="character-bubble-male"]')?.textContent || '' }; })()`);
  record('手機點人物起身回應，卡片沒有第二個輸入框且按鈕 ≥44px', mobileChar.state === 'responding' && mobileChar.inputs === 0 && mobileChar.bubble.length > 0 && mobileChar.minBtn >= 44, JSON.stringify(mobileChar));
  await sleep(250);
  await screenshot('mobile-390x844-character.png');
  await clickTestId('interaction-close');
  await clickTestId('target-chip-clear');

  // 手機庭院播種與植物卡
  await clickTestId('scene-btn-courtyard');
  await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene === 'courtyard'`, 2500);
  await sleep(350);
  await clickTestId('garden-plot-2');
  await waitFor(`Boolean(document.querySelector('[data-testid="seed-chooser"]'))`, 1500);
  await sleep(350);
  const seedOk = await evaluate(`(() => { const cards = [...document.querySelectorAll('.seed-card')]; const rects = cards.map((c) => c.getBoundingClientRect()); return cards.length === 5 && rects.every((r) => r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && r.height >= 44); })()`);
  record('手機種子選擇卡 5 種種子皆在視窗內且可按', seedOk);
  await clickTestId('seed-rose');
  await waitFor(`Boolean(document.querySelector('[data-testid="plant-card"]'))`, 1500);
  await sleep(400);
  const plantCardOk = await evaluate(`(() => { const el = document.querySelector('[data-testid="plant-card"] .plant-panel'); if (!el) return false; const r = el.getBoundingClientRect(); return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && /玫瑰/.test(el.textContent || ''); })()`);
  record('手機植物生長卡在視窗內且顯示種類／階段', plantCardOk);
  await screenshot('mobile-390x844-plant-card.png');
  await clickTestId('plant-card-close');
  return { dragFps };
}

/* ================================ 小精靈 ambient ================================ */
async function runAmbient() {
  await setViewport(1440, 900, false);
  await navigateTo(`${BASE}?ambient=2&clock=14&spriteHide=600`);
  await clickTestId('scene-btn-living');
  await sleep(300);
  const hiddenAtStart = (await evaluate(`document.querySelector('[data-testid="sprite"]')?.dataset.visible`)) === 'false';
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.ambient === 'true'`, 3800, 60);
  const amb = await evaluate(`(() => { const el = document.querySelector('[data-testid="sprite"]'); const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), cx: Math.round(r.left + r.width / 2), w: r.width, vh: innerHeight, vw: innerWidth, vis: el.dataset.visible, bubble: document.querySelector('[data-testid="sprite-bubble"]')?.textContent || '' }; })()`);
  await screenshot('desktop-ambient.png');
  await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.ambient === 'false' && document.querySelector('[data-testid="sprite"]')?.dataset.visible === 'false'`, 4000, 80);
  record('小精靈閒置時偶爾短暫飛過（?ambient=2 實測），不擋中央、結束立刻隱藏', hiddenAtStart && amb.top < Math.round(amb.vh * 0.42) && /偷偷|peek|看看/i.test(amb.bubble), JSON.stringify({ top: amb.top, vh: amb.vh, bubble: amb.bubble.slice(0, 20) }));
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
        if (!/favicon/i.test(text) && !/^Failed to load resource/.test(text)) consoleErrors.push(text);
      }
    });
    cdp.on('Runtime.exceptionThrown', (p) => consoleErrors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'exception'));
    cdp.on('Log.entryAdded', (p) => {
      if (p.entry?.level === 'error' && !/favicon/i.test(p.entry.text || '')) {
        if (String(p.entry.url || '').startsWith('https://openrouter.ai/')) return;
        if (/^Failed to load resource/.test(p.entry.text || '')) return;
        consoleErrors.push(p.entry.text || 'log error');
      }
    });
    cdp.on('Network.requestWillBeSent', (p) => networkUrls.add(p.request.url));
    cdp.on('Network.responseReceived', (p) => {
      if (p.response.status >= 400 && !p.response.url.startsWith('https://openrouter.ai/')) httpErrors.push(`${p.response.status} ${p.response.url}`);
    });
    cdp.on('Fetch.requestPaused', async (p) => {
      const req = p.request;
      try {
        if (req.method === 'OPTIONS') {
          await cdp.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 204, responseHeaders: CORS_HEADERS, body: '' });
          return;
        }
        openrouterRequests.push({ url: req.url, method: req.method, headers: req.headers || {}, body: req.postData || '' });
        let resp = { code: 200, body: {} };
        if (openrouterHandler) {
          try { resp = await openrouterHandler(req); } catch { resp = { code: 500, body: {} }; }
        }
        const bodyB64 = Buffer.from(JSON.stringify(resp.body)).toString('base64');
        await cdp.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: resp.code, responseHeaders: CORS_HEADERS, body: bodyB64 });
      } catch { /* ignored */ }
    });

    const desktop = await runDesktop();
    const mobile = await runMobile();
    await runAmbient();

    const external = [...networkUrls].filter((u) => {
      try { const url = new URL(u); return url.protocol.startsWith('http') && url.host !== EXPECT_HOST && url.host !== 'openrouter.ai'; } catch { return false; }
    });
    record('無第三方網路請求（僅允許主動連結的 OpenRouter，無 CDN／追蹤）', external.length === 0, external.slice(0, 5).join(', '));
    record('Console 無致命錯誤', consoleErrors.length === 0 && httpErrors.length === 0, [...consoleErrors.slice(0, 2), ...httpErrors].join(' | '));

    const summary = {
      time: new Date().toISOString(), base: BASE, desktop, mobile,
      results, consoleErrors, httpErrors, externalRequests: external,
      pass: results.every((r) => r.ok) && consoleErrors.length === 0 && httpErrors.length === 0,
    };
    writeFileSync(path.join(evidenceDir, 'flow-test.json'), JSON.stringify(summary, null, 2));
    const lines = ['=== 酷酷窩第三階段 e2e 實跑結果 ===', `時間：${summary.time}`, `網址：${BASE}`];
    for (const r of results) lines.push(`[${r.ok ? 'PASS' : 'FAIL'}] ${r.name}${r.detail ? ' — ' + r.detail : ''}`);
    lines.push(`\nconsoleErrors: ${consoleErrors.length}`, `httpErrors: ${httpErrors.length}`, `externalRequests: ${external.length}`, `\nOVERALL: ${summary.pass ? 'PASS' : 'FAIL'}`);
    writeFileSync(path.join(evidenceDir, 'flow-test.txt'), lines.join('\n') + '\n');
    console.log(`\nOVERALL: ${summary.pass ? 'PASS' : 'FAIL'} (${results.filter((r) => r.ok).length}/${results.length})`);
    process.exitCode = summary.pass ? 0 : 1;
  } finally {
    try { ws.close(); } catch { /* ignore */ }
    child.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('E2E 執行失敗：', err);
  writeFileSync(path.join(evidenceDir, 'flow-test.txt'), `E2E 執行失敗：${err.stack || err}\n` + results.map((r) => `[${r.ok ? 'PASS' : 'FAIL'}] ${r.name} — ${r.detail}`).join('\n'));
  process.exit(1);
});
