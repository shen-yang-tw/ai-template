#!/usr/bin/env node
/** 第九階段：最上層 UI 版面／互動／面板內容稽核與截圖（Chrome headless CDP；桌機 1440x900＋手機 390x844）。 */
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.UI_BASE || 'http://127.0.0.1:8940/';
const PORT = Number(process.env.UI_CDP_PORT || 9398);
const SHOT = path.join(ROOT, 'screenshots');
const EVID = path.join(ROOT, 'evidence');
const PREFIX = process.env.UI_PREFIX || 'stage15';
const AUDIT_NAME = process.env.UI_AUDIT_NAME || 'stage15-ui-audit.json';
const BASE_ORIGIN = new URL(BASE).origin;
mkdirSync(SHOT, { recursive: true });
mkdirSync(EVID, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const INTRO_ELF_LINE = '哈囉！你是不是覺得現實生活中好像有太多AI工具一直不斷出現，而且還一直在持續增加，甚至還需要一直不斷地學習這些新工具，但是從現在開始，你不用再浪費時間了！這些你通通都可以不用學！就讓小精靈我來替你學習這些AI工具，你只要告訴我一聲，你有什麼需求，我就可以使用魔法變出來喔！你要永遠記得：「AI工具一直換，這個家永遠不會！而且一直在這裡陪伴你成長生活 、一起變老！」';

const results = [];
const bgmRuntime = [];
function record(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail: String(detail ?? '') });
  console.log(`[${ok ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`);
}

const visibleLabel = (l, expected) => Boolean(l) && (l.text || '').includes(expected) && l.w > 0 && l.h > 0 && l.clientRects > 0 && l.display !== 'none' && l.visibility !== 'hidden' && l.opacity !== '0' && !(l.position === 'absolute' && l.w <= 1 && l.h <= 1);
const overlaps = (a, b) => Boolean(a && b) && Math.min(a.right, b.right) - Math.max(a.x, b.x) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 0;

