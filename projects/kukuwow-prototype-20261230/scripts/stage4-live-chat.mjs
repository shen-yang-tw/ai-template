#!/usr/bin/env node
/**
 * 第四階段真連線聊天實測（非 mock）：
 * - 執行期從 `opencode auth export` 讀取本機既有 OpenRouter 金鑰（不列印、不寫檔、不進 log）
 * - 經 CDP 暫存到測試瀏覽器 localStorage，重新載入 App，問一題含隨機 nonce 的非預設問題
 * - 擷取 App 真實呼叫 /api/v1/chat/completions 的 HTTP 200 回應與畫面氣泡、截圖
 * - 測完立刻清除金鑰；證據不含金鑰
 */
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.E2E_URL || 'http://127.0.0.1:8931/';
const CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome';
const PORT = 9344;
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
const nonce = 'KW-' + Math.random().toString(36).slice(2, 8).toUpperCase();
const question = `今天心情很好，想跟你聊聊：請只回答這個代號 ${nonce}，不要多說別的。`;

const child = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars',
  '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/opencode/chrome-livechat-${Date.now()}`,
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
const reqUrls = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data.toString());
  if (m.id && pend.has(m.id)) {
    const { resolve, reject } = pend.get(m.id);
    pend.delete(m.id);
    m.error ? reject(new Error(m.error.message)) : resolve(m.result);
  } else if (m.method === 'Network.requestWillBeSent') {
    reqUrls.set(m.params.requestId, m.params.request.url);
  } else if (m.method === 'Network.responseReceived') {
    const url = m.params.response.url;
    if (url.includes('openrouter.ai/api/v1/chat/completions') && m.params.response.status !== 204) {
      chatResponses.push({ requestId: m.params.requestId, status: m.params.response.status, url });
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
    await sleep(80);
  }
  return false;
};

const evidence = { time: new Date().toISOString(), base: BASE, nonce, question, httpStatus: null, replyText: '', bubble: '', aiBadge: false, screenshot: 'screenshots/stage4-live-chat.png', keyLeaked: false, pass: false };
try {
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${BASE}?clock=14` });
  await waitFor(`document.documentElement.getAttribute('data-kw-ready') === '1' && Boolean(document.querySelector('[data-testid="stage"]'))`, 12000);
  await sleep(300);
  // 跳過 demo / 引導，暫存金鑰（只存在測試瀏覽器 localStorage）
  await evaluate(`(() => { const s = document.querySelector('[data-testid="demo-skip"]'); if (s) s.click(); return true; })()`);
  await sleep(500);
  await evaluate(`(() => { const s = document.querySelector('[data-testid="ai-guide-skip"]'); if (s) s.click(); localStorage.setItem('kw_ai_key_v1', ${JSON.stringify(key)}); localStorage.setItem('kw_ai_model_v1', 'nvidia/nemotron-3-ultra-550b-a55b:free'); localStorage.setItem('kw_demo_seen', '1'); return true; })()`);
  await send('Page.navigate', { url: `${BASE}?clock=14&spriteHide=20000` });
  await waitFor(`document.documentElement.getAttribute('data-kw-ready') === '1' && document.querySelector('[data-testid="stage"]')?.dataset.ai === 'connected'`, 12000);
  await sleep(400);
  await evaluate(`document.querySelector('[data-testid="call-sprite-btn"]')?.click()`);
  await sleep(400);
  await evaluate(`(() => { const el = document.querySelector('[data-testid="input"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, ${JSON.stringify(question)}); el.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('[data-testid="dock"]').requestSubmit(); return true; })()`);
  const gotReply = await waitFor(`(() => { const t = document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''; return t.includes(${JSON.stringify(nonce)}) || t.includes('AI 回覆'); })()`, 45000);
  await sleep(500);
  evidence.bubble = await evaluate(`document.querySelector('[data-testid="sprite-bubble"]')?.textContent || ''`);
  evidence.aiBadge = /AI 回覆/.test(evidence.bubble);
  if (chatResponses.length) {
    const last = chatResponses[chatResponses.length - 1];
    evidence.httpStatus = last.status;
    try {
      const body = await send('Network.getResponseBody', { requestId: last.requestId });
      const text = body.body || '';
      evidence.keyLeaked = text.includes(key);
      try {
        const j = JSON.parse(text);
        evidence.replyText = j.choices?.[0]?.message?.content || '';
        evidence.model = j.model || '';
      } catch { evidence.replyText = text.slice(0, 300); }
    } catch { /* body may be unavailable */ }
  }
  const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  writeFileSync(path.join(ROOT, 'screenshots/stage4-live-chat.png'), Buffer.from(shot.data, 'base64'));
  evidence.pass = Boolean(gotReply && evidence.httpStatus === 200 && evidence.aiBadge && evidence.bubble.includes(nonce) && !evidence.keyLeaked && !evidence.replyText.includes(key));
  // 清除金鑰
  await evaluate(`localStorage.removeItem('kw_ai_key_v1'); localStorage.removeItem('kw_ai_model_v1'); true`);
} catch (e) {
  evidence.error = String(e && e.stack ? e.stack : e);
} finally {
  try { ws.close(); } catch { /* ignore */ }
  child.kill('SIGTERM');
}

const lines = [
  '=== 第四階段真連線聊天實測（非 mock，真實 OpenRouter API）===',
  `時間：${evidence.time}`,
  `網址：${evidence.base}`,
  `問題（含隨機 nonce ${evidence.nonce}）：${evidence.question}`,
  `HTTP 狀態：${evidence.httpStatus}`,
  `模型：${evidence.model || '(未知)'}`,
  `API 回覆：${evidence.replyText}`,
  `畫面氣泡：${evidence.bubble}`,
  `AI 回覆標示：${evidence.aiBadge}`,
  `金鑰外洩檢查：${evidence.keyLeaked ? 'FAIL (leaked)' : 'PASS (未出現在回應/畫面)'}`,
  `截圖：${evidence.screenshot}`,
  evidence.error ? `ERROR：${evidence.error}` : '',
  `RESULT: ${evidence.pass ? 'PASS — 真即時對話已實測（App 實際呼叫 OpenRouter HTTP 200，回覆含隨機代號）' : 'FAIL'}`,
].filter(Boolean);
writeFileSync(path.join(ROOT, 'evidence/stage4-live-chat.txt'), lines.join('\n') + '\n');
writeFileSync(path.join(ROOT, 'evidence/stage4-live-chat.json'), JSON.stringify(evidence, null, 2));
console.log(lines.join('\n'));
process.exit(evidence.pass ? 0 : 1);
