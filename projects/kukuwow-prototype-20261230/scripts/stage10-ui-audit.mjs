#!/usr/bin/env node
/** 第九階段：最上層 UI 版面／互動／面板內容稽核與截圖（Chrome headless CDP；桌機 1440x900＋手機 390x844）。 */
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.UI_BASE || 'http://127.0.0.1:8940/';
const PORT = Number(process.env.UI_CDP_PORT || 9398);
const SHOT = path.join(ROOT, 'screenshots');
const EVID = path.join(ROOT, 'evidence');
const PREFIX = process.env.UI_PREFIX || 'stage10';
const AUDIT_NAME = process.env.UI_AUDIT_NAME || 'stage10-ui-audit.json';
const BASE_ORIGIN = new URL(BASE).origin;
mkdirSync(SHOT, { recursive: true });
mkdirSync(EVID, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
function record(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '') });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`);
}

const visibleLabel = (l, expected) => Boolean(l) && (l.text || '').includes(expected) && l.w > 0 && l.h > 0 && l.clientRects > 0 && l.display !== 'none' && l.visibility !== 'hidden' && l.opacity !== '0' && !(l.position === 'absolute' && l.w <= 1 && l.h <= 1);
const overlaps = (a, b) => Boolean(a && b) && Math.min(a.right, b.right) - Math.max(a.x, b.x) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 0;

const child = spawn('/usr/bin/google-chrome', [
  '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio',
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${PORT}`,
  `--user-data-dir=/tmp/opencode/s9-chrome-${process.pid}-${Date.now()}`,
  '--window-size=1440,900', 'about:blank',
], { stdio: 'ignore', detached: true });

