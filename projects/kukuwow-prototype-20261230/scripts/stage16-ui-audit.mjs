#!/usr/bin/env node
/** 第十六階段：assets 頭部圖、確認框、真實語言切換、聊天任務、免費療癒曲庫音樂稽核（Chrome headless CDP）。 */
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.UI_BASE || 'http://127.0.0.1:8940/';
const PORT = Number(process.env.UI_CDP_PORT || 9416);
const SHOT = path.join(ROOT, 'screenshots'); const EVID = path.join(ROOT, 'evidence');
const PREFIX = process.env.UI_PREFIX || 'stage16';
const AUDIT_NAME = process.env.UI_AUDIT_NAME || 'stage16-ui-audit.json';
const BASE_ORIGIN = new URL(BASE).origin;
mkdirSync(SHOT, { recursive: true }); mkdirSync(EVID, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const INTRO_ELF_LINE = '哈囉！你是不是覺得現實生活中好像有太多AI工具一直不斷出現，而且還一直在持續增加，甚至還需要一直不斷地學習這些新工具，但是從現在開始，你不用再浪費時間了！這些你通通都可以不用學！就讓小精靈我來替你學習這些AI工具，你只要告訴我一聲，你有什麼需求，我就可以使用魔法變出來喔！你要永遠記得：「AI工具一直換，這個家永遠不會！而且一直在這裡陪伴你成長生活 、一起變老！」';
const results = [];
const bgmRuntime = [];
function record(name, ok, detail = '') { results.push({ name, ok: Boolean(ok), detail: String(detail ?? '') }); console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`); }
const overlaps = (a, b) => Boolean(a && b) && Math.min(a.right, b.right) - Math.max(a.x, b.x) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 0;
function sha(file) { return createHash('sha256').update(readFileSync(path.join(ROOT, file))).digest('hex'); }
const child = spawn('/usr/bin/google-chrome', ['--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', `--remote-debugging-port=${PORT}`, `--user-data-dir=/tmp/opencode/s16-chrome-${process.pid}-${Date.now()}`, '--window-size=1440,900', 'about:blank'], { stdio: 'ignore', detached: true });
try {
  let wsUrl;
  for (let i = 0; i < 100; i++) { try { const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const page = list.find((t) => t.type === 'page'); if (page) { wsUrl = page.webSocketDebuggerUrl; break; } } catch {} await sleep(150); }
  if (!wsUrl) throw new Error('CDP failed');
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  let id = 0; const pending = new Map(); let consoleErrors = []; let httpErrors = []; let externalRequests = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data.toString());
    if (m.id && pending.has(m.id)) { const { resolve, reject } = pending.get(m.id); pending.delete(m.id); m.error ? reject(new Error(m.error.message)) : resolve(m.result); }
    else if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(m.params.exceptionDetails?.text || 'exc');
    else if (m.method === 'Network.responseReceived') { const u = m.params.response.url; if (m.params.response.status >= 400 && u.startsWith(BASE_ORIGIN)) httpErrors.push(`${m.params.response.status} ${u}`); }
    else if (m.method === 'Network.requestWillBeSent') { const u = m.params.request.url; if (/^https?:/i.test(u) && !u.startsWith(BASE_ORIGIN)) externalRequests.push(u); }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const i = ++id; pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expression, awaitPromise = false) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise, userGesture: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
  const waitFor = async (expr, timeout = 12000) => { const t = Date.now(); while (Date.now() - t < timeout) { if (await ev(`Boolean(${expr})`).catch(() => false)) return true; await sleep(100); } return false; };
  const shot = async (name) => { const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true }); writeFileSync(path.join(SHOT, name), Buffer.from(data, 'base64')); };
  const realClick = async (selector) => { const box = await ev(`(() => { const el=document.querySelector(${JSON.stringify(selector)}); if(!el) return null; const r=el.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height}; })()`); if (!box || box.w <= 0 || box.h <= 0) return false; await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y }); await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', buttons: 1, clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', buttons: 0, clickCount: 1 }); return true; };
  const openViewport = async (width, height, mobile, opts = {}) => {
    consoleErrors = []; httpErrors.length = 0; externalRequests.length = 0;
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile, screenWidth: width, screenHeight: height });
    if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (!opts.keepStorage) { try { await send('Storage.clearDataForOrigin', { origin: BASE_ORIGIN, storageTypes: 'local_storage' }); } catch {} }
    await send('Page.navigate', { url: BASE });
    await waitFor(`document.querySelector('[data-testid="brand-pill"]') && document.querySelectorAll('.top-round').length===6`, 15000); await sleep(700);
    if (opts.skipIntro) { await ev(`localStorage.setItem('kw_stage1_intro_seen_v1','1')`); await send('Page.reload', {}); await waitFor(`document.querySelector('[data-testid="brand-pill"]')`, 15000); await sleep(600); }
  };
  const sendChatText = async (text) => { await ev(`(() => { const el=document.querySelector('[data-testid="chat-input"]'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input',{bubbles:true})); })()`); await ev(`document.querySelector('[data-testid="send-btn"]').click()`); await sleep(280); };
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  const report = { base: BASE, time: new Date().toISOString(), desktop: {}, mobile: {}, results: [], pass: false };

  // static assets
  const brandHash = 'dfeccbef6d3951694536db50fb08a1bafb3d687b51e07e8a5baf1c7a0acaef16';
  const introHash = 'de0c42eba7ac037dc94f246f9196daef46b00ba8d375f83fd4c6dc88ce76885a';
  const musicHash = '1d7e386c079d4add6b3b1592054846e4977035f26844466e409467c6dc7bdbde';
  record('asset_head_brand_sha256', sha('ui-stage1/public/assets/elves/elf-head-brand.webp') === brandHash, brandHash.slice(0, 12));
  record('asset_head_intro_sha256', sha('ui-stage1/public/assets/elves/elf-head-intro.webp') === introHash, introHash.slice(0, 12));
  record('asset_music_sha256_and_license', sha('ui-stage1/public/assets/audio/relaxing-calm-loop.mp3') === musicHash && existsSync(path.join(ROOT, 'evidence/stage16-music-license.txt')), musicHash.slice(0, 12));
  record('asset_source_sheet_unchanged', sha('assets/media-generation-use-elf-in-first-image-exactly-0-c7e4d333-6866-4fd7-9c83-b2c580c7f9e9.webp') === '488cee3a3fae4060e867ef05fef722e7b57ebe5eac55112052d5648fc58465a5', 'source');
  const bgmSrc = readFileSync(path.join(ROOT, 'ui-stage1/src/lib/bgm.ts'), 'utf8');
  const pageSrc = readFileSync(path.join(ROOT, 'ui-stage1/src/app/page.tsx'), 'utf8');
  record('static_bgm_no_synthesis_uses_audio_file', !bgmSrc.includes('createOscillator') && !bgmSrc.includes('AudioContext') && !bgmSrc.includes('setInterval') && pageSrc.includes('<audio') && pageSrc.includes('assets/audio/relaxing-calm-loop.mp3'), `bgmBytes=${bgmSrc.length}`);

  // helpers
  const checkIntroLayout = async (scope, opts = {}) => {
    await waitFor(`document.querySelector('[data-testid="intro-overlay"]')`, 6000);
    const info = await ev(`(() => { const o=document.querySelector('[data-testid="intro-overlay"]'); const stack=document.querySelector('.intro-stack'); const head=document.querySelector('[data-testid="intro-head"]'); const img=document.querySelector('[data-testid="intro-head-img"]'); const card=o?.querySelector('.intro-card'); const line=document.querySelector('[data-testid="intro-elf-line"]'); if(!o||!stack||!head||!img||!card||!line) return {ok:false}; const sr=stack.getBoundingClientRect(), hr=head.getBoundingClientRect(), cr=card.getBoundingClientRect(); const ocs=getComputedStyle(o), hs=getComputedStyle(head), lcs=getComputedStyle(line); const pt=parseFloat(ocs.paddingTop)||0, pb=parseFloat(ocs.paddingBottom)||0; const availCenter=(pt+(innerHeight-pb))/2, stackCenter=(sr.top+sr.bottom)/2; const bodyText=(document.body.innerText||'')+' '+(document.body.textContent||''); return {ok:true, headSrc:img.getAttribute('src')||'', headLoaded:img.complete&&img.naturalWidth>0, headW:hr.width, headH:hr.height, noFrame:hs.borderRadius==='0px'&&parseFloat(hs.borderTopWidth)===0&&(hs.backgroundColor==='transparent'||hs.backgroundColor==='rgba(0, 0, 0, 0)'), centerDiff:Math.abs(stackCenter-availCenter), headAbove:hr.bottom<=cr.top+1, overlap:Math.min(hr.right,cr.right)-Math.max(hr.x,cr.x)>0&&Math.min(hr.bottom,cr.bottom)-Math.max(hr.y,cr.y)>0, exact:line.textContent===${JSON.stringify(INTRO_ELF_LINE)}, textAlign:lcs.textAlign, noReplay:!bodyText.includes('正在重看短劇'), btnText:(document.querySelector('[data-testid="intro-done"]')?.textContent||'').trim()}; })()`);
    record(`${scope}_intro_asset_head_no_frame_center_left_elf`, Boolean(info.ok) && info.headSrc.includes('assets/elves/elf-head-intro.webp') && info.headLoaded && info.headW>=60 && info.headH>=60 && info.noFrame && info.centerDiff<=12 && info.headAbove && !info.overlap && info.exact && info.textAlign==='left' && info.noReplay && info.btnText.includes('看完了'), JSON.stringify(info));
    if (opts.waitMs) { await sleep(opts.waitMs); record(`${scope}_intro_waits_no_auto_close`, await ev(`Boolean(document.querySelector('[data-testid="intro-overlay"]'))`), `wait=${opts.waitMs}`); }
    if (opts.shot) await shot(opts.shot);
  };
  const checkBrandHead = async (scope, minSize) => {
    const info = await ev(`(() => { const pill=document.querySelector('[data-testid="brand-pill"]'); const img=document.querySelector('[data-testid="brand-avatar"]'); if(!img) return {present:false}; const wrap=img.parentElement; const r=wrap.getBoundingClientRect(); const cs=getComputedStyle(wrap); return {src:img.getAttribute('src')||'', loaded:img.complete&&img.naturalWidth>0, w:r.width, h:r.height, radius:cs.borderRadius, borderW:parseFloat(cs.borderTopWidth), bg:cs.backgroundColor, text:(pill.innerText||'').replace(/\\s+/g,' ').trim()}; })()`);
    record(`${scope}_brand_head_asset_no_frame_maximized`, info.src.includes('assets/elves/elf-head-brand.webp') && info.loaded && info.w>=minSize && info.h>=minSize && info.radius==='0px' && info.borderW===0 && (info.bg==='transparent'||info.bg==='rgba(0, 0, 0, 0)') && info.text.includes('酷酷窩'), JSON.stringify(info));
  };
  const audioState = () => ev(`(() => ({label:(document.querySelector('[data-testid="sound-btn"]')?.textContent||'').trim(), pressed:document.querySelector('[data-testid="sound-btn"]')?.getAttribute('aria-pressed'), music:document.querySelector('main')?.getAttribute('data-music'), status:(document.querySelector('[data-testid="bgm-status"]')?.textContent||'').trim(), audioSrc:document.querySelector('[data-testid="bgm-audio"]')?.getAttribute('src')||'', duration:document.querySelector('[data-testid="bgm-audio"]')?.duration||0, readyState:document.querySelector('[data-testid="bgm-audio"]')?.readyState||0, dbg:window.__kwBgmDebug?.()||null}))()`);
  const checkAudioPlays = async (scope, actionSel = '[data-testid="intro-done"]') => {
    const pre = await audioState();
    record(`${scope}_bgm_default_on_loaded_paused`, pre.music==='on' && pre.status.includes('已開啟') && pre.audioSrc.includes('assets/audio/relaxing-calm-loop.mp3') && pre.duration>5 && pre.readyState>=2 && Boolean(pre.dbg) && pre.dbg.paused===true && pre.dbg.currentTime===0 && pre.dbg.volume>0.6, JSON.stringify(pre));
    await realClick(actionSel); await sleep(500);
    const p1 = await audioState(); bgmRuntime.push({ phase: `${scope}_after_gesture`, ...p1.dbg, duration: p1.duration, readyState: p1.readyState });
    record(`${scope}_bgm_plays_on_first_gesture`, p1.music==='on' && p1.status.includes('播放中') && Boolean(p1.dbg) && p1.dbg.paused===false && p1.dbg.currentTime>0.1 && Math.abs(p1.dbg.volume-0.7)<=0.03, JSON.stringify({ paused: p1.dbg?.paused, t: p1.dbg?.currentTime, vol: p1.dbg?.volume }));
    await sleep(450);
    const p2 = await audioState(); bgmRuntime.push({ phase: `${scope}_time_advances`, ...p2.dbg });
    record(`${scope}_bgm_currentTime_advances`, Boolean(p2.dbg) && p2.dbg.paused===false && p2.dbg.currentTime - p1.dbg.currentTime > 0.2, `dv=${(p2.dbg?.currentTime - p1.dbg?.currentTime).toFixed(2)}`);
    return p2;
  };

  // ---------- Desktop ----------
  await openViewport(1440, 900, false);
  await checkIntroLayout('desktop', { waitMs: 3500, shot: `${PREFIX}-intro-desktop.png` });
  await checkBrandHead('desktop', 52);
  await shot(`${PREFIX}-brand-head-desktop.png`);
  const dPre = await ev(`(() => { const pill=document.querySelector('[data-testid="brand-pill"]')?.getBoundingClientRect(); const first=document.querySelector('.top-round')?.getBoundingClientRect(); return {brandRight:pill?.right, firstBtn:first?.x, badge:(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim(), overflow:document.documentElement.scrollWidth<=innerWidth+1}; })()`);
  record('desktop_layout_brand_gap_badge0', dPre.brandRight<=dPre.firstBtn-4 && dPre.badge==='0' && dPre.overflow, JSON.stringify(dPre));
  await checkAudioPlays('desktop', '[data-testid="intro-done"]');
  await shot(`${PREFIX}-desktop.png`);
  // sound toggle off/on
  await realClick('[data-testid="sound-btn"]'); await sleep(350);
  const off = await audioState(); record('desktop_bgm_off_by_button', off.music==='off' && off.status.includes('已關閉') && Boolean(off.dbg) && off.dbg.paused===true, JSON.stringify(off));
  await realClick('[data-testid="sound-btn"]'); await sleep(500);
  const on = await audioState(); bgmRuntime.push({ phase: 'desktop_sound_on_again', ...on.dbg });
  record('desktop_bgm_on_again', on.music==='on' && on.status.includes('播放中') && Boolean(on.dbg) && on.dbg.paused===false && on.dbg.currentTime>0.1, JSON.stringify(on));
  // language switch
  await ev(`document.querySelector('[data-testid="settings-btn"]').click()`); await waitFor(`document.querySelector('[data-testid="panel-settings"]')`, 5000); await sleep(250);
  await ev(`document.querySelector('[data-testid="setting-language"]').click()`); await sleep(300);
  const en = await ev(`(() => ({lang:document.documentElement.lang, labels:[...document.querySelectorAll('.top-round .label')].map(e=>e.textContent.trim()), taskTitle:document.querySelector('[data-testid="task-label"]')?.textContent||'', placeholder:document.querySelector('[data-testid="chat-input"]')?.getAttribute('placeholder')||'', panelTitle:document.querySelector('.panel-title')?.textContent||'', stored:localStorage.getItem('kw_stage1_lang_v1')}))()`);
  record('desktop_language_switches_to_english', en.lang==='en' && en.labels.join('|').includes('Shop') && en.labels.join('|').includes('Engineer') && en.labels.join('|').includes('Settings') && en.taskTitle.includes('Today') && en.placeholder.toLowerCase().includes('say something') && en.panelTitle.includes('Settings') && en.stored==='en', JSON.stringify(en));
  await shot(`${PREFIX}-language-en-desktop.png`);
  await ev(`document.querySelector('[data-testid="panel-settings"] .panel-close').click()`); await sleep(200);
  await send('Page.reload', {}); await waitFor(`document.querySelector('[data-testid="brand-pill"]') && document.querySelectorAll('.top-round').length===6`, 15000); await sleep(600);
  const enReload = await ev(`(() => ({lang:document.documentElement.lang, label:(document.querySelector('[data-testid="sound-btn"]')?.textContent||'').trim(), music:document.querySelector('main')?.getAttribute('data-music'), dbg:window.__kwBgmDebug?.()||null, intro:Boolean(document.querySelector('[data-testid="intro-overlay"]'))}))()`);
  record('desktop_language_persists_and_bgm_armed_after_reload', enReload.lang==='en' && !enReload.intro && enReload.music==='on' && Boolean(enReload.dbg) && enReload.dbg.paused===true, JSON.stringify(enReload));
  await realClick('[data-testid="chat-input"]'); await sleep(500);
  const dReloadPlay = await audioState(); bgmRuntime.push({ phase: 'desktop_reload_chat_gesture', ...dReloadPlay.dbg });
  record('desktop_reload_chat_gesture_plays_audio', Boolean(dReloadPlay.dbg) && dReloadPlay.dbg.paused===false && dReloadPlay.dbg.currentTime>0.1, JSON.stringify(dReloadPlay.dbg));
  // switch language back zh
  await ev(`document.querySelector('[data-testid="settings-btn"]').click()`); await waitFor(`document.querySelector('[data-testid="panel-settings"]')`, 5000); await sleep(200); await ev(`document.querySelector('[data-testid="setting-language"]').click()`); await sleep(250);
  const zh = await ev(`(() => ({lang:document.documentElement.lang, label:document.querySelector('[data-testid="shop-btn"] .label')?.textContent||'', taskTitle:document.querySelector('[data-testid="task-label"]')?.textContent||''}))()`);
  record('desktop_language_back_to_zh', zh.lang==='zh-Hant' && zh.label.includes('商店') && zh.taskTitle.includes('今日任務'), JSON.stringify(zh));

  // chat creates tasks + task panel
  await ev(`document.querySelector('[data-testid="panel-settings"] .panel-close').click()`); await sleep(200);
  await sendChatText('整理昨天的檔案');
  const t1 = await ev(`(() => ({badge:(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim(), body:document.querySelector('[data-testid="task-card"] .card-body')?.textContent||''}))()`);
  record('desktop_chat_creates_task_badge1', t1.badge==='1' && t1.body.includes('1 個任務'), JSON.stringify(t1));
  await sendChatText('第二句話');
  const t2 = await ev(`(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim()`);
  record('desktop_chat_creates_second_task_badge2', t2==='2', `badge=${t2}`);
  await ev(`document.querySelector('[data-testid="task-card"]').click()`); await waitFor(`document.querySelector('[data-testid="panel-task"]')`, 5000); await sleep(250);
  const taskPanel = await ev(`(() => ({text:(document.querySelector('[data-testid="panel-task"]')?.innerText||'').replace(/\\s+/g,' ').trim(), count:document.querySelectorAll('[data-testid="task-item"]').length}))()`);
  record('desktop_task_panel_lists_tasks', taskPanel.count===2 && taskPanel.text.includes('整理昨天的檔案') && taskPanel.text.includes('第二句話') && taskPanel.text.includes('待處理'), JSON.stringify(taskPanel));
  await shot(`${PREFIX}-task-created-desktop.png`);
  await ev(`document.querySelector('[data-testid="panel-task"] .panel-close').click()`); await sleep(200);
  await send('Page.reload', {}); await waitFor(`document.querySelector('[data-testid="brand-pill"]')`, 15000); await sleep(500);
  const tasksReload = await ev(`(() => ({badge:(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim(), intro:Boolean(document.querySelector('[data-testid="intro-overlay"]'))}))()`);
  record('desktop_tasks_persist_reload', tasksReload.badge==='2' && !tasksReload.intro, JSON.stringify(tasksReload));

  // buy confirmation
  await ev(`document.querySelector('[data-testid="shop-btn"]').click()`); await waitFor(`document.querySelector('[data-testid="panel-shop"]')`, 5000); await sleep(300);
  await ev(`document.querySelector('[data-testid="buy-南瓜抱枕"]').click()`); await waitFor(`document.querySelector('[data-testid="confirm-dialog"]')`, 3000); await sleep(200);
  const buyDlg = await ev(`(() => { const d=document.querySelector('[data-testid="confirm-dialog"] .confirm-card')?.getBoundingClientRect(); const c=document.querySelector('.chat-bar')?.getBoundingClientRect(); return {open:Boolean(document.querySelector('[data-testid="confirm-dialog"]')), text:(document.querySelector('[data-testid="confirm-dialog"]')?.innerText||'').replace(/\\s+/g,' ').trim(), balance:(document.querySelector('[data-testid="shop-balance-value"]')?.textContent||'').trim(), overlap:Boolean(d&&c)&&Math.min(d.right,c.right)-Math.max(d.x,c.x)>0&&Math.min(d.bottom,c.bottom)-Math.max(d.y,c.y)>0, chatIn:Boolean(c)&&c.right<=innerWidth-8&&c.bottom<=innerHeight-12}; })()`);
  record('desktop_buy_opens_confirm_before_charge', buyDlg.open && buyDlg.balance==='1,280' && buyDlg.text.includes('南瓜抱枕') && buyDlg.text.includes('180') && !buyDlg.overlap && buyDlg.chatIn, JSON.stringify(buyDlg));
  await shot(`${PREFIX}-confirm-buy-desktop.png`);
  await ev(`document.querySelector('[data-testid="confirm-cancel"]').click()`); await sleep(200);
  const buyCancel = await ev(`(() => ({dialog:Boolean(document.querySelector('[data-testid="confirm-dialog"]')), balance:(document.querySelector('[data-testid="shop-balance-value"]')?.textContent||'').trim(), btn:(document.querySelector('[data-testid="buy-南瓜抱枕"]')?.textContent||'').trim()}))()`);
  record('desktop_buy_cancel_keeps_balance', !buyCancel.dialog && buyCancel.balance==='1,280' && buyCancel.btn.includes('購買'), JSON.stringify(buyCancel));
  await ev(`document.querySelector('[data-testid="buy-南瓜抱枕"]').click()`); await waitFor(`document.querySelector('[data-testid="confirm-dialog"]')`, 3000); await sleep(150);
  await ev(`document.querySelector('[data-testid="confirm-ok"]').click()`); await sleep(350);
  const buyOk = await ev(`(() => ({dialog:Boolean(document.querySelector('[data-testid="confirm-dialog"]')), balance:(document.querySelector('[data-testid="shop-balance-value"]')?.textContent||'').trim(), feedback:(document.querySelector('[data-testid="shop-feedback"]')?.textContent||'').trim(), btn:(document.querySelector('[data-testid="buy-南瓜抱枕"]')?.textContent||'').trim(), disabled:Boolean(document.querySelector('[data-testid="buy-南瓜抱枕"]')?.disabled)}))()`);
  record('desktop_buy_confirm_charges_and_feedback', !buyOk.dialog && buyOk.balance==='1,100' && buyOk.feedback.includes('已購買') && buyOk.feedback.includes('南瓜抱枕') && buyOk.btn.includes('已購買') && buyOk.disabled, JSON.stringify(buyOk));
  await ev(`document.querySelector('[data-testid="panel-shop"] .panel-close').click()`); await sleep(200);

  // delete confirmation
  await ev(`document.querySelector('[data-testid="settings-btn"]').click()`); await waitFor(`document.querySelector('[data-testid="panel-settings"]')`, 5000); await sleep(250);
  await ev(`document.querySelector('[data-testid="setting-delete"]').click()`); await waitFor(`document.querySelector('[data-testid="confirm-dialog"]')`, 3000); await sleep(200);
  const delDlg = await ev(`(() => ({open:Boolean(document.querySelector('[data-testid="confirm-dialog"]')), text:(document.querySelector('[data-testid="confirm-dialog"]')?.innerText||'').replace(/\\s+/g,' ').trim(), msgs:document.querySelectorAll('.chat-msg').length, badge:(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim(), history:(localStorage.getItem('kw_stage1_chat_history_v1')||'').length}))()`);
  record('desktop_delete_opens_confirm_before_clear', delDlg.open && delDlg.text.includes('刪除') && delDlg.msgs>0 && delDlg.badge==='2' && delDlg.history>0, JSON.stringify(delDlg));
  await shot(`${PREFIX}-confirm-delete-desktop.png`);
  await ev(`document.querySelector('[data-testid="confirm-cancel"]').click()`); await sleep(200);
  const delCancel = await ev(`(() => ({dialog:Boolean(document.querySelector('[data-testid="confirm-dialog"]')), msgs:document.querySelectorAll('.chat-msg').length, badge:(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim()}))()`);
  record('desktop_delete_cancel_keeps_data', !delCancel.dialog && delCancel.msgs>0 && delCancel.badge==='2', JSON.stringify(delCancel));
  await ev(`document.querySelector('[data-testid="setting-delete"]').click()`); await waitFor(`document.querySelector('[data-testid="confirm-dialog"]')`, 3000); await sleep(150);
  await ev(`document.querySelector('[data-testid="confirm-ok"]').click()`); await sleep(350);
  const delOk = await ev(`(() => ({dialog:Boolean(document.querySelector('[data-testid="confirm-dialog"]')), msgs:document.querySelectorAll('.chat-msg').length, badge:(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim(), feedback:(document.querySelector('[data-testid="settings-feedback"]')?.textContent||'').trim(), history:(localStorage.getItem('kw_stage1_chat_history_v1')||''), tasks:(localStorage.getItem('kw_stage1_tasks_v1')||'')}))()`);
  record('desktop_delete_confirm_clears_history_tasks', !delOk.dialog && delOk.msgs===0 && delOk.badge==='0' && delOk.feedback.includes('已清除') && delOk.history==='[]' && delOk.tasks==='[]', JSON.stringify(delOk));
  await ev(`document.querySelector('[data-testid="panel-settings"] .panel-close').click()`); await sleep(200);

  // replay overlay (no forbidden text, chat visible)
  await ev(`document.querySelector('[data-testid="replay-btn"]').click()`); await waitFor(`document.querySelector('[data-testid="intro-overlay"]')`, 3000); await sleep(250);
  const replay = await ev(`(() => { const o=document.querySelector('[data-testid="intro-overlay"]'); const card=o?.querySelector('.intro-card')?.getBoundingClientRect(); const c=document.querySelector('.chat-bar')?.getBoundingClientRect(); const body=(document.body.innerText||'')+' '+(document.body.textContent||''); return {open:Boolean(o), exact:(o?.innerText||'').includes(${JSON.stringify(INTRO_ELF_LINE)}), noReplay:!body.includes('正在重看短劇'), overlap:Boolean(card&&c)&&Math.min(card.right,c.right)-Math.max(card.x,c.x)>0&&Math.min(card.bottom,c.bottom)-Math.max(card.y,c.y)>0, chatIn:Boolean(c)&&c.right<=innerWidth-8&&c.bottom<=innerHeight-12, btn:(document.querySelector('[data-testid="intro-done"]')?.textContent||'').trim()}; })()`);
  record('desktop_replay_no_forbidden_text_with_chat_visible', replay.open && replay.exact && replay.noReplay && !replay.overlap && replay.chatIn && replay.btn.includes('看完了'), JSON.stringify(replay));
  await shot(`${PREFIX}-replay-desktop.png`);
  await ev(`document.querySelector('[data-testid="intro-done"]').click()`); await sleep(300);

  // ---------- Mobile 390x844 ----------
  await openViewport(390, 844, true);
  await checkIntroLayout('mobile', { waitMs: 3500, shot: `${PREFIX}-intro-mobile.png` });
  await checkBrandHead('mobile', 26);
  await shot(`${PREFIX}-brand-head-mobile.png`);
  await checkAudioPlays('mobile', '[data-testid="intro-done"]');
  await shot(`${PREFIX}-mobile.png`);
  // mobile layout & chat bar safe
  const ml = await ev(`(() => { const pill=document.querySelector('[data-testid="brand-pill"]')?.getBoundingClientRect(); const first=document.querySelector('.top-round')?.getBoundingClientRect(); const bar=document.querySelector('.chat-bar')?.getBoundingClientRect(); const scene=document.querySelector('[data-testid="scene-tabs"]')?.getBoundingClientRect(); return {brandRight:pill?.right, firstBtn:first?.x, bar:{x:bar?.x,right:bar?.right,bottom:bar?.bottom,y:bar?.y}, sceneBottom:scene?.bottom, W:innerWidth,H:innerHeight, overflow:document.documentElement.scrollWidth<=innerWidth+1}; })()`);
  record('mobile_layout_brand_gap_chat_safe', ml.brandRight<=ml.firstBtn-4 && ml.bar.x>=8 && ml.bar.right<=ml.W-8 && ml.bar.bottom<=ml.H-12 && ml.bar.y>=ml.sceneBottom+15 && ml.overflow, JSON.stringify(ml));
  await sendChatText('手機任務');
  const mt = await ev(`(() => ({badge:(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim(), body:document.querySelector('[data-testid="task-card"] .card-body')?.textContent||''}))()`);
  record('mobile_chat_creates_task', mt.badge==='1' && mt.body.includes('1 個任務'), JSON.stringify(mt));
  await ev(`document.querySelector('[data-testid="task-card"]').click()`); await waitFor(`document.querySelector('[data-testid="panel-task"]')`, 4000); await sleep(200);
  const mTask = await ev(`(() => ({text:(document.querySelector('[data-testid="panel-task"]')?.innerText||'').replace(/\\s+/g,' ').trim(), chatIn:document.querySelector('.chat-bar')?.getBoundingClientRect().bottom<=innerHeight-12}))()`);
  record('mobile_task_panel_lists_task_with_chat_visible', mTask.text.includes('手機任務') && mTask.text.includes('待處理') && mTask.chatIn, JSON.stringify(mTask));
  await shot(`${PREFIX}-task-created-mobile.png`);
  await ev(`document.querySelector('[data-testid="panel-task"] .panel-close').click()`); await sleep(200);
  // mobile buy confirm + chat visible
  await ev(`document.querySelector('[data-testid="shop-btn"]').click()`); await waitFor(`document.querySelector('[data-testid="panel-shop"]')`, 4000); await sleep(300);
  await ev(`document.querySelector('[data-testid="buy-南瓜抱枕"]').click()`); await waitFor(`document.querySelector('[data-testid="confirm-dialog"]')`, 3000); await sleep(200);
  const mBuy = await ev(`(() => { const d=document.querySelector('[data-testid="confirm-dialog"] .confirm-card')?.getBoundingClientRect(); const c=document.querySelector('.chat-bar')?.getBoundingClientRect(); return {open:Boolean(document.querySelector('[data-testid="confirm-dialog"]')), balance:(document.querySelector('[data-testid="shop-balance-value"]')?.textContent||'').trim(), overlap:Boolean(d&&c)&&Math.min(d.right,c.right)-Math.max(d.x,c.x)>0&&Math.min(d.bottom,c.bottom)-Math.max(d.y,c.y)>0, chatIn:Boolean(c)&&c.right<=innerWidth-8&&c.bottom<=innerHeight-12}; })()`);
  record('mobile_buy_confirm_visible_with_chat', mBuy.open && mBuy.balance==='1,280' && !mBuy.overlap && mBuy.chatIn, JSON.stringify(mBuy));
  await shot(`${PREFIX}-confirm-buy-mobile.png`);
  await ev(`document.querySelector('[data-testid="confirm-cancel"]').click()`); await sleep(200);
  await ev(`document.querySelector('[data-testid="panel-shop"] .panel-close').click()`); await sleep(200);
  await send('Page.reload', {}); await waitFor(`document.querySelector('[data-testid="brand-pill"]')`, 15000); await sleep(500);
  const mReload = await ev(`(() => ({badge:(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim(), intro:Boolean(document.querySelector('[data-testid="intro-overlay"]')), music:document.querySelector('main')?.getAttribute('data-music'), dbg:window.__kwBgmDebug?.()||null}))()`);
  record('mobile_reload_tasks_persist_default_on_paused', mReload.badge==='1' && !mReload.intro && mReload.music==='on' && Boolean(mReload.dbg) && mReload.dbg.paused===true, JSON.stringify(mReload));
  await realClick('[data-testid="chat-input"]'); await sleep(500);
  const mPlay = await audioState(); bgmRuntime.push({ phase: 'mobile_reload_chat_gesture', ...mPlay.dbg });
  record('mobile_reload_chat_gesture_plays_audio', Boolean(mPlay.dbg) && mPlay.dbg.paused===false && mPlay.dbg.currentTime>0.1, JSON.stringify(mPlay.dbg));

  // ---------- Responsive layout regression ----------
  const respViewports = [[320,568,true],[360,640,true],[390,844,true],[412,915,true],[768,1024,false],[1024,768,false],[1280,720,false],[1440,900,false]];
  for (const [w, h, mob] of respViewports) {
    const tag = `r${w}x${h}`;
    await openViewport(w, h, mob, { skipIntro: true });
    const L = await ev(`(() => { const rect=(sel)=>{const el=document.querySelector(sel); if(!el) return null; const r=el.getBoundingClientRect(); return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height};}; const pill=rect('[data-testid="brand-pill"]'), btn=document.querySelector('.top-round')?.getBoundingClientRect(); const img=document.querySelector('[data-testid="brand-avatar"]'); return {W:innerWidth,H:innerHeight,scrollW:document.documentElement.scrollWidth,brand:rect('[data-testid="brand-pill"]'),firstBtn:btn?{x:btn.x,right:btn.right,w:btn.width,h:btn.height}:null,rounds:[...document.querySelectorAll('.top-round')].map(e=>{const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height};}),task:rect('[data-testid="task-card"]'),shelf:rect('[data-testid="shelf-card"]'),scene:rect('[data-testid="scene-tabs"]'),chat:rect('.chat-bar'),sprite:rect('[data-testid="sprite"]'),bubble:rect('[data-testid="bubble-main"]'),avatarSrc:img?.getAttribute('src')||'',avatarLoaded:Boolean(img?.complete&&img?.naturalWidth>0),avatarW:img?.parentElement?.getBoundingClientRect().width||0,avatarRadius:img?getComputedStyle(img.parentElement).borderRadius:''}; })()`);
    const minHead = w >= 768 ? 52 : w >= 381 ? 26 : w >= 341 ? 30 : 24;
    const brandOk = L.brand && L.firstBtn && L.brand.right <= L.firstBtn.x - 4 && L.avatarSrc.includes('assets/elves/elf-head-brand.webp') && L.avatarLoaded && L.avatarW >= minHead && L.avatarRadius === '0px' && !overlaps(L.brand, L.sprite) && !overlaps(L.brand, L.bubble);
    const roundsIn = L.rounds.length === 6 && L.rounds.every((r) => r.w >= 44 && r.h >= 44 && r.x >= -1 && r.right <= w + 1 && r.bottom <= h + 1) && L.rounds.slice(1).every((r, i) => !overlaps(r, L.rounds[i]));
    record(`${tag}_brand_head_buttons_layout`, Boolean(brandOk && roundsIn && L.scrollW <= w + 1), JSON.stringify({ brandRight: L.brand?.right, first: L.firstBtn?.x, avatarW: L.avatarW }));
    const cardsIn = L.task && L.shelf && L.task.x >= 4 && L.task.right <= w - 4 && L.shelf.x >= 4 && L.shelf.right <= w - 4 && L.task.bottom <= h - 4 && L.shelf.bottom <= h - 4;
    const noOv = !overlaps(L.task, L.scene) && !overlaps(L.shelf, L.scene) && !overlaps(L.task, L.chat) && !overlaps(L.shelf, L.chat);
    record(`${tag}_cards_and_chat_layout`, Boolean(cardsIn && noOv), JSON.stringify({ task: L.task, shelf: L.shelf }));
    if (w <= 767) {
      const chatOk = L.chat.x >= 8 && L.chat.right <= w - 8 && L.chat.bottom <= h - 12 && L.chat.bottom >= h - 40 && L.chat.h >= 54 && L.chat.y - L.scene.bottom >= 16;
      record(`${tag}_mobile_chat_safe_spacing`, chatOk, JSON.stringify(L.chat));
    }
    record(`${tag}_console_http_ext_zero`, consoleErrors.length === 0 && httpErrors.length === 0 && externalRequests.length === 0, `console=${consoleErrors.length} http=${httpErrors.length} ext=${externalRequests.length}`);
  }
  // static already; runtime log and compare
  const bgmLog = ['=== 第十六階段背景音樂執行期實測 evidence/stage16-bgm-runtime.txt ===', `time=${new Date().toISOString()}`, ...bgmRuntime.map((m, i) => `#${i + 1} ` + JSON.stringify(m))].join('\n') + '\n';
  writeFileSync(path.join(EVID, 'stage16-bgm-runtime.txt'), bgmLog);
  const compare = spawnSync('python3', [path.join(ROOT, 'scripts', 'stage16-make-compare.py'), PREFIX], { encoding: 'utf8' });
  record('compare_images_generated', compare.status === 0 && existsSync(path.join(SHOT, `${PREFIX}-compare-desktop.png`)) && existsSync(path.join(SHOT, `${PREFIX}-compare-mobile.png`)), (compare.stdout || compare.stderr || '').trim().slice(0, 150));

  ws.close(); const failed = results.filter((r) => !r.ok); const pass = failed.length === 0;
  report.results = results; report.pass = pass; report.failed = failed;
  writeFileSync(path.join(EVID, AUDIT_NAME), JSON.stringify(report, null, 2));
  console.log(`\n=== STAGE16 UI AUDIT ${pass ? 'PASS' : 'FAIL'} (${results.length - failed.length}/${results.length}) ===`);
  if (failed.length) console.log(failed.map((f) => ` - ${f.name}: ${f.detail}`).join('\n'));
  process.exitCode = pass ? 0 : 1;
} catch (e) { console.error('S16_AUDIT_ERR', e.stack || e); process.exitCode = 1; }
finally { try { process.kill(-child.pid, 'SIGKILL'); } catch {} setTimeout(() => process.exit(process.exitCode || 0), 300); }
