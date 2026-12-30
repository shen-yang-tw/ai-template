#!/usr/bin/env node
/** 第四階段 OAuth 官方頁與錯誤回應實測：驗證授權 URL 參數、導向官方頁截圖、curl OPTIONS/假 code 原始回應。 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.E2E_URL || 'http://127.0.0.1:8931/';
const CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome';
const PORT = 9345;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(path.join(ROOT, 'evidence'), { recursive: true });
mkdirSync(path.join(ROOT, 'screenshots'), { recursive: true });

const curlEvidence = [];
async function curl(label, args) {
  try {
    const proc = spawn('curl', ['-sS', '-i', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    proc.stdout.on('data', (d) => { out += d.toString(); });
    proc.stderr.on('data', (d) => { err += d.toString(); });
    const code = await new Promise((resolve) => proc.on('close', resolve));
    curlEvidence.push({ label, exit: code, output: out.slice(0, 3000), stderr: err.slice(0, 500) });
    return out;
  } catch (e) {
    curlEvidence.push({ label, error: String(e) });
    return '';
  }
}

await curl('OPTIONS /api/v1/auth/keys (Origin https://shen-yang-tw.github.io)', [
  '-X', 'OPTIONS', 'https://openrouter.ai/api/v1/auth/keys',
  '-H', 'Origin: https://shen-yang-tw.github.io',
  '-H', 'Access-Control-Request-Method: POST',
  '-H', 'Access-Control-Request-Headers: content-type',
]);
await curl('POST /api/v1/auth/keys (fake code → expect 400 Invalid code, CORS *)', [
  '-X', 'POST', 'https://openrouter.ai/api/v1/auth/keys',
  '-H', 'Origin: https://shen-yang-tw.github.io',
  '-H', 'Content-Type: application/json',
  '--data', JSON.stringify({ code: 'fake-invalid-code', code_verifier: 'x'.repeat(64), code_challenge_method: 'S256' }),
]);

const child = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--hide-scrollbars',
  '--mute-audio', `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/opencode/chrome-oauth-${Date.now()}`,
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
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data.toString());
  if (m.id && pend.has(m.id)) {
    const { resolve, reject } = pend.get(m.id);
    pend.delete(m.id);
    m.error ? reject(new Error(m.error.message)) : resolve(m.result);
  }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const i = ++id; pend.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
  return r.result.value;
};
const waitFor = async (expr, timeout = 12000) => {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await evaluate(`Boolean(${expr})`).catch(() => false)) return true;
    await sleep(100);
  }
  return false;
};

const ev = { time: new Date().toISOString(), base: BASE, authUrl: '', authParams: {}, demoDone: false, officialUrl: '', officialTitle: '', officialBodySnippet: '', officialScreenshot: 'screenshots/stage4-oauth-official.png', officialLoaded: false, curl: curlEvidence, pass: false };
try {
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${BASE}?oauthDemoMs=500&clock=14` });
  await waitFor(`document.documentElement.getAttribute('data-kw-ready') === '1' && Boolean(document.querySelector('[data-testid="stage"]'))`);
  await sleep(300);
  await evaluate(`document.querySelector('[data-testid="demo-skip"]')?.click(); true`);
  await sleep(400);
  await evaluate(`document.querySelector('[data-testid="ai-guide-skip"]')?.click(); true`);
  await sleep(250);
  await evaluate(`document.querySelector('[data-testid="ai-account-btn"]')?.click(); true`);
  await sleep(250);
  await evaluate(`document.querySelector('[data-testid="ai-connect-btn"]')?.click(); true`);
  await waitFor(`Boolean(document.querySelector('[data-testid="oauth-guide"]'))`, 5000);
  await waitFor(`document.querySelector('[data-testid="oauth-demo-anim"]')?.dataset.demoDone === 'true' && Boolean(document.querySelector('[data-testid="ai-auth-link"]')?.getAttribute('href'))`, 6000);
  ev.authUrl = await evaluate(`document.querySelector('[data-testid="ai-auth-link"]')?.getAttribute('href') || ''`);
  const u = new URL(ev.authUrl);
  ev.authParams = Object.fromEntries(u.searchParams.entries());
  ev.demoDone = await evaluate(`document.querySelector('[data-testid="oauth-demo-anim"]')?.dataset.demoDone === 'true'`);
  // 真實導向 OpenRouter 官方授權頁（不自動填帳密）
  await send('Page.navigate', { url: ev.authUrl });
  await sleep(3500);
  ev.officialLoaded = await waitFor(`document.readyState === 'complete'`, 15000);
  ev.officialUrl = await evaluate(`location.href`);
  ev.officialTitle = await evaluate(`document.title || ''`);
  ev.officialBodySnippet = (await evaluate(`document.body?.innerText || ''`)).slice(0, 800);
  const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  writeFileSync(path.join(ROOT, 'screenshots/stage4-oauth-official.png'), Buffer.from(shot.data, 'base64'));
  const p = ev.authParams;
  ev.pass = ev.demoDone && p.code_challenge_method === 'S256' && p.key_label === 'Kukuwow Home' && p.limit === '5' && p.expiration === '30-days' && Boolean(p.state) && Boolean(p.code_challenge) && /openrouter\.ai\/(auth|sign-up\?redirect_url=.*auth)/.test(ev.officialUrl) && /OpenRouter/i.test(ev.officialTitle);
} catch (e) {
  ev.error = String(e && e.stack ? e.stack : e);
} finally {
  try { ws.close(); } catch { /* ignore */ }
  child.kill('SIGTERM');
}
const lines = [
  '=== 第四階段 OAuth 官方頁與 curl 實測 ===',
  `時間：${ev.time}`, `網址：${ev.base}`,
  `授權 URL：${ev.authUrl}`,
  `授權參數：${JSON.stringify(ev.authParams)}`,
  `動態示範完成 data-demo-done：${ev.demoDone}`,
  `導向官方頁：${ev.officialUrl}`,
  `官方頁標題：${ev.officialTitle}`,
  `官方頁內容摘要：${ev.officialBodySnippet.replace(/\n+/g, ' | ').slice(0, 400)}`,
  `官方頁截圖：${ev.officialScreenshot}`,
  '',
  '--- curl 原始回應 ---',
  ...curlEvidence.map((c) => `## ${c.label}\n${c.output || c.stderr || c.error || ''}`),
  '',
  '限制（誠實揭露）：完成官方授權頁需要使用者已登入 OpenRouter 的瀏覽器 session；本環境無帳密／驗證碼，故只驗證到官方授權頁並截圖，無法代替使用者按紫色 Authorize。回跳成功處理以 e2e mock callback（code_challenge_method:S256）回歸測試驗證；真金鑰即時聊天以 stage4-live-chat.mjs 實測。',
  `RESULT: ${ev.pass ? 'PASS — 授權 URL 參數完整、動態示範完成、實際導向官方頁' : 'FAIL'}`,
];
writeFileSync(path.join(ROOT, 'evidence/stage4-oauth-live.txt'), lines.join('\n') + '\n');
writeFileSync(path.join(ROOT, 'evidence/stage4-oauth-live.json'), JSON.stringify(ev, null, 2));
console.log(lines.join('\n'));
process.exit(ev.pass ? 0 : 1);