try {
  let wsUrl;
  for (let i = 0; i < 100; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) { wsUrl = page.webSocketDebuggerUrl; break; }
    } catch { /* retry */ }
    await sleep(150);
  }
  if (!wsUrl) throw new Error('CDP failed');
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  let id = 0;
  const pending = new Map();
  let consoleErrors = [];
  let httpErrors = [];
  let externalRequests = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data.toString());
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      m.error ? reject(new Error(m.error.message)) : resolve(m.result);
    } else if (m.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(m.params.exceptionDetails?.text || 'exc');
    } else if (m.method === 'Network.responseReceived') {
      const u = m.params.response.url;
      if (m.params.response.status >= 400 && u.startsWith(BASE_ORIGIN)) httpErrors.push(`${m.params.response.status} ${u}`);
    } else if (m.method === 'Network.requestWillBeSent') {
      const u = m.params.request.url;
      if (/^https?:/i.test(u) && !u.startsWith(BASE_ORIGIN)) externalRequests.push(u);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const i = ++id;
    pending.set(i, { resolve, reject });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const ev = async (expression, awaitPromise = false) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise, userGesture: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  const waitFor = async (expr, timeout = 15000) => {
    const t = Date.now();
    while (Date.now() - t < timeout) {
      if (await ev(`Boolean(${expr})`).catch(() => false)) return true;
      await sleep(100);
    }
    return false;
  };
  const shot = async (name) => {
    const { data } = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    writeFileSync(path.join(SHOT, name), Buffer.from(data, 'base64'));
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');

  const REQUIRED_PANELS = {
    shop: ['商店', '用星星幣把小窩佈置得更溫馨', '全部', '家具', '裝飾', '燈具', '寵物', '特效', '暖黃吊燈', '300', '龜背芋盆栽', '200', '南瓜抱枕', '180', '風景掛畫', '250', '貓咪窩墊', '350', '波斯地毯', '400', '購買', '1,280', '星星幣不足'],
    settings: ['設定', '調整遊玩體驗與帳號相關設定', 'AI 帳號連結', '連結帳號，同步你的對話與收藏紀錄', '未連結', '語言', '介面顯示語言', '繁體中文', '音量', '調整音樂與音效大小', '70%', '通知', '開啟以接收任務與晚餐提醒', '備份匯出', '將資料匯出為檔案備份', '刪除資料', '清除所有紀錄，無法復原', '關閉', '酷酷窩 v1.0.2'],
    help: ['我會什麼', '我是你的小幫手，試著這樣跟我說話吧～', '聽你說話', '說出你想做的事，我會認真聽著', '整理內容', '幫你整理檔案、筆記與想法', '提醒與任務', '記住時間，幫你完成今日任務', '幫你找資料', '查詢資訊、找找靈感與做法', '陪你聊天', '想聊聊、想放鬆，我都在這裡', '照顧小窩', '一起把「酷酷窩」變得更溫暖', '客廳可以換個新氛圍嗎？'],
    engineer: ['工程師模式', '模型調度・指令除錯', 'GPT-4o', '剩餘額度 82%', '可派發', 'Claude Sonnet', '剩餘額度 65%', '閒置', 'Gemini 2.5 Pro', '剩餘額度 40%', '調用中', '本地小模型', '剩餘額度 100%', '備用', '派發狀態', '已連線・優先 GPT-4o', '延遲 320ms・佇列 0・自動切換 已開啟', '預估成本 NT$ 0.012 / 次', '本次已用 1,240 tokens', '輸入指令，例如：整理昨天的檔案', '允許工具調用', '自動重試', '執行日誌', '今天 14:32', '系統就緒，等待指令', '收到指令：整理昨天的檔案', '已派發至 GPT-4o，開始處理中…', '完成・用時 1.8s・消耗 320 tokens'],
  };
  const PANEL_BTN = { shop: 'shop-btn', settings: 'settings-btn', help: 'help-btn', engineer: 'engineer-btn' };
  async function checkSettingsRows(scope) {
    const info = await ev(`(() => {
      const panel = document.querySelector('[data-testid="panel-settings"]');
      if (!panel) return { ok:false, reason:'missing' };
      const cards = [...panel.querySelectorAll('.setting-card')];
      const rows = cards.map((card) => {
        const cs = getComputedStyle(card);
        const c0 = card.children[0], c1 = card.children[1];
        if (!c0 || !c1) return { ok:false, reason:'children' };
        const a = c0.getBoundingClientRect(), b = c1.getBoundingClientRect();
        const cr = card.getBoundingClientRect();
        const gap = b.x - a.right;
        const dy = Math.abs((a.y + a.height / 2) - (b.y + b.height / 2));
        const ok = cs.flexDirection === 'row' && gap >= -2 && dy <= 24 && b.x + b.width <= cr.right + 1 && b.x + b.width <= innerWidth + 1 && b.x >= cr.x - 1;
        return { ok, dir: cs.flexDirection, gap: +gap.toFixed(1), dy: +dy.toFixed(1) };
      });
      const body = panel.querySelector('.panel-body');
      const pr = panel.getBoundingClientRect();
      const noOverflow = pr.right <= innerWidth + 1 && (body ? body.scrollWidth <= body.clientWidth + 1 : true) && document.documentElement.scrollWidth <= innerWidth + 1;
      return { ok: cards.length === 6 && rows.every((r) => r.ok) && noOverflow, count: cards.length, rows, noOverflow };
    })()`);
    record(`${scope}_settings_rows_left_right`, Boolean(info.ok), JSON.stringify(info).slice(0, 420));
  }

  async function openViewport(width, height, mobile) {
    consoleErrors = [];
    httpErrors.length = 0;
    externalRequests.length = 0;
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile, screenWidth: width, screenHeight: height });
    if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await send('Page.navigate', { url: BASE });
    await waitFor(`document.querySelector('[data-testid="brand-pill"]') && document.querySelectorAll('.top-round').length===6`, 15000);
    await sleep(700);
  }

  const layoutExpr = `(() => {
    const W = window.innerWidth, H = window.innerHeight;
    const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { x:r.x, y:r.y, w:r.width, h:r.height, right:r.right, bottom:r.bottom, text:(el.textContent||'').replace(/\\s+/g,' ').trim().slice(0,120) }; };
    const rects = (sel) => [...document.querySelectorAll(sel)].map(el => { const r = el.getBoundingClientRect(); return { x:r.x, y:r.y, w:r.width, h:r.height, right:r.right, bottom:r.bottom, text:(el.textContent||'').replace(/\\s+/g,' ').trim().slice(0,80) }; });
    return {
      W, H, scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight,
      lang: document.documentElement.lang, title: document.title,
      brand: rect('[data-testid="brand-pill"]'),
      rounds: rects('.top-round'),
      task: rect('[data-testid="task-card"]'),
      shelf: rect('[data-testid="shelf-card"]'),
      scene: rect('[data-testid="scene-tabs"]'),
      chat: rect('.chat-bar'),
      chatInput: rect('[data-testid="chat-input"]'),
      send: rect('[data-testid="send-btn"]'),
      taskBadge: rect('[data-testid="task-badge"]'),
      shelfBadge: rect('[data-testid="shelf-badge"]'),
      taskLabel: (() => { const el=document.querySelector('[data-testid="task-label"]'); if(!el) return null; const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return {text:(el.textContent||'').trim(), x:r.x, y:r.y, w:r.width, h:r.height, display:cs.display, visibility:cs.visibility, opacity:cs.opacity, clip:cs.clip, overflow:cs.overflow, position:cs.position, clientRects:el.getClientRects().length}; })(),
      shelfLabel: (() => { const el=document.querySelector('[data-testid="shelf-label"]'); if(!el) return null; const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return {text:(el.textContent||'').trim(), x:r.x, y:r.y, w:r.width, h:r.height, display:cs.display, visibility:cs.visibility, opacity:cs.opacity, clip:cs.clip, overflow:cs.overflow, position:cs.position, clientRects:el.getClientRects().length}; })(),
      bubbleMain: rect('[data-testid="bubble-main"]'),
      bubbleSub: rect('[data-testid="bubble-sub"]'),
      sprite: rect('[data-testid="sprite"]'),
      text: (document.body.innerText||'').replace(/\\s+/g,' ').trim(),
      allText: (document.body.textContent||'').replace(/\\s+/g,' ').trim(),
      inputPlaceholder: document.querySelector('[data-testid="chat-input"]')?.getAttribute('placeholder') || '',
      engineerBtnText: document.querySelector('[data-testid="engineer-btn"]')?.textContent || '',
      hasGear: Boolean(document.querySelector('[data-testid="settings-btn"] [data-icon="gear"]')),
      roundLabels: [...document.querySelectorAll('.top-round')].map(el => (el.textContent||'').replace(/\\s+/g,' ').trim()),
      extImgs: [...document.querySelectorAll('img')].filter(i => /^https?:/i.test(i.src) && !i.src.startsWith(location.origin)).map(i => i.src),
    };
  })()`;

  const report = { base: BASE, time: new Date().toISOString(), desktop: {}, mobile: {}, panels: {} };

  // ---------- Desktop ----------
  await openViewport(1440, 900, false);
  await shot(`${PREFIX}-desktop.png`);
  const d = await ev(layoutExpr);
  report.desktop = d;
  record('desktop_lang_zh_hant', (d.lang || '').toLowerCase().includes('zh-hant'), d.lang);
  record('desktop_top_buttons_count_6', d.rounds.length === 6, `count=${d.rounds.length}`);
  const labelKeys = ['開啟聲音', '重看短劇', '幫助', '商店', '工程師', '設定'];
  record('desktop_top_buttons_labels_order', labelKeys.every((k, i) => (d.roundLabels[i] || '').includes(k)), d.roundLabels.join('|'));
  record('desktop_engineer_icon_text', d.engineerBtnText.includes('</>'), d.engineerBtnText.trim());
  record('desktop_settings_gear_svg', d.hasGear, String(d.hasGear));
  record('desktop_brand_shelf_task_present', Boolean(d.brand && d.shelf && d.task), `brand=${!!d.brand} shelf=${!!d.shelf} task=${!!d.task}`);
  record('desktop_badges_zero', (d.taskBadge?.text || '') === '0' && (d.shelfBadge?.text || '') === '0', `task=${d.taskBadge?.text} shelf=${d.shelfBadge?.text}`);
  record('desktop_required_texts', ['酷酷窩', '動畫小樣原型', '今日任務', '還沒有任務，說一句話交給我', '整理全部', '成品架', '完成的作品放在這裡', '點選成品', '傍晚、準備晚餐、聊聊天', '在一起第1天', '換你說一句話，我在聽。', '正在聽你說'].every((s) => (d.text || '').includes(s)), 'check-all');
  record('desktop_input_placeholder', d.inputPlaceholder === '說一句話，例如：幫我整理昨天的檔案', d.inputPlaceholder);
  record('desktop_no_horizontal_overflow', d.scrollW <= d.W + 1, `scrollW=${d.scrollW} W=${d.W}`);
  record('desktop_no_external_images', (d.extImgs || []).length === 0, JSON.stringify(d.extImgs || []));
  record('desktop_task_shelf_text_labels_visible', visibleLabel(d.taskLabel, '今日任務') && visibleLabel(d.shelfLabel, '成品架'), `task=${JSON.stringify(d.taskLabel)} shelf=${JSON.stringify(d.shelfLabel)}`);
  const dSceneChatGap = d.chat && d.scene ? d.chat.y - (d.scene.y + d.scene.h) : -999;
  record('desktop_scene_chat_gap_ge_16', dSceneChatGap >= 16, `gap=${dSceneChatGap.toFixed(1)}`);
  const dShelfChatGap = d.chat && d.shelf ? d.chat.y - (d.shelf.y + d.shelf.h) : -999;
  record('desktop_shelf_chat_gap_ge_24', dShelfChatGap >= 24, `gap=${dShelfChatGap.toFixed(1)}`);
  record('desktop_bottom_cards_no_overlap', !overlaps(d.shelf, d.chat) && !overlaps(d.shelf, d.scene) && !overlaps(d.task, d.chat) && !overlaps(d.scene, d.chat) && d.shelf.y + d.shelf.h <= d.H + 1 && d.scene.y + d.scene.h <= d.H + 1, `shelfChat=${overlaps(d.shelf, d.chat)} shelfScene=${overlaps(d.shelf, d.scene)} taskChat=${overlaps(d.task, d.chat)} sceneChat=${overlaps(d.scene, d.chat)}`);
  record('desktop_brand_top_left', d.brand && d.brand.y < d.H * 0.06 && d.brand.x < d.W * 0.04, d.brand ? `x=${d.brand.x.toFixed(1)} y=${d.brand.y.toFixed(1)}` : 'missing');
  record('desktop_buttons_top_right', d.rounds.length === 6 && d.rounds.every((r) => r.y < d.H * 0.12 && r.x + r.w > d.W * 0.55 && r.right <= d.W + 1), d.rounds.map((r) => `${r.x.toFixed(0)},${r.y.toFixed(0)}`).join(' '));
  record('desktop_task_card_right', d.task && d.task.x > d.W * 0.65 && d.task.y > d.H * 0.08 && d.task.y < d.H * 0.35 && d.task.w > 150, d.task ? JSON.stringify(d.task) : 'missing');
  record('desktop_shelf_card_bottom_left', d.shelf && d.shelf.x < d.W * 0.08 && d.shelf.y + d.shelf.h > d.H * 0.85, d.shelf ? `x=${d.shelf.x.toFixed(0)} bottom=${(d.shelf.y + d.shelf.h).toFixed(0)}` : 'missing');
  const dCenter = (d.scene ? d.scene.x + d.scene.w / 2 : -1) / d.W;
  record('desktop_scene_centered_above_input', d.scene && Math.abs(dCenter - 0.5) <= 0.05 && d.scene.y > d.H * 0.75 && d.scene.y + d.scene.h <= d.chat.y + 2, `center=${dCenter.toFixed(3)} y=${d.scene?.y.toFixed(0)} chatY=${d.chat?.y.toFixed(0)}`);
  const dChatCenter = (d.chat ? d.chat.x + d.chat.w / 2 : -1) / d.W;
  record('desktop_chat_centered_bottom', d.chat && Math.abs(dChatCenter - 0.5) <= 0.05 && d.chat.y + d.chat.h > d.H * 0.94 && d.chat.w >= d.W * 0.42 && d.chat.w <= d.W * 0.60, `center=${dChatCenter.toFixed(3)} w=${d.chat?.w.toFixed(0)} bottom=${(d.chat?.y + d.chat?.h).toFixed(0)}`);
  record('desktop_console_http_errors_zero', consoleErrors.length === 0 && httpErrors.length === 0, `console=${consoleErrors.length} http=${httpErrors.length}`);
  record('desktop_no_external_requests', externalRequests.length === 0, JSON.stringify(externalRequests.slice(0, 3)));

  // interactions desktop
  await ev(`document.querySelector('[data-testid="sound-btn"]').click()`);
  await sleep(150);
  const mutedText = await ev(`document.querySelector('[data-testid="sound-btn"]').textContent`);
  record('interaction_sound_toggle', mutedText.includes('已靜音'), mutedText.trim());
  await ev(`document.querySelector('[data-testid="sound-btn"]').click()`);
  await ev(`document.querySelector('[data-testid="replay-btn"]').click()`);
  await sleep(200);
  record('interaction_replay_feedback', await ev(`document.body.innerText.includes('正在重看短劇')`), 'replay feedback');
  await ev(`document.querySelector('[data-testid="scene-tabs"]').click()`);
  await sleep(200);
  const sceneMenu = await ev(`Boolean(document.querySelector('[data-testid="scene-tab-臥室"]'))`);
  await ev(`document.querySelector('[data-testid="scene-tab-臥室"]')?.click()`);
  await sleep(150);
  record('interaction_scene_tabs', sceneMenu && await ev(`document.querySelector('[data-testid="scene-tabs"]').getAttribute('aria-expanded')==='false'`), 'open/select/close');
  await ev(`(() => { const el=document.querySelector('[data-testid="chat-input"]'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el,'整理昨天的檔案'); el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await ev(`document.querySelector('[data-testid="send-btn"]').click()`);
  await sleep(300);
  record('interaction_chat_send', await ev(`document.body.innerText.includes('收到，我會幫你整理：整理昨天的檔案') && document.querySelector('[data-testid="chat-input"]').value===''`), 'local demo reply');
  const dReply = await ev(`(() => { const r=document.querySelector('.chat-reply'); if(!r) return null; const b=r.getBoundingClientRect(); const s=document.querySelector('[data-testid="scene-tabs"]').getBoundingClientRect(); const c=document.querySelector('.chat-bar').getBoundingClientRect(); const ov=(a,b)=>Math.min(a.right,b.right)-Math.max(a.x,b.x)>0 && Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>0; return {y:b.y,bottom:b.bottom,overlapScene:ov(b,s),overlapChat:ov(b,c)}; })()`);
  record('desktop_chat_reply_no_overlap', Boolean(dReply) && !dReply.overlapScene && !dReply.overlapChat, JSON.stringify(dReply));

  // Desktop panels
  for (const [name, btn] of Object.entries(PANEL_BTN)) {
    await ev(`document.querySelector('[data-testid="${btn}"]').click()`);
    await waitFor(`document.querySelector('[data-testid="panel-${name}"]')`, 5000);
    await sleep(350);
    const txt = await ev(`(() => { const p=document.querySelector('[data-testid="panel-${name}"]'); if(!p) return ''; return ((p.innerText||'') + ' ' + [...p.querySelectorAll('input,textarea')].map(i=>i.getAttribute('placeholder')||'').join(' ')).replace(/\\s+/g,' ').trim(); })()`);
    const info = await ev(`(() => { const p=document.querySelector('[data-testid="panel-${name}"]'); if(!p) return null; const r=p.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,scrollW:document.documentElement.scrollWidth,W:innerWidth,H:innerHeight}; })()`);
    await shot(`${PREFIX}-${name}-desktop.png`);
    if (name === 'settings') await checkSettingsRows('desktop');
    const missing = REQUIRED_PANELS[name].filter((s) => !txt.includes(s));
    record(`desktop_panel_${name}_content`, missing.length === 0, missing.length ? `missing=${missing.join('|')}` : 'all-present');
    record(`desktop_panel_${name}_layout`, Boolean(info) && info.w <= info.W + 1 && info.x >= -1 && info.y >= -1 && info.bottom <= info.H + 1 && info.scrollW <= info.W + 1, info ? `w=${info.w.toFixed(0)} h=${info.h.toFixed(0)} y=${info.y.toFixed(0)}` : 'missing');
    await ev(`document.querySelector('[data-testid="panel-${name}"] .panel-close').click()`);
    await sleep(250);
    record(`desktop_panel_${name}_closes`, await ev(`!document.querySelector('[data-testid="panel-${name}"]')`), 'closed');
    report.panels[`desktop_${name}`] = { missing, info };
  }
  // task & shelf panels
  for (const [name, btn] of [['task', 'task-card'], ['shelf', 'shelf-card']]) {
    await ev(`document.querySelector('[data-testid="${btn}"]').click()`);
    await waitFor(`document.querySelector('[data-testid="panel-${name}"]')`, 5000);
    await sleep(200);
    const txt = await ev(`(document.querySelector('[data-testid="panel-${name}"]')?.innerText||'')`);
    record(`desktop_panel_${name}_opens`, name === 'task' ? txt.includes('今日任務') && txt.includes('還沒有任務') : txt.includes('成品架') && txt.includes('完成的作品放在這裡'), 'ok');
    await ev(`document.querySelector('[data-testid="panel-${name}"] .panel-close').click()`);
    await sleep(200);
  }
  // Esc closes panel
  await ev(`document.querySelector('[data-testid="shop-btn"]').click()`);
  await waitFor(`document.querySelector('[data-testid="panel-shop"]')`, 5000);
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
  await sleep(200);
  record('desktop_escape_closes_panel', await ev(`!document.querySelector('[data-testid="panel-shop"]')`), 'esc');
  record('desktop_end_console_http_zero', consoleErrors.length === 0 && httpErrors.length === 0 && externalRequests.length === 0, `console=${consoleErrors.length} http=${httpErrors.length} ext=${externalRequests.length}`);

  // ---------- Mobile ----------
  await openViewport(390, 844, true);
  await shot(`${PREFIX}-mobile.png`);
  const m = await ev(layoutExpr);
  report.mobile = m;
  record('mobile_top_buttons_count_6', m.rounds.length === 6, `count=${m.rounds.length}`);
  record('mobile_buttons_labels', labelKeys.every((k, i) => (m.roundLabels[i] || '').includes(k)), m.roundLabels.join('|'));
  record('mobile_engineer_icon_text', m.engineerBtnText.includes('</>'), m.engineerBtnText.trim());
  record('mobile_settings_gear_svg', m.hasGear, String(m.hasGear));
  record('mobile_badges_zero', (m.taskBadge?.text || '') === '0' && (m.shelfBadge?.text || '') === '0', `task=${m.taskBadge?.text} shelf=${m.shelfBadge?.text}`);
  record('mobile_required_texts', ['酷酷窩', '動畫小樣原型', '今日任務', '還沒有任務，說一句話交給我', '成品架', '完成的作品放在這裡', '傍晚、準備晚餐、聊聊天', '在一起第1天', '換你說一句話，我在聽。', '正在聽你說'].every((s) => (m.allText || '').includes(s)), 'check-all');
  record('mobile_input_placeholder', m.inputPlaceholder === '說一句話，例如：幫我整理昨天的檔案', m.inputPlaceholder);
  record('mobile_no_horizontal_overflow', m.scrollW <= m.W + 1, `scrollW=${m.scrollW} W=${m.W}`);
  record('mobile_no_external_images', (m.extImgs || []).length === 0, JSON.stringify(m.extImgs || []));
  record('mobile_task_shelf_text_labels_visible', visibleLabel(m.taskLabel, '今日任務') && visibleLabel(m.shelfLabel, '成品架'), `task=${JSON.stringify(m.taskLabel)} shelf=${JSON.stringify(m.shelfLabel)}`);
  const mSceneChatGap = m.chat && m.scene ? m.chat.y - (m.scene.y + m.scene.h) : -999;
  record('mobile_scene_chat_gap_ge_16', mSceneChatGap >= 16, `gap=${mSceneChatGap.toFixed(1)}`);
  const mShelfChatGap = m.chat && m.shelf ? m.chat.y - (m.shelf.y + m.shelf.h) : -999;
  record('mobile_shelf_chat_gap_ge_24', mShelfChatGap >= 24, `gap=${mShelfChatGap.toFixed(1)}`);
  record('mobile_bottom_cards_no_overlap', !overlaps(m.shelf, m.chat) && !overlaps(m.shelf, m.scene) && !overlaps(m.task, m.chat) && !overlaps(m.scene, m.chat) && m.shelf.y + m.shelf.h <= m.H + 1 && m.scene.y + m.scene.h <= m.H + 1 && m.shelf.y >= m.H * 0.5 && m.scene.y >= m.H * 0.5, `shelfChat=${overlaps(m.shelf, m.chat)} shelfScene=${overlaps(m.shelf, m.scene)} taskChat=${overlaps(m.task, m.chat)} sceneChat=${overlaps(m.scene, m.chat)}`);
  record('mobile_buttons_touch_and_in_view', m.rounds.length === 6 && m.rounds.every((r) => r.w >= 44 && r.h >= 44 && r.x >= -1 && r.right <= m.W + 1 && r.y >= -1 && r.bottom <= m.H + 1), m.rounds.map((r) => `${r.w.toFixed(0)}x${r.h.toFixed(0)}@${r.x.toFixed(0)}`).join(' '));
  const firstBtnLeft = m.rounds[0]?.x ?? 9999;
  record('mobile_brand_not_overlap_buttons', m.brand && m.brand.right <= firstBtnLeft + 1, `brandRight=${m.brand?.right.toFixed(1)} firstBtnLeft=${firstBtnLeft.toFixed(1)}`);
  record('mobile_cards_collapsed_icon', m.task && m.task.w <= 96 && m.shelf && m.shelf.w <= 96, `taskW=${m.task?.w} shelfW=${m.shelf?.w}`);
  record('mobile_task_card_right_side', m.task && m.task.x > m.W * 0.65 && m.task.y > m.H * 0.25 && m.task.y < m.H * 0.65, m.task ? `x=${m.task.x.toFixed(0)} y=${m.task.y.toFixed(0)}` : 'missing');
  record('mobile_shelf_card_bottom_left', m.shelf && m.shelf.x < m.W * 0.15 && m.shelf.y + m.shelf.h > m.H * 0.65, m.shelf ? `x=${m.shelf.x.toFixed(0)} bottom=${(m.shelf.y + m.shelf.h).toFixed(0)}` : 'missing');
  const mChatCenter = (m.chat ? m.chat.x + m.chat.w / 2 : -1) / m.W;
  record('mobile_chat_full_width_bottom', m.chat && m.chat.w >= m.W * 0.88 && Math.abs(mChatCenter - 0.5) <= 0.05 && m.chat.y + m.chat.h >= m.H * 0.94, `w=${m.chat?.w.toFixed(0)} bottom=${(m.chat?.y + m.chat?.h).toFixed(0)}`);
  record('mobile_scene_above_chat', m.scene && m.scene.y + m.scene.h <= m.chat.y + 2 && Math.abs(((m.scene.x + m.scene.w / 2) / m.W) - 0.5) <= 0.08, m.scene ? `sceneBottom=${(m.scene.y + m.scene.h).toFixed(0)} chatY=${m.chat?.y.toFixed(0)}` : 'missing');
  record('mobile_console_http_errors_zero', consoleErrors.length === 0 && httpErrors.length === 0, `console=${consoleErrors.length} http=${httpErrors.length}`);
  record('mobile_no_external_requests', externalRequests.length === 0, JSON.stringify(externalRequests.slice(0, 3)));
  record('mobile_sprite_and_bubbles_visible', Boolean(m.sprite && m.bubbleMain && m.bubbleSub) && m.sprite.x >= 0 && m.sprite.right <= m.W + 1 && m.bubbleMain.x >= 0 && m.bubbleMain.right <= m.W + 1, 'visible');
  await ev(`(() => { const el=document.querySelector('[data-testid="chat-input"]'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el,'測試間距'); el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await ev(`document.querySelector('[data-testid="send-btn"]').click()`);
  await sleep(300);
  const mReply = await ev(`(() => { const r=document.querySelector('.chat-reply'); if(!r) return null; const b=r.getBoundingClientRect(); const s=document.querySelector('[data-testid="scene-tabs"]').getBoundingClientRect(); const c=document.querySelector('.chat-bar').getBoundingClientRect(); const ov=(a,b)=>Math.min(a.right,b.right)-Math.max(a.x,b.x)>0 && Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>0; return {y:b.y,bottom:b.bottom,overlapScene:ov(b,s),overlapChat:ov(b,c)}; })()`);
  record('mobile_chat_reply_no_overlap', Boolean(mReply) && !mReply.overlapScene && !mReply.overlapChat, JSON.stringify(mReply));

  for (const [name, btn] of Object.entries(PANEL_BTN)) {
    await ev(`document.querySelector('[data-testid="${btn}"]').click()`);
    await waitFor(`document.querySelector('[data-testid="panel-${name}"]')`, 5000);
    await sleep(350);
    const txt = await ev(`(() => { const p=document.querySelector('[data-testid="panel-${name}"]'); if(!p) return ''; return ((p.innerText||'') + ' ' + [...p.querySelectorAll('input,textarea')].map(i=>i.getAttribute('placeholder')||'').join(' ')).replace(/\\s+/g,' ').trim(); })()`);
    const info = await ev(`(() => { const p=document.querySelector('[data-testid="panel-${name}"]'); if(!p) return null; const r=p.getBoundingClientRect(); const b=p.querySelector('.panel-body'); return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,scrollW:document.documentElement.scrollWidth,W:innerWidth,H:innerHeight,bodyScrollW:b?b.scrollWidth:0,bodyClientW:b?b.clientWidth:0}; })()`);
    await shot(`${PREFIX}-${name}-mobile.png`);
    if (name === 'settings') await checkSettingsRows('mobile');
    const missing = REQUIRED_PANELS[name].filter((s) => !txt.includes(s));
    record(`mobile_panel_${name}_content`, missing.length === 0, missing.length ? `missing=${missing.join('|')}` : 'all-present');
    record(`mobile_panel_${name}_bottom_sheet_no_overflow`, Boolean(info) && info.w <= info.W + 1 && info.x >= -1 && info.bottom <= info.H + 1 && info.scrollW <= info.W + 1 && info.bodyScrollW <= info.bodyClientW + 1, info ? `w=${info.w.toFixed(0)} h=${info.h.toFixed(0)} bodyScroll=${info.bodyScrollW}/${info.bodyClientW}` : 'missing');
    await ev(`document.querySelector('[data-testid="panel-${name}"] .panel-close').click()`);
    await sleep(250);
    record(`mobile_panel_${name}_closes`, await ev(`!document.querySelector('[data-testid="panel-${name}"]')`), 'closed');
    report.panels[`mobile_${name}`] = { missing, info };
  }
  record('mobile_end_console_http_zero', consoleErrors.length === 0 && httpErrors.length === 0 && externalRequests.length === 0, `console=${consoleErrors.length} http=${httpErrors.length} ext=${externalRequests.length}`);

  // compare images with reference layout sheets
  const compare = spawnSync('python3', [path.join(ROOT, 'scripts', 'stage10-make-compare.py'), PREFIX], { encoding: 'utf8' });
  record('compare_images_generated', compare.status === 0 && existsSync(path.join(SHOT, `${PREFIX}-compare-desktop.png`)) && existsSync(path.join(SHOT, `${PREFIX}-compare-mobile.png`)), (compare.stdout || compare.stderr || '').trim().slice(0, 200));

  ws.close();
  const failed = results.filter((r) => !r.ok);
  const pass = failed.length === 0;
  report.results = results;
  report.pass = pass;
  report.failed = failed;
  writeFileSync(path.join(EVID, AUDIT_NAME), JSON.stringify(report, null, 2));
  console.log(`\n=== STAGE10 UI AUDIT ${pass ? 'PASS' : 'FAIL'} (${results.length - failed.length}/${results.length}) ===`);
  if (failed.length) console.log(failed.map((f) => ` - ${f.name}: ${f.detail}`).join('\n'));
  process.exitCode = pass ? 0 : 1;
} catch (e) {
  console.error('S9_AUDIT_ERR', e.stack || e);
  process.exitCode = 1;
} finally {
  try { process.kill(-child.pid, 'SIGKILL'); } catch { /* ignore */ }
  setTimeout(() => process.exit(process.exitCode || 0), 300);
}
