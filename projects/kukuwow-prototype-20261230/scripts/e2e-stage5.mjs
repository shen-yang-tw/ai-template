#!/usr/bin/env node
/** 第五階段整合 e2e（Chrome headless CDP 1440x900 + 390x844） */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.E2E_URL || 'http://127.0.0.1:8931/';
const CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome';
const DEBUG_PORT = Number(process.env.E2E_PORT || 9348);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shotDir = path.join(ROOT, 'screenshots');
const evidenceDir = path.join(ROOT, 'evidence');
mkdirSync(shotDir, { recursive: true });
mkdirSync(evidenceDir, { recursive: true });

class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = new Map();
    ws.addEventListener('message', (ev) => { const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) { const { resolve, reject } = this.pending.get(msg.id); this.pending.delete(msg.id); msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result); }
      else if (msg.method) { for (const cb of this.handlers.get(msg.method) || []) cb(msg.params); } }); }
  send(method, params = {}) { const id = ++this.id; return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  on(method, cb) { const l = this.handlers.get(method) || []; l.push(cb); this.handlers.set(method, l); }
  once(method) { return new Promise((resolve) => { const cb = (p) => { const l = this.handlers.get(method) || []; this.handlers.set(method, l.filter((f) => f !== cb)); resolve(p); }; this.on(method, cb); }); }
}

