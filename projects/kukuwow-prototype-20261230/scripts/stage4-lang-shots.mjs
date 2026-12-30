#!/usr/bin/env node
/** 第四階段雙語引導截圖：en 的 AI 引導、zh/en 的 OAuth 動態引導面板。 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.E2E_URL || 'http://127.0.0.1:8931/';
const CHROME = process.env.CHROME_BIN || '/usr/bin/google-chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(path.join(ROOT, 'screenshots'), { recursive: true });

async function shoot(locale, short, port) {
  const child = spawn(CHROME, ['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--mute-audio',`--lang=${locale}`,`--accept-lang=${locale}`,`--remote-debugging-port=${port}`,`--user-data-dir=/tmp/opencode/langshot-${short}-${Date.now()}`,'--window-size=390,844','about:blank'], { stdio: 'ignore' });
  let wsUrl;
  for (let i = 0; i < 80; i += 1) { try { const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = l.find((t) => t.type === 'page'); if (p) { wsUrl = p.webSocketDebuggerUrl; break; } } catch {} await sleep(150); }
  const ws = new WebSocket(wsUrl); await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pend = new Map();
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data.toString()); if (m.id && pend.has(m.id)) { const { resolve, reject } = pend.get(m.id); pend.delete(m.id); m.error ? reject(new Error(m.error.message)) : resolve(m.result); } });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const i = ++id; pend.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.text); return r.result.value; };
  const shot = async (name) => { const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true }); writeFileSync(path.join(ROOT, 'screenshots', name), Buffer.from(data, 'base64')); };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true, screenWidth: 390, screenHeight: 844 });
  await send('Page.navigate', { url: `${BASE}?oauthDemoMs=600&clock=14` });
  for (let i = 0; i < 80; i += 1) { if (await ev(`document.documentElement.getAttribute('data-kw-ready')==='1'`).catch(() => false)) break; await sleep(120); }
  await sleep(300);
  await ev(`document.querySelector('[data-testid="demo-skip"]')?.click(); true`); await sleep(600);
  // ai-guide prompt 截圖（尚未跳過）
  if (await ev(`Boolean(document.querySelector('[data-testid="ai-guide-prompt"]'))`)) await shot(`stage4-ai-guide-${short}.png`);
  const guideText = await ev(`document.querySelector('[data-testid="ai-guide-prompt"]')?.textContent || ''`);
  await ev(`document.querySelector('[data-testid="ai-guide-connect"]')?.click(); true`);
  await sleep(250);
  const oauthText = await ev(`document.querySelector('[data-testid="oauth-guide"]')?.textContent || ''`);
  await sleep(900);
  await shot(`stage4-oauth-guide-${short}.png`);
  const demoDone = await ev(`document.querySelector('[data-testid="oauth-demo-anim"]')?.dataset.demoDone || ''`).catch(() => '');
  ws.close(); child.kill('SIGTERM');
  return { guideText: guideText.slice(0, 120), oauthText: oauthText.slice(0, 200), demoDone };
}
const zh = await shoot('zh-TW', 'zh', 9391);
const en = await shoot('en-US', 'en', 9392);
writeFileSync(path.join(ROOT, 'evidence', 'stage4-lang-shots.json'), JSON.stringify({ zh, en }, null, 2));
console.log(JSON.stringify({ zh: zh.guideText, en: en.guideText, enOauth: en.oauthText.slice(0, 120) }, null, 2));
process.exit(0);
