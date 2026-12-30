#!/usr/bin/env node
/**
 * 第五階段真連線聊天實測（非 mock）：
 * - 寵物（貓）與人物（男）各問一題含隨機 nonce 的問題
 * - 執行期從 `opencode auth export` 讀取本機既有 OpenRouter 金鑰（不列印、不寫檔、不進 log）
 * - 擷取真實 /api/v1/chat/completions HTTP 200、氣泡文字、AI 標示、截圖
 * - 測完立刻清除金鑰；證據不含金鑰
 */
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.E2E_URL || 'http://127.0.0.1:8931/';
const CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome';
const PORT = 9348;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(path.join(ROOT, 'evidence'), { recursive: true });
mkdirSync(path.join(ROOT, 'screenshots'), { recursive: true });

function loadKey() {
  const raw = execFileSync('opencode', ['auth', 'export'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const creds = JSON.parse(raw);
  const entry = creds.find((c) => c && (c.integrationID === 'openrouter' || /openrouter/i.test(String(c.label || ''))));
  const key = entry?.value?.key;
  if (typeof key !== 'string' || !key.trim()) throw new Error('No OpenRouter credential available');
  return key.trim();
}

const key = loadKey();
const noncePet = 'PET-' + Math.random().toString(36).slice(2, 7).toUpperCase();
const nonceChar = 'HUM-' + Math.random().toString(36).slice(2, 7).toUpperCase();
const qPet = `請用一句話回我，開頭要有貓叫聲，並包含代號 ${noncePet}。`;
const qChar = `請用一句話回我，並包含代號 ${nonceChar}。`;

const child = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars',
  '--mute-audio', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/opencode/chrome-livechat5-${Date.now()}`,
  '--window-size=1440,900', 'about:blank',
], { stdio: 'ignore' });
let wsUrl = null;
for (let i = 0; i < 80; i += 1) {
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = list.find((t) => t.type === 'page');
    if (page?.webSocketDebuggerUrl) { wsUrl = page.webSocketDebuggerUrl; break; }
  } catch { /* wait */ }
  await sleep(150);
}
if (!wsUrl) { child.kill('SIGTERM'); throw new Error('Chrome CDP failed'); }
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pend = new Map();
const chatResponses = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data.toString());
  if (m.id && pend.has(m.id)) {
    const { resolve, reject } = pend.get(m.id);
    pend.delete(m.id);
    m.error ? reject(new Error(m.error.message)) : resolve(m.result);
  } else if (m.method === 'Network.responseReceived') {
    const url = m.params.response.url;
    if (url.includes('openrouter.ai/api/v1/chat/completions') && m.params.response.status !== 204) {
      chatResponses.push({ requestId: m.params.requestId, status: m.params.response.status });
    }
  }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const i = ++id; pend.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params }));
});
const evaluate = async (expression, awaitPromise = false) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
};
const waitFor = async (expr, timeout = 10000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(`Boolean(${expr})`).catch(() => false)) return true;
    await sleep(100);
  }
  return false;
};
async function submitText(text) {
  await evaluate(`(() => { const el = document.querySelector('[data-testid="input"]'); const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
  await evaluate(`document.querySelector('[data-testid="dock"]').requestSubmit()`);
}

const evidence = {
  time: new Date().toISOString(), base: BASE,
  pet: { question: qPet, nonce: noncePet, bubble: '', httpStatus: null, replyText: '', aiBadge: false, sound: false, pass: false },
  character: { question: qChar, nonce: nonceChar, bubble: '', httpStatus: null, replyText: '', aiBadge: false, pass: false },
  keyLeaked: false, screenshot: 'screenshots/stage5-live-chat.png', pass: false,
};
try {
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${BASE}?clock=14` });
  await waitFor(`document.documentElement.getAttribute('data-kw-ready') === '1' && Boolean(document.querySelector('[data-testid="stage"]'))`, 15000);
  await sleep(300);
  await evaluate(`(() => { const s = document.querySelector('[data-testid="demo-skip"]'); if (s) s.click(); return true; })()`);
  await sleep(400);
  await evaluate(`(() => { const s = document.querySelector('[data-testid="ai-guide-skip"]'); if (s) s.click(); localStorage.setItem('kw_ai_key_v1', ${JSON.stringify(key)}); localStorage.setItem('kw_ai_model_v1', 'nvidia/nemotron-3-ultra-550b-a55b:free'); localStorage.setItem('kw_demo_seen', '1'); localStorage.removeItem('kw_pet_memory_v1'); return true; })()`);
  await send('Page.navigate', { url: `${BASE}?clock=14&spriteHide=20000` });
  await waitFor(`document.documentElement.getAttribute('data-kw-ready') === '1' && document.querySelector('[data-testid="stage"]')?.dataset.ai === 'connected'`, 15000);
  await sleep(600);

  // 寵物（貓）
  await evaluate(`document.querySelector('[data-testid="pet-cat"]')?.click()`);
  await sleep(500);
  await submitText(qPet);
  const gotPet = await waitFor(`(() => { const t = document.querySelector('[data-testid="pet-bubble-cat"]')?.textContent || ''; return t.includes(${JSON.stringify(noncePet)}) || t.includes('AI 回覆'); })()`, 60000);
  await sleep(700);
  evidence.pet.bubble = await evaluate(`document.querySelector('[data-testid="pet-bubble-cat"]')?.textContent || ''`);
  evidence.pet.aiBadge = /AI/.test(evidence.pet.bubble);
  evidence.pet.sound = /喵|meow/i.test(evidence.pet.bubble);
  evidence.pet.action = await evaluate(`document.querySelector('[data-testid="pet-cat"]')?.dataset.action || ''`);
  await sleep(600);

  // 人物（男）
  await evaluate(`(() => { const c = document.querySelector('[data-testid="target-chip-clear"]'); if (c) c.click(); document.querySelector('[data-testid="interaction-close"]')?.click(); return true; })()`);
  await sleep(300);
  await evaluate(`document.querySelector('[data-testid="character-male"]')?.click()`);
  await sleep(500);
  await submitText(qChar);
  const gotChar = await waitFor(`(() => { const t = document.querySelector('[data-testid="character-bubble-male"]')?.textContent || ''; return t.includes(${JSON.stringify(nonceChar)}); })()`, 60000);
  await sleep(700);
  evidence.character.bubble = await evaluate(`document.querySelector('[data-testid="character-bubble-male"]')?.textContent || ''`);
  evidence.character.aiBadge = /AI/.test(evidence.character.bubble);

  // 抓取 API 回應
  for (const [idx, item] of chatResponses.slice(-2).entries()) {
    const target = idx === 0 ? evidence.pet : evidence.character;
    target.httpStatus = item.status;
    try {
      const body = await send('Network.getResponseBody', { requestId: item.requestId });
      const text = body.body || '';
      if (text.includes(key)) evidence.keyLeaked = true;
      try {
        const j = JSON.parse(text);
        target.replyText = j.choices?.[0]?.message?.content || '';
        target.model = j.model || '';
        if (target.replyText.includes(key)) evidence.keyLeaked = true;
      } catch { target.replyText = text.slice(0, 300); }
    } catch { /* body unavailable */ }
  }
  const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  writeFileSync(path.join(ROOT, 'screenshots/stage5-live-chat.png'), Buffer.from(shot.data, 'base64'));
  evidence.pet.pass = Boolean(gotPet && evidence.pet.bubble.includes(noncePet) && /AI/.test(evidence.pet.bubble) && (evidence.pet.httpStatus === 200));
  evidence.character.pass = Boolean(gotChar && evidence.character.bubble.includes(nonceChar) && evidence.character.httpStatus === 200);
  evidence.pass = evidence.pet.pass && evidence.character.pass && !evidence.keyLeaked;
  await evaluate(`localStorage.removeItem('kw_ai_key_v1'); localStorage.removeItem('kw_ai_model_v1'); true`);
} catch (e) {
  evidence.error = String(e && e.stack ? e.stack : e);
} finally {
  try { ws.close(); } catch { /* ignore */ }
  child.kill('SIGTERM');
}

const lines = [
  '=== 第五階段真連線聊天實測（非 mock，真實 OpenRouter API）===',
  `時間：${evidence.time}`,
  `網址：${evidence.base}`,
  `模型：nvidia/nemotron-3-ultra-550b-a55b:free（免費模型；金鑰由執行期 opencode auth export 注入測試瀏覽器，不列印）`,
  `寵物（貓）問題：${evidence.pet.question}`,
  `  氣泡：${evidence.pet.bubble}`,
  `  AI標示：${evidence.pet.aiBadge} / 叫聲：${evidence.pet.sound} / HTTP：${evidence.pet.httpStatus} / 動作：${evidence.pet.action || '(無)'} / 通過：${evidence.pet.pass}`,
  `人物（男）問題：${evidence.character.question}`,
  `  氣泡：${evidence.character.bubble}`,
  `  AI標示：${evidence.character.aiBadge} / HTTP：${evidence.character.httpStatus} / 通過：${evidence.character.pass}`,
  `金鑰外洩：${evidence.keyLeaked}`,
  `截圖：${evidence.screenshot}`,
  `RESULT: ${evidence.pass ? 'PASS — 寵物與人物皆真實 HTTP 200 回覆含 nonce 且無金鑰外洩' : 'FAIL'}`,
];
if (evidence.error) lines.push(`ERROR: ${evidence.error}`);
writeFileSync(path.join(ROOT, 'evidence/stage5-live-chat.txt'), lines.join('\n') + '\n');
writeFileSync(path.join(ROOT, 'evidence/stage5-live-chat.json'), JSON.stringify(evidence, null, 2) + '\n');
console.log(lines.join('\n'));
process.exit(evidence.pass ? 0 : 1);