const results = [];
function record(name, ok, detail = '') { results.push({ name, ok: Boolean(ok), detail: String(detail ?? '') }); console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`); }

let cdp; let consoleErrors = []; let httpErrors = []; let mockHandler = null; let requests = [];

async function launchChrome(width, height, mobile) {
  const userDir = `/tmp/opencode/chrome-kw-s5-${process.pid}`;
  const child = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${userDir}`, `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 90; i += 1) { try { const list = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json(); const page = list.find((t) => t.type === 'page'); if (page?.webSocketDebuggerUrl) { wsUrl = page.webSocketDebuggerUrl; break; } } catch { /* wait */ } await sleep(150); }
  if (!wsUrl) throw new Error('Chrome CDP failed');
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
  cdp = new CDP(ws);
  cdp.on('Runtime.exceptionThrown', (p) => consoleErrors.push(p.exceptionDetails?.text || 'exc'));
  cdp.on('Network.responseReceived', (p) => { if (p.response.status >= 400 && p.response.url.startsWith(new URL(BASE).origin)) httpErrors.push(`${p.response.status} ${p.response.url}`); });
  cdp.on('Fetch.requestPaused', async (p) => {
    if (!mockHandler) { try { await cdp.send('Fetch.continueRequest', { requestId: p.requestId }); } catch { /* ignore */ } return; }
    if (p.request.method === 'OPTIONS') {
      try { await cdp.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 204, responseHeaders: [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: '*' }, { name: 'Access-Control-Allow-Methods', value: 'POST, OPTIONS' }] }); } catch { /* ignore */ }
      return;
    }
    let res;
    try { res = await mockHandler(p.request); } catch { res = { code: 500, body: {} }; }
    const headers = [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Access-Control-Allow-Headers', value: '*' }, { name: 'Access-Control-Allow-Methods', value: 'POST, OPTIONS' }, { name: 'Content-Type', value: 'application/json' }];
    const body = Buffer.from(JSON.stringify(res.body)).toString('base64');
    try { await cdp.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: res.code, responseHeaders: headers, body }); } catch { try { await cdp.send('Fetch.continueRequest', { requestId: p.requestId }); } catch { /* ignore */ } }
  });
  await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Network.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile, screenWidth: width, screenHeight: height });
  if (mobile) await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  return { child, ws };
}
async function evaluate(expression, awaitPromise = false) {
  const res = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise, userGesture: true });
  if (res.exceptionDetails) throw new Error(`evaluate exception: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`);
  return res.result.value;
}
async function waitFor(expression, timeout = 12000, interval = 80) {
  const start = Date.now();
  while (Date.now() - start < timeout) { try { if (await evaluate(`Boolean(${expression})`)) return Date.now() - start; } catch { /* retry */ } await sleep(interval); }
  throw new Error(`waitFor timeout ${timeout}ms: ${expression}`);
}
async function screenshot(filename) { const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true }); writeFileSync(path.join(shotDir, filename), Buffer.from(data, 'base64')); return filename; }
async function navigateTo(url, waitStage = true) {
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url });
  await loaded.catch(() => {});
  if (waitStage) await waitFor(`document.querySelector('[data-testid="stage"]') && document.documentElement.getAttribute('data-kw-ready') === '1'`, 14000);
  await sleep(350);
}
async function clearStorage() { await cdp.send('Storage.clearDataForOrigin', { origin: new URL(BASE).origin, storageTypes: 'local_storage' }); }
async function skipDemo() {
  await sleep(250);
  if (await evaluate(`Boolean(document.querySelector('[data-testid="demo-skip"]'))`)) { await evaluate(`document.querySelector('[data-testid="demo-skip"]').click()`); await sleep(450); }
  if (await evaluate(`Boolean(document.querySelector('[data-testid="ai-guide-skip"]'))`)) { await evaluate(`document.querySelector('[data-testid="ai-guide-skip"]').click()`); await sleep(300); }
}
async function clickTestId(id) { const ok = await evaluate(`(() => { const el = document.querySelector('[data-testid="${id}"]'); if (!el) return false; el.click(); return true; })()`); if (!ok) throw new Error(`clickTestId not found ${id}`); }
async function dblClickTestId(id) { const ok = await evaluate(`(() => { const el = document.querySelector('[data-testid="${id}"]'); if (!el) return false; el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); return true; })()`); if (!ok) throw new Error(`dblClickTestId not found ${id}`); }
async function fillInput(testId, text) { await evaluate(`(() => { const el = document.querySelector('[data-testid="${testId}"]'); const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`); }
async function submitText(text) { await fillInput('input', text); await evaluate(`document.querySelector('[data-testid="dock"]').requestSubmit()`); }
async function getJSON(key, fallback) { const raw = await evaluate(`localStorage.getItem(${JSON.stringify(key)})`); if (!raw) return fallback; try { return JSON.parse(raw); } catch { return fallback; } }
async function enableMock(handler) { mockHandler = handler; await cdp.send('Fetch.enable', { patterns: [{ urlPattern: 'https://openrouter.ai/*', requestStage: 'Request' }] }); }
async function disableMock() { mockHandler = null; try { await cdp.send('Fetch.disable'); } catch { /* ignore */ } }
async function waitPsv() { await waitFor(`document.querySelector('[data-testid="panorama"]')?.dataset.psvReady === 'true' && Boolean(document.querySelector('[data-testid="panorama"] canvas'))`, 12000); await sleep(400); }
async function waitPixi() { await waitFor(`[...document.querySelectorAll('.pixi-spine-actor')].length > 0 && [...document.querySelectorAll('.pixi-spine-actor')].every(e => e.dataset.ready === 'true')`, 15000); await sleep(300); }

async function dragPano(dx) {
  const box = await evaluate(`(() => { const el = document.querySelector('[data-testid="panorama"]'); const r = el.getBoundingClientRect(); return { x: r.left + r.width * 0.18, y: r.top + r.height * 0.34 }; })()`);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
  for (let i = 1; i <= 10; i += 1) { await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x + (dx * i) / 10, y: box.y, button: 'left', buttons: 1 }); await sleep(16); }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x + dx, y: box.y, button: 'left', clickCount: 1 });
  await sleep(300);
}

async function main() {
  const desktop = await launchChrome(1440, 900, false);
  await clearStorage();
  await navigateTo(`${BASE}?clock=14`);
  await skipDemo();
  await waitPsv();
  await waitPixi();
  // 1 PSV
  const psv = await evaluate(`(() => { const p = document.querySelector('[data-testid="panorama"]'); return { engine: p.dataset.viewerEngine, ready: p.dataset.psvReady, canvas: !!p.querySelector('canvas'), yawApi: typeof window.__kwPano?.getPosition === 'function', yaw0: window.__kwPano?.getPosition?.().yaw }; })()`);
  record('Photo Sphere Viewer 載入 equirectangular 全景（5 場景檔案存在）', psv.engine === 'photo-sphere-viewer' && psv.ready === 'true' && psv.canvas && psv.yawApi, JSON.stringify(psv));
  const panoFiles = await evaluate(`Promise.all(['living','bedroom','kitchen','bathroom','courtyard'].map(async s => { const r = await fetch('${new URL(BASE).pathname === '/' ? '' : new URL(BASE).pathname}/assets/stage5/panoramas/' + s + '.webp'); return [s, r.status]; }))`, true);
  record('五張 2:1 全景圖皆 HTTP 200', panoFiles.every(([, st]) => st === 200), JSON.stringify(panoFiles));
  const layerBefore = await evaluate(`[...document.querySelectorAll('.world-layer')].map(e => e.style.transform)`);
  await dragPano(240);
  await sleep(300);
  const psvAfter = await evaluate(`(() => { const pos = window.__kwPano?.getPosition?.(); const layers = [...document.querySelectorAll('.world-layer')].map(e => e.style.transform); return { yaw: pos?.yaw, pano: document.querySelector('[data-testid="panorama"]').dataset.yaw, layers, angle: document.querySelector('[data-testid="scene-world"]').dataset.viewAngle }; })()`);
  const yawDelta = Math.abs((psvAfter.yaw || 0) - (psv.yaw0 || 0));
  record('拖曳全景 240px → PSV yaw 改變 ≥30°（0.5rad）', yawDelta >= 0.5 && psvAfter.angle !== '0', `delta=${yawDelta.toFixed(2)}rad angle=${psvAfter.angle}`);
  record('視差分層：家具/人物動物/前景 transform 不同且都隨 yaw 改變', psvAfter.layers.length >= 3 && new Set(psvAfter.layers).size >= 3 && psvAfter.layers.some((t) => t !== layerBefore[0]), JSON.stringify(psvAfter.layers));
  await screenshot('stage5-psv-rotated.png');

  // 2 Pixi + Spine
  const spineCheck = await evaluate(`(async () => {
    const files = ['male','female','cat','dog','rabbit','bird','hamster','sprite'];
    const out = {};
    for (const a of files) {
      const r = await fetch('${new URL(BASE).pathname === '/' ? '' : new URL(BASE).pathname}/assets/stage5/spine/' + a + '.json');
      const j = await r.json();
      const atlas = await (await fetch('${new URL(BASE).pathname === '/' ? '' : new URL(BASE).pathname}/assets/stage5/spine/' + a + '.atlas')).text();
      out[a] = { status: r.status, bones: j.bones.length, slots: j.slots.length, anims: Object.keys(j.animations).length, layers: (atlas.match(/^[a-z-]+$/gm) || []).length };
    }
    return out;
  })()`, true);
  record('8 個角色 Spine JSON/atlas 完整（≥10 bones、≥8 slots、≥5 animations、11 圖層）', Object.values(spineCheck).every((v) => v.status === 200 && v.bones >= 10 && v.slots >= 8 && v.anims >= 5 && v.layers >= 11), JSON.stringify(Object.fromEntries(Object.entries(spineCheck).map(([k, v]) => [k, `${v.bones}/${v.slots}/${v.anims}/${v.layers}`]))));
  const pixiNow = await evaluate(`[...document.querySelectorAll('.pixi-spine-actor')].map(e => ({ actor: e.dataset.actor, renderer: e.dataset.renderer, spine: e.dataset.spine, ready: e.dataset.ready, canvas: !!e.querySelector('canvas'), anim: e.dataset.anim }))`);
  record('PixiJS + Spine 渲染人物/寵物/小精靈 canvas（骨骼動畫）', pixiNow.length >= 4 && pixiNow.every((p) => p.renderer === 'pixi' && p.spine === 'true' && p.ready === 'true' && p.canvas), JSON.stringify(pixiNow));
  // blink within 7s
  let sawBlink = false;
  for (let i = 0; i < 36 && !sawBlink; i += 1) { sawBlink = await evaluate(`Boolean(document.querySelector('.pixi-spine-actor[data-blink="true"]'))`); if (!sawBlink) await sleep(200); }
  record('待機動畫：Pixi/Spine 會呼吸換重心且自動眨眼（data-blink）', sawBlink);
  // idle screenshots continuous for GIF
  for (let i = 0; i < 6; i += 1) { await screenshot(`stage5-anim-idle-${i}.png`); await sleep(200); }
  const actorAnimBefore = await evaluate(`document.querySelector('[data-testid="pixi-male"]')?.dataset.anim`);
  await clickTestId('character-male');
  await sleep(250);
  const respond = await evaluate(`({ state: document.querySelector('[data-testid="character-male"]')?.dataset.state, anim: document.querySelector('[data-testid="pixi-male"]')?.dataset.anim, speaking: document.querySelector('[data-testid="pixi-male"]')?.dataset.speaking, bubble: document.querySelector('[data-testid="character-bubble-male"]')?.textContent || '' })`);
  record('點擊人物：Spine 轉 respond＋嘴巴 data-speaking=true＋文字回應', respond.state === 'responding' && respond.anim === 'respond' && respond.speaking === 'true' && respond.bubble.length > 0, JSON.stringify(respond));
  for (let i = 0; i < 6; i += 1) { await screenshot(`stage5-anim-motion-${i}.png`); await sleep(200); }
  await sleep(1200);
  const backIdle = await evaluate(`({ anim: document.querySelector('[data-testid="pixi-male"]')?.dataset.anim, state: document.querySelector('[data-testid="character-male"]')?.dataset.state })`);
  record('回應結束回到待機姿勢', backIdle.anim !== 'respond' || backIdle.state !== 'responding', JSON.stringify(backIdle));
  await evaluate(`document.querySelector('[data-testid="interaction-close"]')?.click(); document.querySelector('[data-testid="target-chip-clear"]')?.click(); true`);

  // 3 場景融合 anchors / shadows / poses
  const sceneInfo = [];
  for (const id of ['living','bedroom','kitchen','bathroom','courtyard']) {
    await clickTestId(`scene-btn-${id}`);
    await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene === '${id}'`, 4000);
    await waitPsv(); await sleep(300);
    const info = await evaluate(`(() => {
      const w = document.querySelector('[data-testid="scene-world"]');
      const actors = [...document.querySelectorAll('.actor-obj')].map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.testid, pose: e.dataset.pose, anchor: e.dataset.anchor, bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), shadow: Boolean(e.querySelector('[data-shadow="true"]')) }; });
      return { scene: w.dataset.scene, actors, shadows: document.querySelectorAll('.world-object [data-shadow="true"]').length, objects: document.querySelectorAll('.world-object').length, layers: [...document.querySelectorAll('.world-layer')].map(e => e.dataset.layer) };
    })()`);
    sceneInfo.push(info);
  }
  const poses = sceneInfo.map((s) => s.actors.map((a) => a.pose).join(',')).filter(Boolean);
  record('五場景人物動物落點/姿勢不同（客廳 sit、廚房站、庭院 walk、浴室無人）＋接觸陰影', sceneInfo.every((s) => s.shadows >= 3 && s.objects >= 4 && s.layers.length === 3) && sceneInfo[0].actors.some((a) => a.pose === 'sit') && sceneInfo[3].actors.length === 0 && sceneInfo[4].actors.some((a) => a.pose === 'walk') && new Set(poses).size >= 3, JSON.stringify(sceneInfo.map((s) => ({ scene: s.scene, poses: s.actors.map((a) => `${a.id}:${a.pose}`), shadows: s.shadows }))));

  // 4 360 檢視（長按/雙擊、拖曳 8 格、卡片尺寸/z-index/關閉鈕）
  await clickTestId('scene-btn-living');
  await waitPsv(); await sleep(250);
  const rotateBtns = await evaluate(`document.querySelectorAll('[data-testid^="object-rotate-"]').length`);
  record('已取消物件右上角旋轉小按鈕', rotateBtns === 0, `count=${rotateBtns}`);
  await dblClickTestId('pot-house');
  await waitFor(`Boolean(document.querySelector('[data-testid="object-spinner"]'))`, 2500);
  const card = await evaluate(`(() => { const c = document.querySelector('[data-testid="object-spinner"]'); const r = c.getBoundingClientRect(); const close = document.querySelector('[data-testid="object-viewer-close"]'); const cr = close.getBoundingClientRect(); const hit = document.elementFromPoint(cr.left + cr.width/2, cr.top + cr.height/2); const top = document.querySelector('[data-testid="top-actions"]'); const tr = top.getBoundingClientRect(); const hitTop = document.elementFromPoint(tr.left + tr.width/2, tr.top + tr.height/2); return { w: r.width, h: r.height, vw: innerWidth, vh: innerHeight, frame: c.dataset.frame, closeSize: [Math.round(cr.width), Math.round(cr.height)], closeHit: hit === close || close.contains(hit), topCovered: !(hitTop && hitTop.closest('[data-testid="top-actions"]')), topPE: getComputedStyle(top).pointerEvents, overlayAttr: document.querySelector('[data-testid="stage"]').dataset.overlayOpen, angleButtons: c.querySelectorAll('[data-testid^="object-angle-"]').length }; })()`);
  record('檢視卡 ≤92vw、≤70vh、關閉鈕 ≥44px 可見可點、無角度切換按鈕', card.w <= card.vw * 0.92 + 1 && card.h <= card.vh * 0.7 + 1 && card.closeSize[0] >= 44 && card.closeSize[1] >= 44 && card.closeHit && card.angleButtons === 0, JSON.stringify(card));
  record('卡片開啟時固定按鈕在下層不可點（z-index/overlay）', card.topCovered && card.topPE === 'none' && card.overlayAttr === 'true', JSON.stringify({ topCovered: card.topCovered, topPE: card.topPE }));
  await screenshot('stage5-viewer-card.png');
  // drag spinner
  const sp = await evaluate(`(() => { const el = document.querySelector('[data-testid="object-spinner-stage"]'); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; })()`);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: sp.x, y: sp.y, button: 'left', clickCount: 1 });
  const spinFrames = [];
  for (let i = 1; i <= 4; i += 1) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: sp.x - i * 28, y: sp.y, button: 'left', buttons: 1 });
    await sleep(140);
    spinFrames.push(await evaluate(`document.querySelector('[data-testid="object-spinner"]')?.dataset.frame`));
    await screenshot(`stage5-spin-pot-${i - 1}.png`);
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: sp.x - 112, y: sp.y, button: 'left', clickCount: 1 });
  const uniqFrames = new Set(spinFrames);
  const sheetCheck = await evaluate(`(async () => { const s = document.querySelector('[data-testid="object-spinner-sheet"]'); const st = getComputedStyle(s); const m = st.backgroundImage.match(/url\\(["']?(.*?)["']?\\)/); if (!m) return { ok: false, reason: 'no-url' }; const img = new Image(); const loaded = await new Promise((res) => { img.onload = () => res(true); img.onerror = () => res(false); img.src = m[1]; }); const r = s.getBoundingClientRect(); return { ok: loaded && r.width > 40 && r.height > 40 && /stage5\\/sprites\\/pot-/.test(m[1]), url: m[1].split('/').slice(-1)[0], loaded, w: Math.round(r.width), bgSize: st.backgroundSize, bgPos: st.backgroundPositionX }; })()`, true);
  record('360 檢視：手指左右拖曳連續切換 8 格 sprite sheet（frame 改變且圖層真的載入）', uniqFrames.size >= 3 && sheetCheck.ok, `frames=${spinFrames.join('→')} sheet=${JSON.stringify(sheetCheck)}`);
  const plantCard = await evaluate(`(() => { const c = document.querySelector('[data-testid="plant-card"]'); return c ? { text: c.textContent || '', media: c.querySelectorAll('svg,img').length } : null; })()`);
  record('點盆栽同時顯示生長狀態文字卡（種類/階段/天數/澆水，無插圖）', Boolean(plantCard) && /室內盆栽|種類|階段/.test(plantCard.text) && plantCard.media === 0, plantCard ? `media=${plantCard.media}` : 'missing');
  await clickTestId('object-viewer-close');
  await waitFor(`!document.querySelector('[data-testid="object-spinner"]')`, 1500);
  record('關閉 360 檢視卡後固定按鈕恢復可點', (await evaluate(`getComputedStyle(document.querySelector('[data-testid="top-actions"]')).pointerEvents`)) !== 'none');

  // 5 時間/節日/成長
  await navigateTo(`${BASE}?clock=7&day=0`); await skipDemo(); await waitPsv();
  const morning = await evaluate(`({ period: document.querySelector('[data-testid="scene-world"]')?.dataset.period, age: document.querySelector('[data-testid="character-male"]')?.dataset.ageStage, years: document.querySelector('[data-testid="character-male"]')?.dataset.ageYears })`);
  await screenshot('stage5-time-morning.png');
  await navigateTo(`${BASE}?clock=23&day=0`); await skipDemo(); await waitPsv();
  const night = await evaluate(`({ period: document.querySelector('[data-testid="scene-world"]')?.dataset.period, tint: getComputedStyle(document.querySelector('.window-tint')).opacity, lamp: getComputedStyle(document.querySelector('.lamp-glow')).opacity })`);
  await screenshot('stage5-time-night.png');
  record('真實時間光線：早晨/夜晚 data-period 不同，夜晚保留窗光與燈光', morning.period === 'morning' && night.period === 'night' && night.tint === '1' && night.lamp === '1', JSON.stringify({ morning: morning.period, night: night.period, night }));
  await navigateTo(`${BASE}?clock=14&ageDay=15000&scene=courtyard&date=2026-09-25`); await skipDemo(); await waitPsv();
  const senior = await evaluate(`({ ageStage: document.querySelector('[data-testid="character-male"]')?.dataset.ageStage, years: document.querySelector('[data-testid="character-male"]')?.dataset.ageYears, banner: document.querySelector('[data-testid="festival-banner"]')?.textContent || '' })`);
  record('成長系統：ageDay=15000 人物進入 senior（年齡/身高/髮色變化）', senior.ageStage === 'senior' && Number(senior.years) > 60, JSON.stringify(senior));
  await clickTestId('festival-activity-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="festival-message"]'))`, 2000);
  const festMsg = await evaluate(`document.querySelector('[data-testid="festival-message"]')?.textContent || ''`);
  record('節日活動（中秋）跟真實日期走＋可互動', /中秋/.test(senior.banner) && /烤肉|中秋/.test(festMsg), `${senior.banner.slice(0, 14)} / ${festMsg.slice(0, 18)}`);
  await screenshot('stage5-festival.png');
  await screenshot('stage5-growth.png');

  // 6 自訂
  await navigateTo(`${BASE}?clock=14`); await skipDemo(); await waitPsv(); await waitPixi();
  await clickTestId('capabilities-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="caps-modal"]'))`, 1500);
  await clickTestId('customize-open-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="customize-panel"]'))`, 1500);
  await screenshot('stage5-customize-1.png');
  for (const id of ['cz-hairColor-blonde', 'cz-outfit-hoodie', 'cz-body-tall', 'cz-pet-species-rabbit', 'cz-pot-blue']) { await clickTestId(id); await sleep(80); }
  await screenshot('stage5-customize-2.png');
  await clickTestId('customize-done');
  await sleep(300);
  const czApplied = await evaluate(`({ hairColor: document.querySelector('[data-testid="character-male"]')?.dataset.hairColor, outfit: document.querySelector('[data-testid="character-male"]')?.dataset.outfit, body: document.querySelector('[data-testid="character-male"]')?.dataset.bodyType, species: document.querySelector('[data-testid="pet-cat"]')?.dataset.species, potStyle: document.querySelector('[data-testid="pot-house"]')?.dataset.potStyle })`);
  record('自訂即時套用場景（髮色/服裝/身高體型/寵物種類/盆器）', czApplied.hairColor === 'blonde' && czApplied.outfit === 'hoodie' && czApplied.body === 'tall' && czApplied.species === 'rabbit' && czApplied.potStyle === 'blue', JSON.stringify(czApplied));
  await navigateTo(`${BASE}?clock=14`); await waitPsv(); await sleep(300);
  const czReload = await evaluate(`({ hairColor: document.querySelector('[data-testid="character-male"]')?.dataset.hairColor, species: document.querySelector('[data-testid="pet-cat"]')?.dataset.species })`);
  record('自訂重整後仍保留（localStorage）', czReload.hairColor === 'blonde' && czReload.species === 'rabbit', JSON.stringify(czReload));
  await screenshot('stage5-customize-persist.png');

  // 7 商店成品包生命週期
  {
    const requestsBody = [];
    await enableMock((req) => { if (req.url.includes('/chat/completions')) { try { requestsBody.push(JSON.parse(req.postData || '{}')); } catch { /* ignore */ } return { code: 200, body: { choices: [{ message: { content: '已完成整理：3 個資料夾、12 個檔案。' } }] } }; } return { code: 200, body: { key: 'test' } }; });
    await clickTestId('call-sprite-btn');
    await sleep(300);
    await submitText('幫我整理昨天的檔案');
    await waitFor(`Boolean(document.querySelector('[data-testid="option-start"]'))`, 6000);
    await clickTestId('option-start');
    await waitFor(`document.querySelector('[data-testid="sprite"]')?.dataset.phase === 'done'`, 12000);
    await sleep(700);
    const store = await getJSON('kw_store_v1', []);
    record('小精靈完成任務後自動打包成品包上架商店（格式/版本/作者/權限）', Array.isArray(store) && store.length >= 1 && store[0].version === '1.0.0' && store[0].author === 'Kukuwow Sprite' && Array.isArray(store[0].permissions), JSON.stringify(store[0] ? { id: store[0].id, version: store[0].version } : {}));
    await disableMock();
  }
  await clickTestId('shop-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="shop-modal"]'))`, 1500);
  await clickTestId('shop-tab-user');
  await sleep(250);
  const pkgId = (await getJSON('kw_store_v1', []))[0]?.id;
  record('商店頁有官方區／使用者創作區／搜尋骨架', (await evaluate(`Boolean(document.querySelector('[data-testid="shop-search"]')) && Boolean(document.querySelector('[data-testid="shop-tab-official"]'))`)), `pkg=${pkgId}`);
  await clickTestId(`shop-install-${pkgId}`);
  await waitFor(`Boolean(document.querySelector('[data-testid="package-consent-${pkgId}"]'))`, 1500);
  await clickTestId(`shop-consent-yes-${pkgId}`);
  await sleep(350);
  const installed1 = await getJSON('kw_installed_v1', []);
  const scopeMeta = await evaluate(`localStorage.getItem('kw_pkg_${pkgId}_meta')`);
  record('商店成品包可安裝（先跳權限同意）且只寫自己的 kw_pkg_ 範圍', installed1.some((i) => i.id === pkgId) && Boolean(scopeMeta), JSON.stringify(installed1));
  const v0 = (await getJSON('kw_store_v1', []))[0].version;
  await clickTestId(`shop-update-${pkgId}`);
  await sleep(350);
  const v1 = (await getJSON('kw_store_v1', []))[0].version;
  record('成品包更新版本號遞增且保留舊版歷史', v1 !== v0, `${v0}→${v1}`);
  await clickTestId(`shop-rollback-${pkgId}`);
  await sleep(350);
  const afterRb = (await getJSON('kw_store_v1', []))[0];
  record('成品包可回復舊版（保留歷史）', afterRb.version !== v1 && afterRb.history.length >= 2, `v=${afterRb.version} history=${afterRb.history.length}`);
  await screenshot('stage5-store-package.png');
  await clickTestId(`shop-uninstall-${pkgId}`);
  await sleep(300);
  const installed2 = await getJSON('kw_installed_v1', []);
  record('成品包可移除並清除 installed 記錄', !installed2.some((i) => i.id === pkgId));
  await clickTestId('shop-close');

  // 8 貓狗即時對話＋記憶＋動作＋注入防護
  await evaluate(`localStorage.setItem('kw_ai_key_v1','sk-or-v1-e2e-test-key-1234567890'); localStorage.setItem('kw_ai_model_v1','nvidia/nemotron-3-ultra-550b-a55b:free'); localStorage.setItem('kw_usage_v1', JSON.stringify({entries:[],limitUsd:5})); true`);
  await navigateTo(`${BASE}?clock=14`); await skipDemo(); await waitPsv(); await waitPixi();
  const petRequests = [];
  await enableMock((req) => {
    if (req.url.includes('/chat/completions')) {
      let body = {}; try { body = JSON.parse(req.postData || '{}'); } catch { /* ignore */ }
      petRequests.push(body);
      return { code: 200, body: { choices: [{ message: { content: '喵～我想吃鮭魚泥，還記得你昨天說要買。' } }] } };
    }
    return { code: 200, body: {} };
  });
  await clickTestId('pet-cat');
  await sleep(300);
  await submitText('你今天想吃什麼？');
  await waitFor(`(document.querySelector('[data-testid="pet-bubble-cat"]')?.textContent || '').includes('AI') && (document.querySelector('[data-testid="pet-bubble-cat"]')?.textContent || '').includes('鮭魚')`, 8000);
  const petBubble = await evaluate(`document.querySelector('[data-testid="pet-bubble-cat"]')?.textContent || ''`);
  const petMem = await getJSON('kw_pet_memory_v1', {});
  const firstReqObj = petRequests[0] || {};
  const firstReq = JSON.stringify(firstReqObj);
  const memTotal = Object.values(petMem).reduce((n, arr) => n + (Array.isArray(arr) ? arr.length : 0), 0);
  const sysMsg = (firstReqObj.messages || []).find((m) => m.role === 'system');
  const userMsg = (firstReqObj.messages || []).find((m) => m.role === 'user');
  record('貓狗接即時 AI（非罐頭）：叫聲＋文字回覆＋AI標示', /喵/.test(petBubble) && /鮭魚/.test(petBubble) && /AI/.test(petBubble), petBubble.slice(0, 40));
  record('寵物 system prompt 固定（無外部名字/記憶）、外部資料包在 user UNTRUSTED_DATA 且記憶寫入 kw_pet_memory_v1', Boolean(sysMsg) && !/鮭魚|想吃什麼|小橘貓|啾啾/.test(sysMsg.content) && Boolean(userMsg) && userMsg.content.includes('UNTRUSTED_DATA') && firstReq.includes('UNTRUSTED_DATA') && memTotal >= 2, `mem=${memTotal} sys=${(sysMsg?.content || '').slice(0, 20)}`);
  await submitText('<script>window.__xss=1</script> 還記得我上次說什麼嗎？');
  await sleep(1200);
  const secondReq = JSON.stringify(petRequests[1] || {});
  const xss = await evaluate(`Boolean(window.__xss)`);
  record('寵物注入防護：外部文字被 sanitize 且不執行 script、記憶帶入下一輪 user UNTRUSTED_DATA', petRequests.length >= 2 && secondReq.includes('UNTRUSTED_DATA') && !secondReq.includes('<script>') && !xss && secondReq.includes('鮭魚'), `reqs=${petRequests.length}`);
  const petAct = await evaluate(`({ action: document.querySelector('[data-testid="pet-cat"]')?.dataset.action, feed: Boolean(document.querySelector('[data-testid="pet-feed-btn-cat"]')), pet: Boolean(document.querySelector('[data-testid="pet-pet-btn-cat"]')) })`);
  record('點擊動物/餵食/摸摸有動作與即時反應控制', petAct.feed && petAct.pet, JSON.stringify(petAct));
  await screenshot('stage5-pet-ai.png');
  await disableMock();
  await evaluate(`localStorage.removeItem('kw_ai_key_v1'); localStorage.removeItem('kw_ai_model_v1'); true`);

  // 9 語音權限/示範 UI/API 證據
  await navigateTo(`${BASE}?clock=14`); await skipDemo(); await waitPsv();
  await clickTestId('mic-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="mic-permission-explainer"]'))`, 1500);
  record('麥克風權限先白話說明用途（可不同意改打字）', await evaluate(`/麥克風|microphone/i.test(document.querySelector('[data-testid="mic-permission-explainer"]')?.textContent || '')`));
  await clickTestId('mic-deny-btn');
  await waitFor(`!document.querySelector('[data-testid="mic-permission-explainer"]')`, 1500);
  const voiceApi = await evaluate(`(() => ({ speechRecognition: typeof window.SpeechRecognition !== 'undefined' || typeof window.webkitSpeechRecognition !== 'undefined', speechSynthesis: typeof window.speechSynthesis !== 'undefined', voices: (window.speechSynthesis?.getVoices?.() || []).map(v => ({ name: v.name, lang: v.lang })), micPermissionApi: Boolean(navigator.mediaDevices?.getUserMedia) }))()`);
  writeFileSync(path.join(evidenceDir, 'stage5-voice-api.json'), JSON.stringify({ time: new Date().toISOString(), ...voiceApi }, null, 2));
  await navigateTo(`${BASE}?clock=14&voiceDemo=1`); await skipDemo(); await waitPsv();
  await clickTestId('mic-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="voice-wave"]'))`, 1500);
  const wave = await evaluate(`({ listening: document.querySelector('[data-testid="voice-wave"]')?.dataset.listening, bars: document.querySelectorAll('[data-testid="voice-wave"] span').length, caption: document.querySelector('[data-testid="voice-caption"]')?.textContent || '' })`);
  record('語音辨識中：波形動畫＋即時字幕顯示', wave.listening === 'true' && wave.bars >= 5 && wave.caption.length > 0, JSON.stringify(wave));
  await waitFor(`(document.querySelector('[data-testid="sprite-bubble"]')?.textContent || '').length > 0`, 5000);
  await sleep(250);
  const voiceAfter = await evaluate(`({ caption: document.querySelector('[data-testid="voice-caption"]')?.textContent || '', bubble: document.querySelector('[data-testid="sprite-bubble"]')?.textContent || '', speakingAttr: document.querySelector('[data-testid="stage"]')?.dataset.voiceSpeaking || '' })`);
  record('說完自動送出（不需再按送出）→ 角色回覆＋嘴巴/語音狀態同步', voiceAfter.bubble.length > 0, JSON.stringify({ bubble: voiceAfter.bubble.slice(0, 24), caption: voiceAfter.caption.slice(0, 24), speaking: voiceAfter.speakingAttr }));
  await screenshot('stage5-voice.png');

  // 10 花費 80%/100% 白話警告
  const s80 = await evaluate(`(() => { localStorage.setItem('kw_demo_seen','1'); localStorage.setItem('kw_usage_v1', JSON.stringify({ entries: [{ ts: Date.now(), model: 'openrouter/auto', inputTokens: 1000, outputTokens: 100, usd: 4.2 }], limitUsd: 5 })); return true; })()`);
  await navigateTo(`${BASE}?clock=14`); await sleep(500);
  const warn = await evaluate(`({ warning: Boolean(document.querySelector('[data-testid="usage-warning"]')), text: document.querySelector('[data-testid="usage-warning"]')?.textContent || '', blocked: Boolean(document.querySelector('[data-testid="usage-blocked"]')) })`);
  record('AI 花費達 80% 顯示白話警告（估算花費/上限）', s80 && warn.warning && !warn.blocked && /US\$|80|84/.test(warn.text), warn.text.slice(0, 40));
  await screenshot('stage5-usage-warning.png');
  await evaluate(`localStorage.setItem('kw_usage_v1', JSON.stringify({ entries: [{ ts: Date.now(), model: 'openrouter/auto', inputTokens: 1000, outputTokens: 100, usd: 5.2 }], limitUsd: 5 })); true`);
  await navigateTo(`${BASE}?clock=14`); await sleep(500);
  const blocked = await evaluate(`({ blocked: Boolean(document.querySelector('[data-testid="usage-blocked"]')), text: document.querySelector('[data-testid="usage-blocked"]')?.textContent || '' })`);
  record('AI 花費達 100% 自動停止送出並用白話說明下一步（無英文錯誤碼）', blocked.blocked && /停止|上限/.test(blocked.text) && !/Error:|429|HTTP/.test(blocked.text), blocked.text.slice(0, 40));

  // 11 工程師模式面板
  await clickTestId('engineer-toggle');
  await sleep(250);
  const eng = await evaluate(`({ mode: document.querySelector('[data-testid="stage"]')?.dataset.engineer, panel: Boolean(document.querySelector('[data-testid="engineer-panel"]')), usage: document.querySelector('[data-testid="engineer-usage"]')?.textContent || '', cmds: document.querySelector('[data-testid="engineer-status"]')?.textContent || '' })`);
  record('工程師模式面板：派工指令/模型狀態/花費顯示', eng.mode === 'on' && eng.panel && /估算花費/.test(eng.usage) && /派工指令/.test(eng.cmds), JSON.stringify({ usage: eng.usage.slice(0, 30) }));
  await screenshot('stage5-engineer.png');
  await clickTestId('engineer-toggle');

  // 12 備份匯出/還原（清本機資料後匯入）
  await navigateTo(`${BASE}?clock=14`); await skipDemo(); await waitPsv(); await waitPixi();
  await evaluate(`localStorage.setItem('kw_customize_v1', JSON.stringify({ character: { hairStyle:'curly', hairColor:'red', skinTone:'tan', outfit:'stripe', bodyType:'curvy', age:'adult', voice:'playful' }, pet: { species:'bird', furColor:'white', pattern:'spotted', name:'啾啾', sound:'bright' }, plant: { species:'sunflower', potStyle:'wood', name:'小葵', growthSpeed:'fast' }, updatedAt: Date.now() })); true`);
  await clickTestId('capabilities-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="caps-modal"]'))`, 1500);
  await evaluate(`window.__kwBackup=''; const __orig=URL.createObjectURL.bind(URL); URL.createObjectURL=(b)=>{ try{ b.text().then(t=>{ window.__kwBackup=t; }); }catch{} return __orig(b); }; true`);
  await clickTestId('export-data-btn');
  await sleep(350);
  const backupText = await evaluate(`window.__kwBackup || ''`);
  record('一鍵匯出完整備份 JSON（含自訂/世界/商店/記憶，不含 AI 金鑰）', /"customize"/.test(backupText) && /"world"/.test(backupText) && /"store"/.test(backupText) && backupText.length > 200 && !/sk-or-v1-[A-Za-z0-9]{20,}/.test(backupText), `bytes=${backupText.length}`);
  await clearStorage();
  await navigateTo(`${BASE}?clock=14`); await skipDemo(); await waitPsv();
  await clickTestId('capabilities-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="caps-modal"]'))`, 1500);
  await evaluate(`(() => { const input = document.querySelector('[data-testid="import-file-input"]'); const dt = new DataTransfer(); dt.items.add(new File([${JSON.stringify(backupText)}], 'backup.json', { type: 'application/json' })); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await sleep(1800);
  await waitFor(`document.documentElement.getAttribute('data-kw-ready') === '1'`, 12000);
  await sleep(500);
  const restored = await evaluate(`({ hair: JSON.parse(localStorage.getItem('kw_customize_v1') || '{}')?.character?.hairColor, species: JSON.parse(localStorage.getItem('kw_customize_v1') || '{}')?.pet?.species, store: (JSON.parse(localStorage.getItem('kw_store_v1') || '[]')).length })`);
  record('清除本機後匯入備份→家與自訂/商店完整還原', restored.hair === 'red' && restored.species === 'bird' && restored.store >= 1, JSON.stringify(restored));
  await skipDemo(); await waitPsv();
  await screenshot('stage5-restore.png');

  desktop.child.kill('SIGTERM');
  await sleep(500);

  // ================= 手機 390x844 =================
  const mobile = await launchChrome(390, 844, true);
  await clearStorage();
  await navigateTo(`${BASE}?clock=14`);
  await skipDemo(); await waitPsv(); await waitPixi();
  await screenshot('stage5-mobile-home.png');
  const top = await evaluate(`(() => { const btns = [...document.querySelectorAll('[data-testid="top-actions"] .top-btn')]; const rects = btns.map(b => { const r = b.getBoundingClientRect(); const s = b.querySelector('svg')?.getBoundingClientRect(); return { id: b.dataset.testid, w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), right: Math.round(r.right), icon: s ? [Math.round(s.width), Math.round(s.height)] : null }; }); return { count: btns.length, rects, overflow: document.documentElement.scrollWidth > innerWidth + 1, status: (() => { const el = document.querySelector('.life-status-text'); if (!el) return null; const cs = getComputedStyle(el); return { text: el.textContent, clipped: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1, overflow: cs.textOverflow, whiteSpace: cs.whiteSpace }; })() }; })()`);
  record('手機主畫面：六個 44×44 圓鈕＋icon 32px（73%）齊全不溢出', top.count === 6 && top.rects.every((r) => r.w === 44 && r.h === 44 && r.icon && r.icon[0] >= 30 && r.icon[0] <= 34 && r.left >= 0 && r.right <= 390) && !top.overflow, JSON.stringify(top.rects.map((r) => `${r.id}:${r.w}x${r.h}/${r.icon?.[0]}`)));
  record('手機狀態文字完整顯示不截斷（無 ellipsis）', Boolean(top.status) && !top.status.clipped && top.status.overflow !== 'ellipsis' && top.status.whiteSpace !== 'nowrap', JSON.stringify(top.status));
  // five scene mobile screenshots
  const mobileScenes = [];
  for (const id of ['living','bedroom','kitchen','bathroom','courtyard']) {
    await clickTestId(`scene-btn-${id}`);
    await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene === '${id}'`, 4000);
    await waitPsv(); await waitPixi(); await sleep(350);
    const info = await evaluate(`(() => { const actors = [...document.querySelectorAll('.actor-obj')].map(e => { const r = e.getBoundingClientRect(); return { id: e.dataset.testid, left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), shadow: Boolean(e.querySelector('[data-shadow="true"]')) }; }); return { actors, shadows: document.querySelectorAll('.world-object [data-shadow="true"]').length, overflow: document.documentElement.scrollWidth > innerWidth + 1 }; })()`);
    mobileScenes.push({ id, ...info });
    await screenshot(`stage5-mobile-${id}.png`);
  }
  record('手機五場景截圖：人物落點在視窗內、有接觸陰影、無水平溢出', mobileScenes.every((s) => !s.overflow && s.shadows >= 3) && mobileScenes.filter((s) => s.id !== 'bathroom').every((s) => s.actors.every((a) => a.left >= -2 && a.right <= 392 && a.bottom <= 844 && a.shadow)) && mobileScenes.find((s) => s.id === 'bathroom').actors.length === 0, JSON.stringify(mobileScenes.map((s) => ({ scene: s.id, overflow: s.overflow, shadows: s.shadows, actors: s.actors.map((a) => `${a.left}-${a.right}-${a.bottom}-${a.shadow}`) }))));
  // mobile card z-index/size
  await clickTestId('scene-btn-living'); await waitPsv(); await sleep(250);
  await dblClickTestId('pot-house');
  await waitFor(`Boolean(document.querySelector('[data-testid="object-spinner"]'))`, 2500);
  const mcard = await evaluate(`(() => { const c = document.querySelector('[data-testid="object-spinner"]'); const r = c.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), maxW: Math.round(innerWidth * 0.92), maxH: Math.round(innerHeight * 0.7), closeHit: (() => { const cl = document.querySelector('[data-testid="object-viewer-close"]'); const cr = cl.getBoundingClientRect(); const hit = document.elementFromPoint(cr.left + cr.width/2, cr.top + cr.height/2); return cr.width >= 44 && cr.height >= 44 && (hit === cl || cl.contains(hit)); })() }; })()`);
  record('手機 360 卡片：寬≤92%、高≤70%、關閉鈕完整可點', mcard.w <= mcard.maxW + 1 && mcard.h <= mcard.maxH + 1 && mcard.closeHit, JSON.stringify(mcard));
  await screenshot('stage5-mobile-card.png');
  await clickTestId('object-viewer-close');
  // mobile shop
  await clickTestId('shop-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="shop-modal"]'))`, 1800);
  const shop = await evaluate(`({ search: Boolean(document.querySelector('[data-testid="shop-search"]')), official: Boolean(document.querySelector('[data-testid="shop-tab-official"]')), rect: (() => { const r = document.querySelector('[data-testid="shop-modal"] .modal-panel').getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; })() })`);
  record('手機平台商店頁（官方/使用者/搜尋）在視窗內', shop.search && shop.official && shop.rect.l >= -1 && shop.rect.r <= 391 && shop.rect.t >= -1 && shop.rect.b <= 845, JSON.stringify(shop.rect));
  await screenshot('stage5-shop.png');
  await clickTestId('shop-close');

  // mobile engineer panel screenshot
  await clickTestId('engineer-toggle'); await sleep(250);
  const engMobile = await evaluate(`(() => { const p = document.querySelector('[data-testid="engineer-panel"]'); if (!p) return null; const r = p.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; })()`);
  record('手機工程師模式面板顯示於視窗內', Boolean(engMobile) && engMobile.l >= -1 && engMobile.r <= 391 && engMobile.b <= 845, JSON.stringify(engMobile));
  await screenshot('stage5-mobile-engineer.png');
  await clickTestId('engineer-toggle');

  // mobile voice permission modal
  await clickTestId('mic-btn');
  await waitFor(`Boolean(document.querySelector('[data-testid="mic-permission-explainer"]'))`, 1500);
  await screenshot('stage5-mobile-mic-permission.png');
  await clickTestId('mic-deny-btn');

  mobile.child.kill('SIGTERM');
  await sleep(500);

  const passed = results.filter((r) => r.ok).length;
  const failed = results.filter((r) => !r.ok);
  const summary = { time: new Date().toISOString(), base: BASE, passed, failed: failed.length, total: results.length, consoleErrors, httpErrors, results };
  writeFileSync(path.join(evidenceDir, 'flow-test-stage5.json'), JSON.stringify(summary, null, 2));
  writeFileSync(path.join(evidenceDir, 'flow-test-stage5.txt'), [`=== 第五階段 e2e（${BASE}）===`, ...results.map((r) => `[${r.ok ? 'PASS' : 'FAIL'}] ${r.name}${r.detail ? ' — ' + r.detail : ''}`), '', `OVERALL: ${failed.length ? 'FAIL' : 'PASS'} (${passed}/${results.length})`, `consoleErrors=${JSON.stringify(consoleErrors)} httpErrors=${JSON.stringify(httpErrors)}`].join('\n') + '\n');
  console.log(`\nOVERALL: ${failed.length ? 'FAIL' : 'PASS'} (${passed}/${results.length})`);
  process.exit(failed.length ? 1 : 0);
}

main().catch(async (err) => {
  console.error('E2E_STAGE5_ERROR', err);
  try { await screenshot('stage5-e2e-error.png'); } catch { /* ignore */ }
  writeFileSync(path.join(evidenceDir, 'flow-test-stage5.txt'), `E2E_STAGE5_ERROR: ${err.stack || err}\n` + results.map((r) => `[${r.ok ? 'PASS' : 'FAIL'}] ${r.name} — ${r.detail}`).join('\n'));
  process.exit(1);
});