const child = spawn('/usr/bin/google-chrome', [
  '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required',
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
  async function realClick(selector) {
    const box = await ev(`(() => { const el=document.querySelector(${JSON.stringify(selector)}); if(!el) return null; const r=el.getBoundingClientRect(); return {x:r.x+r.width/2, y:r.y+r.height/2, w:r.width, h:r.height}; })()`);
    if (!box || box.w <= 0 || box.h <= 0) return false;
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', buttons: 1, clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', buttons: 0, clickCount: 1 });
    return true;
  }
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

  async function sendChatText(text) {
    await ev(`(() => { const el=document.querySelector('[data-testid="chat-input"]'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el, ${JSON.stringify(text)}); el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
    await ev(`document.querySelector('[data-testid="send-btn"]').click()`);
    await sleep(260);
  }
  async function selectScene(name) {
    await ev(`document.querySelector('[data-testid="scene-tabs"]').click()`);
    await sleep(150);
    await ev(`document.querySelector('[data-testid="scene-tab-${name}"]')?.click()`);
    await sleep(320);
  }
  async function waitSceneImage() {
    return ev(`(async () => { const bg=document.querySelector('[data-testid="scene-bg"]'); const m=getComputedStyle(bg).backgroundImage.match(/url\\(["']?([^"')]+)["']?\\)/); const url=m?m[1]:''; if(!url) return false; return await new Promise((res)=>{ const i=new Image(); i.onload=()=>res(true); i.onerror=()=>res(false); if(i.complete && i.naturalWidth>0) return res(true); i.src=url; setTimeout(()=>res(i.complete && i.naturalWidth>0), 5000); }); })()`, true);
  }
  async function sceneInfo() {
    return ev(`(() => { const bg=document.querySelector('[data-testid="scene-bg"]'); const tabs=document.querySelector('[data-testid="scene-tabs"]'); const cs=getComputedStyle(bg); const hint=document.querySelector('[data-testid="hint-bar"]'); return {dataScene:bg.getAttribute('data-scene'), bg:cs.backgroundImage, aria:tabs.getAttribute('aria-label')||'', text:(tabs.textContent||'').replace(/\s+/g,' ').trim(), hint:(hint?.textContent||'').trim()}; })()`);
  }
  async function measureHint(scope) {
    const info = await ev(`(() => {
      const h=document.querySelector('[data-testid="hint-bar"]');
      if(!h) return null;
      const hr=h.getBoundingClientRect(); const cs=getComputedStyle(h);
      const rect=(sel)=>{const el=document.querySelector(sel); if(!el) return null; const r=el.getBoundingClientRect(); return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};};
      const ov=(a,b)=>Boolean(a&&b)&&Math.min(a.right,b.right)-Math.max(a.x,b.x)>0&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>0;
      const targets={brand:rect('[data-testid="brand-pill"]'), topButtons:rect('.top-buttons'), task:rect('[data-testid="task-card"]'), shelf:rect('[data-testid="shelf-card"]'), scene:rect('[data-testid="scene-tabs"]'), chat:rect('.chat-bar'), bubbleMain:rect('[data-testid="bubble-main"]'), bubbleSub:rect('[data-testid="bubble-sub"]')};
      const overlaps={}; for (const [k,v] of Object.entries(targets)) overlaps[k]=ov(hr,v);
      const inView = hr.x>=0 && hr.y>=0 && hr.right<=innerWidth+1 && hr.bottom<=innerHeight+1;
      return {text:(h.textContent||'').trim(), display:cs.display, visibility:cs.visibility, opacity:cs.opacity, x:hr.x, y:hr.y, w:hr.width, h:hr.height, inView, overlaps, anyOverlap:Object.values(overlaps).some(Boolean)};
    })()`);
    record(`${scope}_hint_bar_visible_and_no_overlap`, Boolean(info) && info.w>0 && info.h>0 && info.text.length>0 && info.display!=='none' && info.visibility!=='hidden' && info.inView && !info.anyOverlap, JSON.stringify(info));
    return info;
  }
  async function checkTerminalIcon(scope, sel, minSize = 16) {
    const info = await ev(`(() => { const el=document.querySelector(${JSON.stringify(sel)}); if(!el) return null; const r=el.getBoundingClientRect(); const cs=getComputedStyle(el); return {x:r.x,y:r.y,w:r.width,h:r.height,display:cs.display,visibility:cs.visibility,opacity:cs.opacity}; })()`);
    record(`${scope}_terminal_icon_visible`, Boolean(info) && info.w>=minSize && info.h>=minSize && info.display!=='none' && info.visibility!=='hidden' && info.opacity!=='0', JSON.stringify(info));
    return info;
  }
  async function checkIntroOnLoad(scope, waitMs, shotName, opts = {}) {
    await waitFor(`document.querySelector('[data-testid="intro-overlay"]')`, 6000);
    const info = await ev(`(() => { const o=document.querySelector('[data-testid="intro-overlay"]'); if(!o) return null; const card=o.querySelector('.intro-card'); const btn=document.querySelector('[data-testid="intro-done"]'); const t=(o.innerText||'').replace(/\\s+/g,' ').trim(); const r=card?.getBoundingClientRect(); const b=btn?.getBoundingClientRect(); const cs=getComputedStyle(o); return {text:t, overlayVisible:cs.display!=='none'&&cs.visibility!=='hidden', cardInView:Boolean(r)&&r.x>=0&&r.y>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1, btnText:(btn?.textContent||'').trim(), btnVisible:Boolean(b)&&b.width>0&&b.height>=44&&b.x>=0&&b.y>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1, noOverflow:document.documentElement.scrollWidth<=innerWidth+1}; })()`);
    record(`${scope}_intro_visible_first_visit`, Boolean(info) && info.overlayVisible && info.cardInView && info.btnVisible && info.noOverflow, JSON.stringify(info));
    record(`${scope}_intro_full_text_and_button`, Boolean(info) && info.text.includes('酷酷窩') && info.text.includes(INTRO_ELF_LINE) && info.btnText.includes('看完了，開始吧'), JSON.stringify({btn:info?.btnText, len:info?.text.length, exact:Boolean(info?.text.includes(INTRO_ELF_LINE))}));
    await sleep(waitMs);
    const stillOpen = await ev(`Boolean(document.querySelector('[data-testid="intro-overlay"]'))`);
    record(`${scope}_intro_waits_no_auto_close`, stillOpen, `waitMs=${waitMs}`);
    const introLayout = await ev(`(() => { const o=document.querySelector('[data-testid="intro-overlay"]'); const stack=document.querySelector('.intro-stack'); const head=document.querySelector('[data-testid="intro-head"]'); const img=document.querySelector('[data-testid="intro-head-img"]'); const card=o?.querySelector('.intro-card'); const line=document.querySelector('[data-testid="intro-elf-line"]'); if(!o||!stack||!head||!img||!card||!line) return {ok:false,reason:'missing'}; const sr=stack.getBoundingClientRect(), hr=head.getBoundingClientRect(), ir=img.getBoundingClientRect(), cr=card.getBoundingClientRect(); const ocs=getComputedStyle(o), hs=getComputedStyle(head), imgs=getComputedStyle(img), lcs=getComputedStyle(line); const pt=parseFloat(ocs.paddingTop)||0, pb=parseFloat(ocs.paddingBottom)||0; const availCenter=(pt + (innerHeight-pb))/2; const stackCenter=(sr.top+sr.bottom)/2; const ovl=Math.min(hr.right,cr.right)-Math.max(hr.x,cr.x)>0 && Math.min(hr.bottom,cr.bottom)-Math.max(hr.y,cr.y)>0; const noFrame = hs.borderRadius==='0px' && parseFloat(hs.borderTopWidth)===0 && (hs.backgroundColor==='transparent' || hs.backgroundColor==='rgba(0, 0, 0, 0)'); const cropOk = parseFloat(imgs.width) >= hr.width*2 && (parseFloat(imgs.left)<0) && (parseFloat(imgs.top)<0); const bodyText=(document.body.innerText||'')+' '+(document.body.textContent||''); return {ok:true, headVisible:hr.width>=60&&hr.height>=60&&img.complete&&img.naturalWidth>0, noFrame, cropOk, imgW:parseFloat(imgs.width), headW:hr.width, headLeft:parseFloat(imgs.left), headTop:parseFloat(imgs.top), centerDiff:Math.abs(stackCenter-availCenter), stackCenter, availCenter, headAboveCard:hr.bottom<=cr.top+1, overlap:ovl, headInView:hr.x>=0&&hr.y>=0&&hr.right<=innerWidth+1&&hr.bottom<=innerHeight+1, cardInView:cr.x>=0&&cr.y>=0&&cr.right<=innerWidth+1&&cr.bottom<=innerHeight+1, textAlign:lcs.textAlign, noReplayText:!bodyText.includes('正在重看短劇')}; })()`);
    record(`${scope}_intro_head_no_frame_crop_head_only`, Boolean(introLayout.ok) && introLayout.headVisible && introLayout.noFrame && introLayout.cropOk && introLayout.headAboveCard && !introLayout.overlap && introLayout.headInView, JSON.stringify(introLayout));
    record(`${scope}_intro_stack_vertically_centered`, Boolean(introLayout.ok) && introLayout.centerDiff<=12 && introLayout.headAboveCard && !introLayout.overlap && introLayout.cardInView, JSON.stringify({centerDiff:introLayout.centerDiff,stackCenter:introLayout.stackCenter,availCenter:introLayout.availCenter}));
    record(`${scope}_intro_text_left_aligned`, Boolean(introLayout.ok) && introLayout.textAlign==='left', introLayout.textAlign);
    record(`${scope}_no_replay_text_anywhere`, Boolean(introLayout.ok) && introLayout.noReplayText===true, 'forbidden text absent');
    if (shotName) await shot(shotName);
    if (opts.testBgmStart) {
      const pre = await ev(`(() => ({label:(document.querySelector('[data-testid="sound-btn"]')?.textContent||'').trim(), pressed:document.querySelector('[data-testid="sound-btn"]')?.getAttribute('aria-pressed'), music:document.querySelector('main')?.getAttribute('data-music'), status:(document.querySelector('[data-testid="bgm-status"]')?.textContent||'').trim(), dbg:window.__kwBgmDebug?.()||null}))()`);
      record(`${scope}_bgm_default_on_before_gesture`, pre.label.includes('關閉聲音') && pre.pressed==='true' && pre.music==='on' && pre.status.includes('已開啟') && Boolean(pre.dbg) && pre.dbg.soundOn===true && pre.dbg.running===false && pre.dbg.userMuted===false, JSON.stringify(pre));
      await realClick('[data-testid="intro-done"]');
      await sleep(30);
      const imm = await ev(`window.__kwBgmDebug?.()||null`);
      record(`${scope}_bgm_running_within_30ms_of_gesture`, Boolean(imm) && imm.running===true && imm.ctxState==='running', JSON.stringify(imm));
      await sleep(470);
      const after = await ev(`(() => ({label:(document.querySelector('[data-testid="sound-btn"]')?.textContent||'').trim(), music:document.querySelector('main')?.getAttribute('data-music'), pressed:document.querySelector('[data-testid="sound-btn"]')?.getAttribute('aria-pressed'), status:(document.querySelector('[data-testid="bgm-status"]')?.textContent||'').trim(), dbg:window.__kwBgmDebug?.()||null}))()`);
      record(`${scope}_bgm_autostart_on_first_gesture`, after.label.includes('關閉聲音') && after.music==='on' && after.pressed==='true' && after.status.includes('播放中') && Boolean(after.dbg) && after.dbg.running===true && after.dbg.ctxState==='running' && after.dbg.masterGain>=0.2 && after.dbg.level>0.002, JSON.stringify({label:after.label,music:after.music,pressed:after.pressed,status:after.status,dbg:after.dbg}));
      bgmRuntime.push({ phase: `${scope}_intro_done_autostart`, ...after.dbg });
      await sleep(250);
    } else {
      await ev(`document.querySelector('[data-testid="intro-done"]').click()`);
      await sleep(300);
    }
    const closed = await ev(`!document.querySelector('[data-testid="intro-overlay"]')`);
    const seen = await ev(`localStorage.getItem('kw_stage1_intro_seen_v1')`);
    record(`${scope}_intro_done_closes_and_marks_seen`, closed && seen==='1', `closed=${closed} seen=${seen}`);
  }
  async function checkBrandAvatar(scope) {
    const info = await ev(`(() => { const pill=document.querySelector('[data-testid="brand-pill"]'); const img=document.querySelector('[data-testid="brand-avatar"]'); if(!img) return {present:false}; const wrap=img.parentElement; const r=wrap.getBoundingClientRect(); const imgR=img.getBoundingClientRect(); const cs=getComputedStyle(wrap); const ics=getComputedStyle(img); const visStar=[...pill.querySelectorAll('*')].some(e=>e.children.length===0 && (e.textContent||'').includes('✦') && !e.classList.contains('sr-only') && getComputedStyle(e).display!=='none' && e.getBoundingClientRect().width>0); return {present:true, src:img.getAttribute('src')||'', complete:img.complete, nw:img.naturalWidth, wrapW:r.width, wrapH:r.height, imgW:imgR.width, imgH:imgR.height, imgCssW:parseFloat(ics.width), imgLeft:parseFloat(ics.left), imgTop:parseFloat(ics.top), display:ics.display, visStar, pillText:(pill.innerText||'').replace(/\s+/g,' ').trim(), radius:cs.borderRadius, borderW:parseFloat(cs.borderTopWidth), bg:cs.backgroundColor}; })()`);
    const sizeOk = scope==='desktop' ? info.wrapW>=52 : info.wrapW>=26;
    const noFrame = info.radius==='0px' && info.borderW===0 && (info.bg==='transparent' || info.bg==='rgba(0, 0, 0, 0)');
    const cropOk = info.imgCssW >= info.wrapW*2 && info.imgLeft<0 && info.imgTop<0;
    record(`${scope}_brand_head_only_no_frame_maximized`, Boolean(info.present) && info.src.includes('assets/sprite.webp') && info.complete && info.nw>0 && sizeOk && info.display!=='none' && !info.visStar && info.pillText.includes('酷酷窩') && noFrame && cropOk, JSON.stringify(info));
    await shot(`${PREFIX}-brand-head-${scope}.png`);
  }
  async function checkPanelWithChat(scope, name) {
    const info = await ev(`(() => { const p=document.querySelector('[data-testid="panel-${name}"]'); const c=document.querySelector('.chat-bar'); const ov=document.querySelector('.panel-overlay'); if(!p||!c||!ov) return null; const pr=p.getBoundingClientRect(), cr=c.getBoundingClientRect(); const ovs=getComputedStyle(ov), cs=getComputedStyle(c); const ovl=(a,b)=>Math.min(a.right,b.right)-Math.max(a.x,b.x)>0&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>0; const close=p.querySelector('.panel-close')?.getBoundingClientRect(); const q=(sel)=>{const el=c.querySelector(sel); if(!el) return null; const r=el.getBoundingClientRect(); return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};}; const inC=(x)=>Boolean(x)&&x.x>=cr.x-1&&x.right<=cr.right+1&&x.y>=cr.y-1&&x.bottom<=cr.bottom+1; const hit=document.elementFromPoint(cr.x+cr.width/2, cr.y+cr.height/2); const body=p.querySelector('.panel-body'); return {panel:{x:pr.x,y:pr.y,right:pr.right,bottom:pr.bottom,w:pr.width,h:pr.height}, chat:{x:cr.x,y:cr.y,right:cr.right,bottom:cr.bottom,w:cr.width,h:cr.height}, overlap:ovl(pr,cr), gap:cr.y-pr.bottom, panelIn:pr.x>=-1&&pr.y>=-1&&pr.right<=innerWidth+1&&pr.bottom<=innerHeight+1, chatIn:cr.x>=8&&cr.right<=innerWidth-8&&cr.y>=0&&cr.bottom<=innerHeight-12, closeIn:Boolean(close)&&close.x>=0&&close.y>=0&&close.right<=innerWidth+1&&close.bottom<=innerHeight+1, chatOnTop:Number(cs.zIndex)>Number(ovs.zIndex)&&Boolean(hit&&hit.closest('.chat-bar')), children:inC(q('.chat-mic'))&&inC(q('.chat-input'))&&inC(q('.send-btn')), bodyScrollable:Boolean(body)&&body.scrollHeight>=body.clientHeight&&body.scrollWidth<=body.clientWidth+1}; })()`);
    record(`${scope}_panel_${name}_with_chat_simultaneous`, Boolean(info) && !info.overlap && info.gap>=8 && info.panelIn && info.chatIn && info.closeIn && info.chatOnTop && info.children && info.bodyScrollable, JSON.stringify(info));
  }
  async function checkReplayWithChat(scope) {
    const info = await ev(`(() => { const o=document.querySelector('[data-testid="intro-overlay"]'); const card=o?.querySelector('.intro-card'); const c=document.querySelector('.chat-bar'); if(!o||!card||!c) return null; const ir=card.getBoundingClientRect(), cr=c.getBoundingClientRect(); const cs=getComputedStyle(c), os=getComputedStyle(o); const ovl=(a,b)=>Math.min(a.right,b.right)-Math.max(a.x,b.x)>0&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>0; const hit=document.elementFromPoint(cr.x+cr.width/2, cr.y+cr.height/2); return {overlap:ovl(ir,cr), gap:cr.y-ir.bottom, introIn:ir.x>=0&&ir.y>=0&&ir.right<=innerWidth+1&&ir.bottom<=innerHeight+1, chatIn:cr.x>=8&&cr.right<=innerWidth-8&&cr.y>=0&&cr.bottom<=innerHeight-12, chatOnTop:Number(cs.zIndex)>Number(os.zIndex)&&Boolean(hit&&hit.closest('.chat-bar'))}; })()`);
    record(`${scope}_replay_with_chat_simultaneous`, Boolean(info) && !info.overlap && info.gap>=8 && info.introIn && info.chatIn && info.chatOnTop, JSON.stringify(info));
  }
  async function checkShopInteractions(scope) {
    const clickCat = async (cat) => {
      await ev(`[...document.querySelectorAll('.shop-cat-btn')].find(b=>b.textContent.trim()===${JSON.stringify(cat)})?.click()`);
      await sleep(160);
      return ev(`(() => { const btns=[...document.querySelectorAll('.shop-cat-btn')]; const gaps=btns.slice(1).map((b,i)=>{const a=btns[i].getBoundingClientRect(); const r=b.getBoundingClientRect(); return +(r.x-a.right).toFixed(1);}); return {count:document.querySelectorAll('[data-testid="panel-shop"] .shop-card').length, names:[...document.querySelectorAll('[data-testid="panel-shop"] .shop-name')].map(e=>e.textContent.trim()), empty:(document.querySelector('[data-testid="shop-empty"]')?.textContent||'').trim(), gaps}; })()`);
    };
    const all = await clickCat('全部');
    const minGap = Math.min(...all.gaps);
    record(`${scope}_shop_cat_capsule_gap`, all.gaps.every(g=>g >= 8), 'minGap='+minGap.toFixed(1));
    const furn = await clickCat('家具');
    const deco = await clickCat('裝飾');
    await shot(`${PREFIX}-shop-filter-${scope}.png`);
    const lamp = await clickCat('燈具');
    const pet = await clickCat('寵物');
    const fx = await clickCat('特效');
    const backAll = await clickCat('全部');
    const filterOk = all.count===6 && furn.count===1 && furn.names.join('|').includes('波斯地毯') && deco.count===3 && deco.names.join('|').includes('龜背芋盆栽') && deco.names.join('|').includes('南瓜抱枕') && deco.names.join('|').includes('風景掛畫') && lamp.count===1 && lamp.names.join('|').includes('暖黃吊燈') && pet.count===1 && pet.names.join('|').includes('貓咪窩墊') && fx.count===0 && fx.empty.includes('此分類暫無商品') && backAll.count===6;
    record(`${scope}_shop_filter_categories`, filterOk, JSON.stringify({all:all.count,furn:furn.names,deco:deco.names,lamp:lamp.names,pet:pet.names,fx:fx.count,empty:fx.empty,back:backAll.count}));
    await ev(`document.querySelector('[data-testid="buy-南瓜抱枕"]')?.click()`);
    await sleep(220);
    const p1 = await ev(`(() => { const b=document.querySelector('[data-testid="shop-balance-value"]'); const f=document.querySelector('[data-testid="shop-feedback"]'); const btn=document.querySelector('[data-testid="buy-南瓜抱枕"]'); return {balance:(b?.textContent||'').trim(), feedback:(f?.textContent||'').trim(), btnText:(btn?.textContent||'').trim(), disabled:Boolean(btn?.disabled)}; })()`);
    record(`${scope}_shop_purchase_feedback`, p1.balance==='1,100' && p1.feedback.includes('已購買') && p1.feedback.includes('南瓜抱枕') && p1.btnText.includes('已購買') && p1.disabled, JSON.stringify(p1));
    await shot(`${PREFIX}-shop-bought-${scope}.png`);
    await ev(`document.querySelector('[data-testid="buy-南瓜抱枕"]')?.click()`);
    await sleep(150);
    const bal2 = await ev(`(document.querySelector('[data-testid="shop-balance-value"]')?.textContent||'').trim()`);
    record(`${scope}_shop_purchased_no_double_charge`, bal2==='1,100', `balance=${bal2}`);
    for (const name of ['風景掛畫','貓咪窩墊','暖黃吊燈']) { await ev(`document.querySelector('[data-testid="buy-${name}"]')?.click()`); await sleep(140); }
    await ev(`document.querySelector('[data-testid="buy-波斯地毯"]')?.click()`);
    await sleep(160);
    const p2 = await ev(`(() => ({balance:(document.querySelector('[data-testid="shop-balance-value"]')?.textContent||'').trim(), feedback:(document.querySelector('[data-testid="shop-feedback"]')?.textContent||'').trim()}))()`);
    record(`${scope}_shop_insufficient_feedback`, p2.balance==='200' && p2.feedback.includes('星星幣不足'), JSON.stringify(p2));
  }
  async function checkSettingsClicks(scope) {
    const pre = await ev(`(() => { const cards=[...document.querySelectorAll('[data-testid="panel-settings"] .setting-card')]; return {count:cards.length, roleAll:cards.every(c=>c.getAttribute('role')==='button'&&c.tabIndex===0), ids:cards.map(c=>c.getAttribute('data-testid'))}; })()`);
    record(`${scope}_settings_rows_role_keyboard_ready`, pre.count===6 && pre.roleAll, JSON.stringify(pre));
    await ev(`document.querySelector('[data-testid="setting-account"]').click()`); await sleep(130);
    const acc = await ev(`(() => ({t:(document.querySelector('[data-testid="setting-account"]')?.innerText||'').replace(/\s+/g,' ').trim(), fb:(document.querySelector('[data-testid="settings-feedback"]')?.textContent||'').trim()}))()`);
    record(`${scope}_settings_account_click`, acc.t.includes('已連結') && acc.fb.includes('已連結'), JSON.stringify(acc));
    await ev(`document.querySelector('[data-testid="setting-language"]').click()`); await sleep(130);
    const lang1 = await ev(`(document.querySelector('[data-testid="setting-language"] .setting-value')?.textContent||'').trim()`);
    const fb1 = await ev(`(document.querySelector('[data-testid="settings-feedback"]')?.textContent||'').trim()`);
    await ev(`(() => { const el=document.querySelector('[data-testid="setting-language"]'); el.focus(); el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); })()`); await sleep(130);
    const lang2 = await ev(`(document.querySelector('[data-testid="setting-language"] .setting-value')?.textContent||'').trim()`);
    await ev(`(() => { const el=document.querySelector('[data-testid="setting-language"]'); el.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true})); })()`); await sleep(130);
    const lang3 = await ev(`(document.querySelector('[data-testid="setting-language"] .setting-value')?.textContent||'').trim()`);
    record(`${scope}_settings_language_click_keyboard`, lang1==='English' && fb1.includes('介面語言已切換') && lang2==='日本語' && lang3==='繁體中文', `lang1=${lang1} lang2=${lang2} lang3=${lang3} fb=${fb1}`);
    await ev(`document.querySelector('[data-testid="setting-volume"]').click()`); await sleep(130);
    const vol = await ev(`(() => ({val:(document.querySelector('[data-testid="setting-volume"] .setting-value')?.textContent||'').trim(), fb:(document.querySelector('[data-testid="settings-feedback"]')?.textContent||'').trim()}))()`);
    record(`${scope}_settings_volume_click`, vol.val==='80%' && vol.fb.includes('音量已調整為 80%'), JSON.stringify(vol));
    await ev(`document.querySelector('[data-testid="setting-notify"]').click()`); await sleep(130);
    const notif = await ev(`(() => ({pressed:document.querySelector('[data-testid="setting-notify"] .toggle')?.getAttribute('aria-pressed'), fb:(document.querySelector('[data-testid="settings-feedback"]')?.textContent||'').trim()}))()`);
    record(`${scope}_settings_notify_click`, notif.pressed==='false' && notif.fb.includes('通知已關閉'), JSON.stringify(notif));
    await ev(`document.querySelector('[data-testid="setting-backup"]').click()`); await sleep(130);
    const bak = await ev(`(document.querySelector('[data-testid="settings-feedback"]')?.textContent||'').trim()`);
    await ev(`(() => { const el=document.querySelector('[data-testid="setting-backup"]'); el.focus(); el.dispatchEvent(new KeyboardEvent('keydown',{key:' ',bubbles:true})); })()`); await sleep(130);
    const bak2 = await ev(`(document.querySelector('[data-testid="settings-feedback"]')?.textContent||'').trim()`);
    record(`${scope}_settings_backup_click_keyboard`, bak.includes('已匯出備份檔') && bak2.includes('已匯出備份檔'), `bak=${bak}`);
    await ev(`localStorage.setItem('kw_stage1_chat_history_v1', JSON.stringify([{role:'user',text:'x'},{role:'assistant',text:'y'}]))`);
    await ev(`document.querySelector('[data-testid="setting-delete"]').click()`); await sleep(160);
    const del = await ev(`(() => { let len=-1; try { const raw=localStorage.getItem('kw_stage1_chat_history_v1'); len = raw ? JSON.parse(raw).length : 0; } catch { len=-1; } return {fb:(document.querySelector('[data-testid="settings-feedback"]')?.textContent||'').trim(), msgs:document.querySelectorAll('.chat-msg').length, len, open:Boolean(document.querySelector('[data-testid="panel-settings"]')), scrollW:document.documentElement.scrollWidth, W:innerWidth}; })()`);
    record(`${scope}_settings_delete_clears_history`, del.fb.includes('已清除') && del.msgs===0 && del.len===0 && del.open && del.scrollW<=del.W+1, JSON.stringify(del));
    await shot(`${PREFIX}-settings-clicked-${scope}.png`);
  }

  async function openViewport(width, height, mobile, opts = {}) {
    consoleErrors = [];
    httpErrors.length = 0;
    externalRequests.length = 0;
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile, screenWidth: width, screenHeight: height });
    if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (!opts.keepStorage) { try { await send('Storage.clearDataForOrigin', { origin: BASE_ORIGIN, storageTypes: 'local_storage' }); } catch { /* ignore */ } }
    await send('Page.navigate', { url: BASE });
    await waitFor(`document.querySelector('[data-testid="brand-pill"]') && document.querySelectorAll('.top-round').length===6`, 15000);
    await sleep(700);
    if (opts.skipIntro) {
      await ev(`localStorage.setItem('kw_stage1_intro_seen_v1','1')`);
      await send('Page.reload', {});
      await waitFor(`document.querySelector('[data-testid="brand-pill"]') && document.querySelectorAll('.top-round').length===6`, 15000);
      await sleep(600);
    }
  }

  const layoutExpr = `(() => {
    const W = window.innerWidth, H = window.innerHeight;
    const rect = (sel) => { const el = document.querySelector(sel); if (!el) return null; const r = el.getBoundingClientRect(); return { x:r.x, y:r.y, w:r.width, h:r.height, right:r.right, bottom:r.bottom, text:(el.textContent||'').replace(/\\s+/g,' ').trim().slice(0,120) }; };
    const rects = (sel) => [...document.querySelectorAll(sel)].map(el => { const r = el.getBoundingClientRect(); return { x:r.x, y:r.y, w:r.width, h:r.height, right:r.right, bottom:r.bottom, text:(el.textContent||'').replace(/\\s+/g,' ').trim().slice(0,80) }; });
    return {
      W, H, scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight,
      lang: document.documentElement.lang, title: document.title,
      brand: rect('[data-testid="brand-pill"]'),
      topButtons: rect('.top-buttons'),
      spriteWrap: rect('.sprite-wrap'),
      hint: rect('[data-testid="hint-bar"]'),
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
  await checkIntroOnLoad('desktop', 3500, `${PREFIX}-intro-desktop.png`, { testBgmStart: true });
  await checkBrandAvatar('desktop');
  const spriteHash = createHash('sha256').update(readFileSync(path.join(ROOT, 'ui-stage1', 'public', 'assets', 'sprite.webp'))).digest('hex');
  record('brand_avatar_asset_sha256_unchanged', spriteHash === '48fc56101a449469122b5e75b65570356cb3b81e1ff0b7899eec65c2c2bc1759', spriteHash);
  await shot(`${PREFIX}-desktop.png`);
  const d = await ev(layoutExpr);
  report.desktop = d;
  record('desktop_lang_zh_hant', (d.lang || '').toLowerCase().includes('zh-hant'), d.lang);
  record('desktop_top_buttons_count_6', d.rounds.length === 6, `count=${d.rounds.length}`);
  const labelKeys = ['開啟聲音', '重看短劇', '幫助', '商店', '工程師', '設定'];
  record('desktop_top_buttons_labels_order', labelKeys.every((k, i) => (k === '開啟聲音' ? ((d.roundLabels[i] || '').includes('開啟聲音') || (d.roundLabels[i] || '').includes('關閉聲音')) : (d.roundLabels[i] || '').includes(k))), d.roundLabels.join('|'));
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
  const dRoundGaps = d.rounds.slice(1).map((r, i) => r.x - d.rounds[i].right);
  record('desktop_capsule_top_gap', dRoundGaps.length === 5 && dRoundGaps.every((g) => g >= 10), `gaps=${dRoundGaps.map((g) => g.toFixed(1)).join(',')}`);
  record('desktop_brand_button_gap_ge_4', d.brand && d.rounds[0] && d.brand.right <= d.rounds[0].x - 4, `brandRight=${d.brand?.right.toFixed(1)} firstBtn=${d.rounds[0]?.x.toFixed(1)}`);
  record('desktop_logo_sprite_no_overlap', !overlaps(d.brand, d.sprite) && !overlaps(d.brand, d.bubbleMain) && !overlaps(d.brand, d.bubbleSub) && !overlaps(d.brand, d.topButtons), `brandSprite=${overlaps(d.brand, d.sprite)} brandBubbleMain=${overlaps(d.brand, d.bubbleMain)} brandBubbleSub=${overlaps(d.brand, d.bubbleSub)} brandTop=${overlaps(d.brand, d.topButtons)}`);
  const dTerm = await checkTerminalIcon('desktop', '[data-testid="engineer-btn"] [data-icon="terminal"]');
  record('desktop_terminal_not_gear', Boolean(dTerm) && !(await ev(`Boolean(document.querySelector('[data-testid="engineer-btn"] [data-icon="gear"]'))`)), 'ok');
  const dScene0 = await sceneInfo();
  record('desktop_scene_default_room', dScene0.dataScene === '客廳' && dScene0.bg.includes('room.webp'), JSON.stringify(dScene0));

  // interactions desktop (music already auto-started by intro-done gesture)
  await realClick('[data-testid="sound-btn"]');
  await sleep(350);
  const bgmOff = await ev(`(() => ({label:(document.querySelector('[data-testid="sound-btn"]')?.textContent||'').trim(), music:document.querySelector('main')?.getAttribute('data-music'), pressed:document.querySelector('[data-testid="sound-btn"]')?.getAttribute('aria-pressed'), status:(document.querySelector('[data-testid="bgm-status"]')?.textContent||'').trim(), hint:(document.querySelector('[data-testid="hint-bar"]')?.textContent||'').trim(), dbg:window.__kwBgmDebug?.()||null}))()`);
  record('desktop_bgm_off_by_sound_button', bgmOff.label.includes('開啟聲音') && bgmOff.music==='off' && bgmOff.pressed==='false' && bgmOff.status.includes('已關閉') && bgmOff.hint.includes('背景音樂已關閉') && Boolean(bgmOff.dbg) && bgmOff.dbg.running===false, JSON.stringify(bgmOff));
  const chatVisibleOff = await ev(`(() => { const c=document.querySelector('.chat-bar')?.getBoundingClientRect(); return Boolean(c)&&c.x>=8&&c.right<=innerWidth-8&&c.bottom<=innerHeight-12; })()`);
  record('desktop_sound_with_chat_visible', chatVisibleOff, 'chat-visible');
  await realClick('[data-testid="sound-btn"]');
  await sleep(30);
  const bgmImm = await ev(`window.__kwBgmDebug?.()||null`);
  record('desktop_bgm_on_running_within_30ms', Boolean(bgmImm) && bgmImm.running===true && bgmImm.ctxState==='running', JSON.stringify(bgmImm));
  await sleep(470);
  const bgmOn = await ev(`(() => ({label:(document.querySelector('[data-testid="sound-btn"]')?.textContent||'').trim(), music:document.querySelector('main')?.getAttribute('data-music'), pressed:document.querySelector('[data-testid="sound-btn"]')?.getAttribute('aria-pressed'), status:(document.querySelector('[data-testid="bgm-status"]')?.textContent||'').trim(), hint:(document.querySelector('[data-testid="hint-bar"]')?.textContent||'').trim(), dbg:window.__kwBgmDebug?.()||null}))()`);
  record('desktop_bgm_on_again', bgmOn.label.includes('關閉聲音') && bgmOn.music==='on' && bgmOn.pressed==='true' && bgmOn.status.includes('播放中') && bgmOn.hint.includes('背景音樂已開啟') && Boolean(bgmOn.dbg) && bgmOn.dbg.running===true && bgmOn.dbg.ctxState==='running' && bgmOn.dbg.masterGain>=0.2 && bgmOn.dbg.level>0.002, JSON.stringify({label:bgmOn.label,dbg:bgmOn.dbg,hint:bgmOn.hint}));
  bgmRuntime.push({ phase: 'desktop_sound_on', ...bgmOn.dbg });
  const offline = await ev(`(async () => { try { const sr=48000; const oc=new OfflineAudioContext(1, sr, sr); const master=oc.createGain(); master.gain.value=0.245; const flt=oc.createBiquadFilter(); flt.type='lowpass'; flt.frequency.value=1600; flt.Q.value=0.7; master.connect(flt); flt.connect(oc.destination); const notes=[[261.63,0.42,2.4,0],[329.63,0.34,2.1,0.35],[130.81,0.28,3.2,0.05],[196,0.22,3.0,0.12],[261.63,0.2,2.8,0.2]]; for (const [f,peak,dur,delay] of notes) { const osc=oc.createOscillator(); const g=oc.createGain(); osc.type='sine'; osc.frequency.value=f; g.gain.setValueAtTime(0.0001, delay); g.gain.linearRampToValueAtTime(peak, delay+0.28); g.gain.exponentialRampToValueAtTime(0.0001, delay+dur); osc.connect(g); g.connect(master); osc.start(delay); osc.stop(delay+dur+0.05); } const buf=await oc.startRendering(); const d=buf.getChannelData(0); let sum=0; for (let i=0;i<d.length;i++) sum+=d[i]*d[i]; return {rms:Math.sqrt(sum/d.length), len:d.length}; } catch(e) { return {rms:0, err:String(e)}; } })()`, true);
  record('bgm_offline_render_rms_gt_0_01', offline.rms > 0.01, JSON.stringify(offline));
  bgmRuntime.push({ phase: 'offline_audio_context', ...offline });
  await ev(`document.querySelector('[data-testid="replay-btn"]').click()`);
  await sleep(200);
  await checkReplayWithChat('desktop');
  await shot(`${PREFIX}-replay-desktop.png`);
  record('desktop_replay_no_forbidden_text', await ev(`!document.body.innerText.includes('正在重看短劇') && !document.body.textContent.includes('正在重看短劇')`), 'forbidden absent');
  const replayInfo = await ev(`(() => { const o=document.querySelector('[data-testid="intro-overlay"]'); const btn=document.querySelector('[data-testid="intro-done"]'); const body=(document.body.innerText||'')+' '+(document.body.textContent||''); return {open:Boolean(o), text:(o?.innerText||'').replace(/\\s+/g,' ').trim(), btn:(btn?.textContent||'').trim(), count:document.querySelectorAll('.chat-msg').length, noReplay:!body.includes('正在重看短劇')}; })()`);
  record('desktop_replay_intro_opens', replayInfo.open && replayInfo.noReplay && replayInfo.text.includes(INTRO_ELF_LINE) && replayInfo.btn.includes('看完了'), JSON.stringify({open:replayInfo.open,btn:replayInfo.btn,exact:replayInfo.text.includes(INTRO_ELF_LINE),noReplay:replayInfo.noReplay}));
  await sleep(1200);
  record('desktop_replay_intro_waits', await ev(`Boolean(document.querySelector('[data-testid="intro-overlay"]'))`), 'wait1200');
  await ev(`document.querySelector('[data-testid="intro-done"]').click()`); await sleep(300);
  record('desktop_replay_intro_closes', await ev(`!document.querySelector('[data-testid="intro-overlay"]')`), 'closed');
  await ev(`document.querySelector('[data-testid="scene-tabs"]').click()`);
  await sleep(200);
  const sceneMenu = await ev(`Boolean(document.querySelector('[data-testid="scene-tab-臥室"]'))`);
  await ev(`document.querySelector('[data-testid="scene-tab-臥室"]')?.click()`);
  await sleep(320);
  const dBedLoaded = await waitSceneImage();
  record('interaction_scene_tabs', sceneMenu && await ev(`document.querySelector('[data-testid="scene-tabs"]').getAttribute('aria-expanded')==='false'`), 'open/select/close');
  const dSceneBed = await sceneInfo();
  record('desktop_scene_switch_bedroom', dBedLoaded && dSceneBed.dataScene === '臥室' && dSceneBed.bg.includes('scenes/bedroom.webp') && dSceneBed.aria.includes('臥室') && dSceneBed.text.includes('臥室'), JSON.stringify(dSceneBed));
  await sleep(200);
  await shot(`${PREFIX}-scene-bedroom-desktop.png`);
  const dSceneHint = await measureHint('desktop_scene_hint');
  record('desktop_hint_scene_text', Boolean(dSceneHint) && dSceneHint.text.includes('已切換場景：臥室'), dSceneHint?.text || '');
  for (const [scene, file] of [['廚房','kitchen.webp'],['浴室','bathroom.webp'],['庭院','courtyard.webp'],['客廳','room.webp']]) {
    await selectScene(scene);
    const loaded = await waitSceneImage();
    const info = await sceneInfo();
    record(`desktop_scene_switch_${scene}`, loaded && info.dataScene === scene && info.bg.includes(file) && info.aria.includes(scene), JSON.stringify(info));
  }
  await sendChatText('整理昨天的檔案');
  record('interaction_chat_send', await ev(`document.body.innerText.includes('收到，我會幫你整理：整理昨天的檔案') && document.querySelector('[data-testid="chat-input"]').value===''`), 'local demo reply');
  await sendChatText('第二句話');
  const dHist = await ev(`(() => { const msgs=[...document.querySelectorAll('.chat-msg')].map(e=>({role:e.classList.contains('user')?'user':'assistant', text:(e.textContent||'').trim()})); let stored=[]; try { stored=JSON.parse(localStorage.getItem('kw_stage1_chat_history_v1')||'[]'); } catch {} return {count:msgs.length, msgs, stored:Array.isArray(stored)?stored.length:-1, all:(document.body.innerText||'').replace(/\s+/g,' ')}; })()`);
  record('desktop_chat_history_accumulates', dHist.count===4 && dHist.all.includes('整理昨天的檔案') && dHist.all.includes('第二句話') && dHist.all.includes('收到，我會幫你整理：第二句話') && dHist.stored===4, JSON.stringify({count:dHist.count,stored:dHist.stored}));
  await ev(`document.querySelector('[data-testid="replay-btn"]').click()`); await sleep(200);
  const afterReplay = await ev(`(() => ({count:document.querySelectorAll('.chat-msg').length, text:(document.body.innerText||'').replace(/\s+/g,' '), replayOpen:Boolean(document.querySelector('[data-testid="intro-overlay"]'))}))()`);
  record('desktop_replay_keeps_history', afterReplay.count===4 && afterReplay.replayOpen && afterReplay.text.includes('整理昨天的檔案') && afterReplay.text.includes('第二句話'), JSON.stringify({count:afterReplay.count,replayOpen:afterReplay.replayOpen}));
  await ev(`document.querySelector('[data-testid="intro-done"]').click()`); await sleep(300);
  await sendChatText('第三句話');
  await sendChatText('第四句話');
  await shot(`${PREFIX}-chat-history-desktop.png`);
  const dReply = await ev(`(() => { const r=document.querySelector('.chat-reply'); if(!r) return null; const b=r.getBoundingClientRect(); const cs=getComputedStyle(r); const rect=(sel)=>{const el=document.querySelector(sel); if(!el) return null; const q=el.getBoundingClientRect(); return {x:q.x,y:q.y,right:q.right,bottom:q.bottom};}; const ov=(a,b)=>Boolean(a&&b)&&Math.min(a.right,b.right)-Math.max(a.x,b.x)>0&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>0; const targets={task:rect('[data-testid="task-card"]'), shelf:rect('[data-testid="shelf-card"]'), scene:rect('[data-testid="scene-tabs"]'), chat:rect('.chat-bar')}; const overlaps={}; for (const [k,v] of Object.entries(targets)) overlaps[k]=ov(b,v); return {count:document.querySelectorAll('.chat-msg').length, y:b.y,bottom:b.bottom, maxH:cs.maxHeight, overflowY:cs.overflowY, overlaps, anyOverlap:Object.values(overlaps).some(Boolean)}; })()`);
  record('desktop_chat_reply_no_overlap', Boolean(dReply) && dReply.count===8 && !dReply.anyOverlap && dReply.overflowY==='auto' && dReply.maxH!=='none', JSON.stringify(dReply));

  // Desktop panels
  for (const [name, btn] of Object.entries(PANEL_BTN)) {
    await ev(`document.querySelector('[data-testid="${btn}"]').click()`);
    await waitFor(`document.querySelector('[data-testid="panel-${name}"]')`, 5000);
    await sleep(350);
    const txt = await ev(`(() => { const p=document.querySelector('[data-testid="panel-${name}"]'); if(!p) return ''; return ((p.innerText||'') + ' ' + [...p.querySelectorAll('input,textarea')].map(i=>i.getAttribute('placeholder')||'').join(' ')).replace(/\\s+/g,' ').trim(); })()`);
    const info = await ev(`(() => { const p=document.querySelector('[data-testid="panel-${name}"]'); if(!p) return null; const r=p.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,scrollW:document.documentElement.scrollWidth,W:innerWidth,H:innerHeight}; })()`);
    await shot(`${PREFIX}-${name}-desktop.png`);
    await checkPanelWithChat('desktop', name);
    await shot(`${PREFIX}-panel-${name}-desktop.png`);
    if (name === 'settings') await checkSettingsRows('desktop');
    const missing = REQUIRED_PANELS[name].filter((s) => !txt.includes(s));
    record(`desktop_panel_${name}_content`, missing.length === 0, missing.length ? `missing=${missing.join('|')}` : 'all-present');
    record(`desktop_panel_${name}_layout`, Boolean(info) && info.w <= info.W + 1 && info.x >= -1 && info.y >= -1 && info.bottom <= info.H + 1 && info.scrollW <= info.W + 1, info ? `w=${info.w.toFixed(0)} h=${info.h.toFixed(0)} y=${info.y.toFixed(0)}` : 'missing');
    if (name === 'engineer') await checkTerminalIcon('desktop_panel', '[data-testid="panel-engineer"] [data-icon="terminal"]', 24);
    if (name === 'shop') await checkShopInteractions('desktop');
    if (name === 'settings') await checkSettingsClicks('desktop');
    if (name === 'help') {
      await ev(`(() => { const el=document.querySelector('[data-testid="chat-input"]'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el,'面板開啟測試'); el.dispatchEvent(new Event('input',{bubbles:true})); })()`);
      await ev(`document.querySelector('[data-testid="send-btn"]').click()`); await sleep(250);
      const chatRes = await ev(`(() => ({panelOpen:Boolean(document.querySelector('[data-testid="panel-help"]')), hasReply:(document.body.innerText||'').includes('收到，我會幫你整理：面板開啟測試'), inputValue:document.querySelector('[data-testid="chat-input"]')?.value||''}))()`);
      record('desktop_panel_open_chat_usable', chatRes.panelOpen && chatRes.hasReply && chatRes.inputValue==='', JSON.stringify(chatRes));
    }
    await ev(`document.querySelector('[data-testid="panel-${name}"] .panel-close').click()`);
    await sleep(250);
    record(`desktop_panel_${name}_closes`, await ev(`!document.querySelector('[data-testid="panel-${name}"]')`), 'closed');
    report.panels[`desktop_${name}`] = { missing, info };
  }
  const bgmVol = await ev(`window.__kwBgmDebug?.()||null`);
  record('desktop_bgm_volume_sync', Boolean(bgmVol) && bgmVol.running===true && bgmVol.masterGain>=0.26, JSON.stringify(bgmVol));
  bgmRuntime.push({ phase: 'desktop_volume80', ...bgmVol });
  await ev(`document.querySelector('[data-testid="settings-btn"]').click()`); await waitFor(`document.querySelector('[data-testid="panel-settings"]')`, 5000); await sleep(250);
  const setVol = async (val) => { await ev(`(() => { const el=document.querySelector('[data-testid="panel-settings"] input[type="range"]'); if(!el) return; const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(el, ${JSON.stringify(val)}); el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); })()`); await sleep(150); return ev(`window.__kwBgmDebug?.()||null`); };
  const v40 = await setVol('40');
  const v70 = await setVol('70');
  record('desktop_bgm_volume_40_70_sync', Boolean(v40) && Math.abs(v40.masterGain - 0.14) <= 0.01 && Boolean(v70) && Math.abs(v70.masterGain - 0.245) <= 0.015, JSON.stringify({ v40, v70 }));
  bgmRuntime.push({ phase: 'desktop_volume40', ...v40 }, { phase: 'desktop_volume70', ...v70 });
  await ev(`document.querySelector('[data-testid="panel-settings"] .panel-close').click()`); await sleep(200);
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
  await checkIntroOnLoad('mobile', 3500, `${PREFIX}-intro-mobile.png`, { testBgmStart: true });
  await checkBrandAvatar('mobile');
  await shot(`${PREFIX}-mobile.png`);
  const m = await ev(layoutExpr);
  report.mobile = m;
  record('mobile_top_buttons_count_6', m.rounds.length === 6, `count=${m.rounds.length}`);
  record('mobile_buttons_labels', labelKeys.every((k, i) => (k === '開啟聲音' ? ((m.roundLabels[i] || '').includes('開啟聲音') || (m.roundLabels[i] || '').includes('關閉聲音')) : (m.roundLabels[i] || '').includes(k))), m.roundLabels.join('|'));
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
  record('mobile_brand_not_overlap_buttons', m.brand && m.brand.right <= firstBtnLeft - 4, `brandRight=${m.brand?.right.toFixed(1)} firstBtnLeft=${firstBtnLeft.toFixed(1)}`);
  await checkTerminalIcon('mobile', '[data-testid="engineer-btn"] [data-icon="terminal"]');
  await realClick('[data-testid="sound-btn"]'); await sleep(300);
  const mBgmOff = await ev(`(() => ({label:(document.querySelector('[data-testid="sound-btn"]')?.textContent||'').trim(), music:document.querySelector('main')?.getAttribute('data-music'), status:(document.querySelector('[data-testid="bgm-status"]')?.textContent||'').trim(), dbg:window.__kwBgmDebug?.()||null}))()`);
  record('mobile_bgm_off_by_sound_button', mBgmOff.label.includes('開啟聲音') && mBgmOff.music==='off' && mBgmOff.status.includes('已關閉') && Boolean(mBgmOff.dbg) && mBgmOff.dbg.running===false, JSON.stringify(mBgmOff));
  await realClick('[data-testid="sound-btn"]'); await sleep(500);
  const mBgmOn = await ev(`(() => ({label:(document.querySelector('[data-testid="sound-btn"]')?.textContent||'').trim(), music:document.querySelector('main')?.getAttribute('data-music'), pressed:document.querySelector('[data-testid="sound-btn"]')?.getAttribute('aria-pressed'), status:(document.querySelector('[data-testid="bgm-status"]')?.textContent||'').trim(), dbg:window.__kwBgmDebug?.()||null}))()`);
  record('mobile_bgm_on_again', mBgmOn.label.includes('關閉聲音') && mBgmOn.music==='on' && mBgmOn.pressed==='true' && mBgmOn.status.includes('播放中') && Boolean(mBgmOn.dbg) && mBgmOn.dbg.running===true && mBgmOn.dbg.ctxState==='running' && mBgmOn.dbg.masterGain>=0.2 && mBgmOn.dbg.level>0.002, JSON.stringify({label:mBgmOn.label,dbg:mBgmOn.dbg}));
  bgmRuntime.push({ phase: 'mobile_sound_on', ...mBgmOn.dbg });
  record('mobile_cards_collapsed_icon', m.task && m.task.w <= 96 && m.shelf && m.shelf.w <= 96, `taskW=${m.task?.w} shelfW=${m.shelf?.w}`);
  record('mobile_task_card_right_side', m.task && m.task.x > m.W * 0.65 && m.task.y > m.H * 0.25 && m.task.y < m.H * 0.65, m.task ? `x=${m.task.x.toFixed(0)} y=${m.task.y.toFixed(0)}` : 'missing');
  record('mobile_shelf_card_bottom_left', m.shelf && m.shelf.x < m.W * 0.15 && m.shelf.y + m.shelf.h > m.H * 0.65, m.shelf ? `x=${m.shelf.x.toFixed(0)} bottom=${(m.shelf.y + m.shelf.h).toFixed(0)}` : 'missing');
  const mChatCenter = (m.chat ? m.chat.x + m.chat.w / 2 : -1) / m.W;
  record('mobile_chat_full_width_bottom', m.chat && m.chat.w >= m.W * 0.88 && Math.abs(mChatCenter - 0.5) <= 0.05 && m.chat.y + m.chat.h >= m.H * 0.94, `w=${m.chat?.w.toFixed(0)} bottom=${(m.chat?.y + m.chat?.h).toFixed(0)}`);
  record('mobile_scene_above_chat', m.scene && m.scene.y + m.scene.h <= m.chat.y + 2 && Math.abs(((m.scene.x + m.scene.w / 2) / m.W) - 0.5) <= 0.08, m.scene ? `sceneBottom=${(m.scene.y + m.scene.h).toFixed(0)} chatY=${m.chat?.y.toFixed(0)}` : 'missing');
  record('mobile_console_http_errors_zero', consoleErrors.length === 0 && httpErrors.length === 0, `console=${consoleErrors.length} http=${httpErrors.length}`);
  record('mobile_no_external_requests', externalRequests.length === 0, JSON.stringify(externalRequests.slice(0, 3)));
  record('mobile_sprite_and_bubbles_visible', Boolean(m.sprite && m.bubbleMain && m.bubbleSub) && m.sprite.x >= 0 && m.sprite.right <= m.W + 1 && m.bubbleMain.x >= 0 && m.bubbleMain.right <= m.W + 1, 'visible');
  const mRoundGaps = m.rounds.slice(1).map((r, i) => r.x - m.rounds[i].right);
  record('mobile_capsule_top_gap', mRoundGaps.length === 5 && mRoundGaps.every((g) => g >= 6), `gaps=${mRoundGaps.map((g) => g.toFixed(1)).join(',')}`);
  record('mobile_logo_sprite_no_overlap', !overlaps(m.brand, m.sprite) && !overlaps(m.brand, m.bubbleMain) && !overlaps(m.brand, m.bubbleSub) && !overlaps(m.brand, m.topButtons), `brandSprite=${overlaps(m.brand, m.sprite)} brandBubbleMain=${overlaps(m.brand, m.bubbleMain)} brandBubbleSub=${overlaps(m.brand, m.bubbleSub)} brandTop=${overlaps(m.brand, m.topButtons)}`);
  await ev(`document.querySelector('[data-testid="replay-btn"]').click()`); await sleep(200);
  await checkReplayWithChat('mobile');
  await shot(`${PREFIX}-replay-mobile.png`);
  await ev(`document.querySelector('[data-testid="intro-done"]').click()`); await sleep(300);
  record('mobile_replay_with_chat_closes', await ev(`!document.querySelector('[data-testid="intro-overlay"]')`), 'closed');
  const mScene0 = await sceneInfo();
  record('mobile_scene_default_room', mScene0.dataScene === '客廳' && mScene0.bg.includes('room.webp'), JSON.stringify(mScene0));
  await selectScene('臥室');
  const mBedLoaded = await waitSceneImage();
  const mHint = await measureHint('mobile');
  record('mobile_hint_scene_text', Boolean(mHint) && mHint.text.includes('已切換場景：臥室'), mHint?.text || '');
  const mSceneBed = await sceneInfo();
  record('mobile_scene_switch_bedroom', mBedLoaded && mSceneBed.dataScene === '臥室' && mSceneBed.bg.includes('scenes/bedroom.webp') && mSceneBed.aria.includes('臥室') && mSceneBed.text.includes('臥室'), JSON.stringify(mSceneBed));
  await sleep(200);
  await shot(`${PREFIX}-scene-bedroom-mobile.png`);
  await selectScene('客廳');
  await sendChatText('手機第一句');
  await sendChatText('手機第二句');
  const mHist = await ev(`(() => { let stored=[]; try { stored=JSON.parse(localStorage.getItem('kw_stage1_chat_history_v1')||'[]'); } catch {} return {count:document.querySelectorAll('.chat-msg').length, stored:Array.isArray(stored)?stored.length:-1, all:(document.body.innerText||'').replace(/\s+/g,' ')}; })()`);
  record('mobile_chat_history_accumulates', mHist.count===4 && mHist.all.includes('手機第一句') && mHist.all.includes('手機第二句') && mHist.all.includes('收到，我會幫你整理：手機第二句') && mHist.stored===4, JSON.stringify({count:mHist.count,stored:mHist.stored}));
  await shot(`${PREFIX}-chat-history-mobile.png`);
  const mReply = await ev(`(() => { const r=document.querySelector('.chat-reply'); if(!r) return null; const b=r.getBoundingClientRect(); const cs=getComputedStyle(r); const rect=(sel)=>{const el=document.querySelector(sel); if(!el) return null; const q=el.getBoundingClientRect(); return {x:q.x,y:q.y,right:q.right,bottom:q.bottom};}; const ov=(a,b)=>Boolean(a&&b)&&Math.min(a.right,b.right)-Math.max(a.x,b.x)>0&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>0; const targets={task:rect('[data-testid="task-card"]'), shelf:rect('[data-testid="shelf-card"]'), scene:rect('[data-testid="scene-tabs"]'), chat:rect('.chat-bar')}; const overlaps={}; for (const [k,v] of Object.entries(targets)) overlaps[k]=ov(b,v); return {count:document.querySelectorAll('.chat-msg').length, x:b.x, y:b.y, bottom:b.bottom, maxH:cs.maxHeight, overflowY:cs.overflowY, overlaps, anyOverlap:Object.values(overlaps).some(Boolean)}; })()`);
  record('mobile_chat_reply_no_overlap', Boolean(mReply) && mReply.count===4 && !mReply.anyOverlap && mReply.overflowY==='auto' && mReply.maxH!=='none', JSON.stringify(mReply));
  await send('Page.reload', {});
  await waitFor(`document.querySelector('[data-testid="brand-pill"]') && document.querySelectorAll('.chat-msg').length===4`, 15000);
  await sleep(500);
  const mReload = await ev(`(() => ({count:document.querySelectorAll('.chat-msg').length, all:(document.body.innerText||'').replace(/\s+/g,' '), intro:Boolean(document.querySelector('[data-testid="intro-overlay"]')), seen:localStorage.getItem('kw_stage1_intro_seen_v1')}))()`);
  record('mobile_chat_history_persists_reload', mReload.count===4 && mReload.all.includes('手機第一句') && mReload.all.includes('手機第二句') && consoleErrors.length===0, JSON.stringify({count:mReload.count,console:consoleErrors.length}));
  record('mobile_intro_not_shown_after_seen', !mReload.intro && mReload.seen==='1', JSON.stringify({intro:mReload.intro,seen:mReload.seen}));
  const mPreGesture = await ev(`(() => ({label:(document.querySelector('[data-testid="sound-btn"]')?.textContent||'').trim(), pressed:document.querySelector('[data-testid="sound-btn"]')?.getAttribute('aria-pressed'), music:document.querySelector('main')?.getAttribute('data-music'), status:(document.querySelector('[data-testid="bgm-status"]')?.textContent||'').trim(), dbg:window.__kwBgmDebug?.()||null}))()`);
  record('mobile_reload_default_on_armed_before_gesture', mPreGesture.label.includes('關閉聲音') && mPreGesture.pressed==='true' && mPreGesture.music==='on' && mPreGesture.status.includes('已開啟') && Boolean(mPreGesture.dbg) && mPreGesture.dbg.running===false && mPreGesture.dbg.soundOn===true, JSON.stringify(mPreGesture));
  await realClick('[data-testid="chat-input"]');
  await sleep(30);
  const mGestImm = await ev(`window.__kwBgmDebug?.()||null`);
  record('mobile_chat_gesture_starts_music_within_30ms', Boolean(mGestImm) && mGestImm.running===true && mGestImm.ctxState==='running', JSON.stringify(mGestImm));
  await sleep(470);
  const mGest = await ev(`window.__kwBgmDebug?.()||null`);
  record('mobile_chat_gesture_music_audible', Boolean(mGest) && mGest.running===true && mGest.ctxState==='running' && mGest.masterGain>=0.2 && mGest.level>0.002, JSON.stringify(mGest));
  bgmRuntime.push({ phase: 'mobile_reload_chat_gesture', ...mGest });

  for (const [name, btn] of Object.entries(PANEL_BTN)) {
    await ev(`document.querySelector('[data-testid="${btn}"]').click()`);
    await waitFor(`document.querySelector('[data-testid="panel-${name}"]')`, 5000);
    await sleep(350);
    const txt = await ev(`(() => { const p=document.querySelector('[data-testid="panel-${name}"]'); if(!p) return ''; return ((p.innerText||'') + ' ' + [...p.querySelectorAll('input,textarea')].map(i=>i.getAttribute('placeholder')||'').join(' ')).replace(/\\s+/g,' ').trim(); })()`);
    const info = await ev(`(() => { const p=document.querySelector('[data-testid="panel-${name}"]'); if(!p) return null; const r=p.getBoundingClientRect(); const b=p.querySelector('.panel-body'); return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,scrollW:document.documentElement.scrollWidth,W:innerWidth,H:innerHeight,bodyScrollW:b?b.scrollWidth:0,bodyClientW:b?b.clientWidth:0}; })()`);
    await shot(`${PREFIX}-${name}-mobile.png`);
    await checkPanelWithChat('mobile', name);
    await shot(`${PREFIX}-panel-${name}-mobile.png`);
    if (name === 'settings') await checkSettingsRows('mobile');
    const missing = REQUIRED_PANELS[name].filter((s) => !txt.includes(s));
    record(`mobile_panel_${name}_content`, missing.length === 0, missing.length ? `missing=${missing.join('|')}` : 'all-present');
    record(`mobile_panel_${name}_bottom_sheet_no_overflow`, Boolean(info) && info.w <= info.W + 1 && info.x >= -1 && info.bottom <= info.H + 1 && info.scrollW <= info.W + 1 && info.bodyScrollW <= info.bodyClientW + 1, info ? `w=${info.w.toFixed(0)} h=${info.h.toFixed(0)} bodyScroll=${info.bodyScrollW}/${info.bodyClientW}` : 'missing');
    if (name === 'engineer') await checkTerminalIcon('mobile_panel', '[data-testid="panel-engineer"] [data-icon="terminal"]', 24);
    if (name === 'shop') await checkShopInteractions('mobile');
    if (name === 'settings') await checkSettingsClicks('mobile');
    await ev(`document.querySelector('[data-testid="panel-${name}"] .panel-close').click()`);
    await sleep(250);
    record(`mobile_panel_${name}_closes`, await ev(`!document.querySelector('[data-testid="panel-${name}"]')`), 'closed');
    report.panels[`mobile_${name}`] = { missing, info };
  }
  record('mobile_end_console_http_zero', consoleErrors.length === 0 && httpErrors.length === 0 && externalRequests.length === 0, `console=${consoleErrors.length} http=${httpErrors.length} ext=${externalRequests.length}`);

  // ---------- Responsive multi-viewport checks ----------
  const respViewports = [[320,568,true],[360,640,true],[390,844,true],[412,915,true],[768,1024,false],[1024,768,false],[1280,720,false],[1440,900,false]];
  for (const [w, h, mob] of respViewports) {
    const tag = `r${w}x${h}`;
    const needIntroCheck = (w === 360 && h === 640) || (w === 320 && h === 568);
    if (needIntroCheck) {
      await openViewport(w, h, mob);
      await waitFor(`document.querySelector('[data-testid="intro-overlay"]')`, 6000);
      const ii = await ev(`(() => { const o=document.querySelector('[data-testid="intro-overlay"]'); const line=o?.querySelector('[data-testid="intro-elf-line"]'); const card=o?.querySelector('.intro-card'); const btn=document.querySelector('[data-testid="intro-done"]'); if(card) card.scrollTop = card.scrollHeight; const r=card?.getBoundingClientRect(); const b=btn?.getBoundingClientRect(); return {exact:Boolean(line && (line.textContent||'') === ${JSON.stringify(INTRO_ELF_LINE)}), textLen:(line?.textContent||'').length, cardNoOverflow:Boolean(r)&&r.x>=0&&r.right<=innerWidth+1, btnInView:Boolean(b)&&b.width>0&&b.height>=44&&b.x>=0&&b.y>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1, noOverflow:document.documentElement.scrollWidth<=innerWidth+1}; })()`);
      record(`${tag}_intro_full_text_readable`, ii.exact && ii.cardNoOverflow && ii.btnInView && ii.noOverflow, JSON.stringify(ii));
      const ih = await ev(`(() => { const head=document.querySelector('[data-testid="intro-head"]'); const img=document.querySelector('[data-testid="intro-head-img"]'); const stack=document.querySelector('.intro-stack'); const o=document.querySelector('[data-testid="intro-overlay"]'); const line=document.querySelector('[data-testid="intro-elf-line"]'); if(!head||!img||!stack||!o||!line) return {ok:false}; const hr=head.getBoundingClientRect(), sr=stack.getBoundingClientRect(); const hs=getComputedStyle(head), imgs=getComputedStyle(img), ocs=getComputedStyle(o); const pt=parseFloat(ocs.paddingTop)||0, pb=parseFloat(ocs.paddingBottom)||0; const availCenter=(pt+(innerHeight-pb))/2, stackCenter=(sr.top+sr.bottom)/2; const noFrame=hs.borderRadius==='0px'&&parseFloat(hs.borderTopWidth)===0&&(hs.backgroundColor==='transparent'||hs.backgroundColor==='rgba(0, 0, 0, 0)'); return {ok:true, headVisible:hr.width>=60&&hr.height>=60&&img.complete&&img.naturalWidth>0, noFrame, cropOk:parseFloat(imgs.width)>=hr.width*2&&parseFloat(imgs.left)<0&&parseFloat(imgs.top)<0, centerDiff:Math.abs(stackCenter-availCenter), textAlign:getComputedStyle(line).textAlign, noReplay:!((document.body.innerText||'')+(document.body.textContent||'')).includes('正在重看短劇')}; })()`);
      record(`${tag}_intro_head_centered_left_no_replay`, Boolean(ih.ok) && ih.headVisible && ih.noFrame && ih.cropOk && ih.centerDiff<=12 && ih.textAlign==='left' && ih.noReplay, JSON.stringify(ih));
      if (w === 360) await shot(`${PREFIX}-intro-360x640.png`);
      await ev(`document.querySelector('[data-testid="intro-done"]').click()`); await sleep(300);
    } else {
      await openViewport(w, h, mob, { skipIntro: true });
    }
    if ([320,360,390].includes(w)) await shot(`${PREFIX}-mobile-${w}x${h}.png`);
    const L = await ev(layoutExpr);
    const rg = L.rounds.slice(1).map((r, i) => r.x - L.rounds[i].right);
    const gapMin = w >= 768 ? 10 : w >= 341 ? 6 : 3;
    const roundsIn = L.rounds.length === 6 && L.rounds.every((r) => r.w >= 44 && r.h >= 44 && r.x >= -1 && r.right <= L.W + 1 && r.y >= -1 && r.bottom <= L.H + 1);
    const logoOk = !overlaps(L.brand, L.sprite) && !overlaps(L.brand, L.bubbleMain) && !overlaps(L.brand, L.bubbleSub) && !overlaps(L.brand, L.topButtons);
    record(`${tag}_logo_sprite_spacing`, logoOk && Boolean(L.brand) && Boolean(L.rounds[0]) && L.brand.right <= L.rounds[0].x - 4 && roundsIn && rg.length === 5 && rg.every((g) => g >= gapMin), JSON.stringify({ gaps: rg, brandRight: L.brand?.right, first: L.rounds[0]?.x }));
    const labelsOk = visibleLabel(L.taskLabel, '今日任務') && visibleLabel(L.shelfLabel, '成品架');
    const extra = await ev(`(() => { const q=(sel)=>{const el=document.querySelector(sel); if(!el) return null; const r=el.getBoundingClientRect(); return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,sw:el.scrollWidth,cw:el.clientWidth,sh:el.scrollHeight,ch:el.clientHeight};}; return {task:q('[data-testid="task-card"]'), shelf:q('[data-testid="shelf-card"]'), tl:q('[data-testid="task-label"]'), sl:q('[data-testid="shelf-label"]'), W:innerWidth, H:innerHeight, scrollW:document.documentElement.scrollWidth}; })()`);
    const inView = (a) => Boolean(a) && a.x >= 4 && a.y >= 4 && a.right <= w - 4 && a.bottom <= h - 4;
    const noClip = inView(extra.task) && inView(extra.shelf) && extra.task.sw <= extra.task.cw + 1 && extra.task.sh <= extra.task.ch + 2 && extra.shelf.sw <= extra.shelf.cw + 1 && extra.shelf.sh <= extra.shelf.ch + 2 && extra.tl.sw <= extra.tl.cw + 1 && extra.sl.sw <= extra.sl.cw + 1 && extra.scrollW <= extra.W + 1;
    record(`${tag}_cards_not_clipped_labels`, labelsOk && noClip, JSON.stringify({ task: extra.task, shelf: extra.shelf, labelsOk }));
    const cardsNoOv = !overlaps(L.task, L.scene) && !overlaps(L.shelf, L.scene) && !overlaps(L.task, L.chat) && !overlaps(L.shelf, L.chat) && !overlaps(L.brand, L.task) && !overlaps(L.brand, L.shelf) && !overlaps(L.topButtons, L.task) && !overlaps(L.topButtons, L.shelf) && !overlaps(L.bubbleMain, L.task) && !overlaps(L.bubbleMain, L.shelf) && !overlaps(L.bubbleSub, L.task) && !overlaps(L.bubbleSub, L.shelf);
    record(`${tag}_cards_no_overlap`, cardsNoOv, 'checked');
    if (w <= 767) {
      const barInfo = await ev(`(() => { const q=(sel)=>{const el=document.querySelector(sel); if(!el) return null; const r=el.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};}; const bar=q('.chat-bar'), mic=q('.chat-mic'), inp=q('.chat-input'), send=q('.send-btn'), scene=q('[data-testid="scene-tabs"]'), root=document.querySelector('.scene-root'); const inBar=(c)=>c&&bar&&c.x>=bar.x-1&&c.right<=bar.right+1&&c.y>=bar.y-1&&c.bottom<=bar.bottom+1; return {W:innerWidth,H:innerHeight,bar,mic,inp,send,scene,rootH:root?.getBoundingClientRect().height,scrollW:document.documentElement.scrollWidth, childrenInBar:inBar(mic)&&inBar(inp)&&inBar(send), inputW:inp?.w||0}; })()`);
      const barOk = Boolean(barInfo.bar) && barInfo.bar.x>=8 && barInfo.bar.right<=w-8 && barInfo.bar.bottom<=h-12 && barInfo.bar.bottom>=h-40 && barInfo.bar.h>=54 && barInfo.childrenInBar && barInfo.inputW>=100 && barInfo.scrollW<=w+1 && Math.abs(barInfo.rootH-h)<=1 && Boolean(barInfo.scene) && barInfo.bar.y-(barInfo.scene.y+barInfo.scene.h)>=16;
      record(`${tag}_chat_bar_safe_spacing`, barOk, JSON.stringify(barInfo));
    }
    await ev(`document.querySelector('[data-testid="scene-tabs"]').click()`); await sleep(160);
    const menuInfo = await ev(`(() => { const bs=[...document.querySelectorAll('.scene-menu-btn')]; const rs=bs.map(b=>b.getBoundingClientRect()); const gaps=[]; const ov=[]; for(let i=0;i<rs.length;i++){ for(let j=i+1;j<rs.length;j++){ const a=rs[i], b=rs[j]; const sameRow=Math.abs((a.y+a.height/2)-(b.y+b.height/2))<12; if(sameRow){ const l=Math.min(a.right,b.right); const r=Math.max(a.x,b.x); gaps.push(+(r-l).toFixed(1)); } if(Math.min(a.right,b.right)-Math.max(a.x,b.x)>0 && Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>0){ ov.push([i,j]); } } } return {count:bs.length, gaps, overlaps:ov, inView:rs.every(r=>r.x>=-1&&r.right<=innerWidth+1&&r.y>=-1&&r.bottom<=innerHeight+1)}; })()`);
    await ev(`document.querySelector('[data-testid="scene-tab-臥室"]')?.click()`); await sleep(320); await waitSceneImage();
    record(`${tag}_scene_menu_capsule_gap`, menuInfo.count === 5 && menuInfo.gaps.length >= 2 && menuInfo.gaps.every((g) => g >= 8) && menuInfo.overlaps.length === 0 && menuInfo.inView, JSON.stringify(menuInfo));
    const hInfo = await measureHint(`${tag}_hint`);
    record(`${tag}_hint_text_scene`, Boolean(hInfo) && hInfo.text.includes('已切換場景：臥室'), hInfo?.text || '');
    await sendChatText(`測試${w}`);
    await sleep(180);
    const rep1 = await ev(`(() => { const r=document.querySelector('.chat-reply'); if(!r) return null; const b=r.getBoundingClientRect(); const cs=getComputedStyle(r); const rect=(sel)=>{const el=document.querySelector(sel); if(!el) return null; const q=el.getBoundingClientRect(); return {x:q.x,y:q.y,right:q.right,bottom:q.bottom};}; const ov=(a,b)=>Boolean(a&&b)&&Math.min(a.right,b.right)-Math.max(a.x,b.x)>0&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>0; const targets={task:rect('[data-testid="task-card"]'), shelf:rect('[data-testid="shelf-card"]'), scene:rect('[data-testid="scene-tabs"]'), chat:rect('.chat-bar')}; const overlaps={}; for (const [k,v] of Object.entries(targets)) overlaps[k]=ov(b,v); return {inView:b.x>=0&&b.y>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1, overlaps, anyOverlap:Object.values(overlaps).some(Boolean), overflowY:cs.overflowY}; })()`);
    await sendChatText(`第二句${w}`);
    const rep2 = await ev(`(() => { const r=document.querySelector('.chat-reply'); if(!r) return null; const b=r.getBoundingClientRect(); const rect=(sel)=>{const el=document.querySelector(sel); if(!el) return null; const q=el.getBoundingClientRect(); return {x:q.x,y:q.y,right:q.right,bottom:q.bottom};}; const ov=(a,b)=>Boolean(a&&b)&&Math.min(a.right,b.right)-Math.max(a.x,b.x)>0&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>0; const targets={task:rect('[data-testid="task-card"]'), shelf:rect('[data-testid="shelf-card"]'), scene:rect('[data-testid="scene-tabs"]'), chat:rect('.chat-bar')}; const overlaps={}; for (const [k,v] of Object.entries(targets)) overlaps[k]=ov(b,v); return {count:document.querySelectorAll('.chat-msg').length, inView:b.x>=0&&b.y>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1, overlaps, anyOverlap:Object.values(overlaps).some(Boolean)}; })()`);
    record(`${tag}_chat_reply_no_overlap`, Boolean(rep1) && Boolean(rep2) && rep1.inView && !rep1.anyOverlap && rep2.count === 4 && rep2.inView && !rep2.anyOverlap, JSON.stringify({ rep1, rep2 }));
    if (w <= 767) {
      const repH = await ev(`(() => { const r=document.querySelector('.chat-reply'); if(!r) return null; const b=r.getBoundingClientRect(); const cs=getComputedStyle(r); return {h:b.height, maxH:cs.maxHeight, overflowY:cs.overflowY, sh:r.scrollHeight, ch:r.clientHeight, inView:b.x>=0&&b.y>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1}; })()`);
      record(`${tag}_chat_reply_readable_scrollable`, Boolean(repH) && repH.h>=60 && repH.overflowY==='auto' && repH.inView, JSON.stringify(repH));
    }
    if (w === 320 || w === 360) {
      for (const pname of ['settings','shop']) {
        const btn = pname === 'settings' ? 'settings-btn' : 'shop-btn';
        await ev(`document.querySelector('[data-testid="${btn}"]').click()`);
        await waitFor(`document.querySelector('[data-testid="panel-${pname}"]')`, 5000); await sleep(300);
        await checkPanelWithChat(tag, pname);
        await ev(`document.querySelector('[data-testid="panel-${pname}"] .panel-close').click()`); await sleep(200);
      }
      await ev(`document.querySelector('[data-testid="replay-btn"]').click()`); await sleep(200);
      await checkReplayWithChat(`${tag}_replay`);
      await ev(`document.querySelector('[data-testid="intro-done"]').click()`); await sleep(250);
    }
    if (w === 390 || w === 1440) {
      await ev(`document.querySelector('[data-testid="shop-btn"]').click()`); await waitFor(`document.querySelector('[data-testid="panel-shop"]')`, 4000); await sleep(250);
      const sg = await ev(`(() => { const bs=[...document.querySelectorAll('.shop-cat-btn')]; const gaps=bs.slice(1).map((b,i)=>{const a=bs[i].getBoundingClientRect(); const r=b.getBoundingClientRect(); return +(r.x-a.right).toFixed(1);}); return {gaps, sw:document.querySelector('.panel-body')?.scrollWidth||0, cw:document.querySelector('.panel-body')?.clientWidth||0}; })()`);
      record(`${tag}_shop_cat_capsule_gap`, sg.gaps.length === 5 && sg.gaps.every((g) => g >= 8) && sg.sw <= sg.cw + 1, JSON.stringify(sg));
      await ev(`document.querySelector('[data-testid="panel-shop"] .panel-close').click()`); await sleep(200);
    }
    record(`${tag}_console_http_ext_zero`, consoleErrors.length === 0 && httpErrors.length === 0 && externalRequests.length === 0, `console=${consoleErrors.length} http=${httpErrors.length} ext=${externalRequests.length}`);
  }
  const bgmPath = path.join(ROOT, 'ui-stage1', 'src', 'lib', 'bgm.ts');
  const bgmSrc = existsSync(bgmPath) ? readFileSync(bgmPath, 'utf8') : '';
  const pageSrc = readFileSync(path.join(ROOT, 'ui-stage1', 'src', 'app', 'page.tsx'), 'utf8');
  record('static_bgm_module_healing_params', bgmSrc.includes('AudioContext') && bgmSrc.includes('AnalyserNode') && bgmSrc.includes('createBiquadFilter') && bgmSrc.includes('lowpass') && bgmSrc.includes('1600') && bgmSrc.includes('0.35') && bgmSrc.includes('440') && !bgmSrc.includes('setInterval(tick, 1400)') && !/<audio[^>]+src=/i.test(bgmSrc) && !/https?:\/\//.test(bgmSrc) && !/<audio[^>]+src=/i.test(pageSrc), `bgmBytes=${bgmSrc.length}`);
  const bgmLog = ['=== 第十五階段背景音樂執行期實測 evidence/stage15-bgm-runtime.txt ===', `time=${new Date().toISOString()}`, ...bgmRuntime.map((m, i) => `#${i + 1} ` + JSON.stringify(m))].join('\n') + '\n';
  writeFileSync(path.join(EVID, 'stage15-bgm-runtime.txt'), bgmLog);

  // compare images with reference layout sheets
  const compare = spawnSync('python3', [path.join(ROOT, 'scripts', 'stage15-make-compare.py'), PREFIX], { encoding: 'utf8' });
  record('compare_images_generated', compare.status === 0 && existsSync(path.join(SHOT, `${PREFIX}-compare-desktop.png`)) && existsSync(path.join(SHOT, `${PREFIX}-compare-mobile.png`)), (compare.stdout || compare.stderr || '').trim().slice(0, 200));

  ws.close();
  const failed = results.filter((r) => !r.ok);
  const pass = failed.length === 0;
  report.results = results;
  report.pass = pass;
  report.failed = failed;
  writeFileSync(path.join(EVID, AUDIT_NAME), JSON.stringify(report, null, 2));
  console.log(`\n=== STAGE15 UI AUDIT ${pass ? 'PASS' : 'FAIL'} (${results.length - failed.length}/${results.length}) ===`);
  if (failed.length) console.log(failed.map((f) => ` - ${f.name}: ${f.detail}`).join('\n'));
  process.exitCode = pass ? 0 : 1;
} catch (e) {
  console.error('S9_AUDIT_ERR', e.stack || e);
  process.exitCode = 1;
} finally {
  try { process.kill(-child.pid, 'SIGKILL'); } catch { /* ignore */ }
  setTimeout(() => process.exit(process.exitCode || 0), 300);
}
