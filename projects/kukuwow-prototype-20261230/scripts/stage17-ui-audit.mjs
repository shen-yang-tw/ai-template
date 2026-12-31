#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const BASE=process.env.UI_BASE||'http://127.0.0.1:8940/';
const PORT=Number(process.env.UI_CDP_PORT||9417);
const SHOT=path.join(ROOT,'screenshots'), EVID=path.join(ROOT,'evidence');
const PREFIX=process.env.UI_PREFIX||'stage17', AUDIT_NAME=process.env.UI_AUDIT_NAME||'stage17-ui-audit.json';
const ORIGIN=new URL(BASE).origin; mkdirSync(SHOT,{recursive:true}); mkdirSync(EVID,{recursive:true});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const ELF='哈囉！你是不是覺得現實生活中好像有太多AI工具一直不斷出現，而且還一直在持續增加，甚至還需要一直不斷地學習這些新工具，但是從現在開始，你不用再浪費時間了！這些你通通都可以不用學！就讓小精靈我來替你學習這些AI工具，你只要告訴我一聲，你有什麼需求，我就可以使用魔法變出來喔！你要永遠記得：「AI工具一直換，這個家永遠不會！而且一直在這裡陪伴你成長生活 、一起變老！」';
const results=[]; const bgmRuntime=[];
const record=(n,ok,d='')=>{results.push({name:n,ok:Boolean(ok),detail:String(d??'')});console.log(`[${ok?'PASS':'FAIL'}] ${n}${d?' — '+d:''}`);};
const ov=(a,b)=>Boolean(a&&b)&&Math.min(a.right,b.right)-Math.max(a.x,b.x)>0&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>0;
const sha=f=>createHash('sha256').update(readFileSync(path.join(ROOT,f))).digest('hex');
const child=spawn('/usr/bin/google-chrome',['--headless=new','--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio','--autoplay-policy=no-user-gesture-required','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',`--remote-debugging-port=${PORT}`,`--user-data-dir=/tmp/opencode/s17-chrome-${process.pid}-${Date.now()}`,'--window-size=1440,900','about:blank'],{stdio:'ignore',detached:true});
try{
let wsUrl;for(let i=0;i<100;i++){try{const l=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();const p=l.find(t=>t.type==='page');if(p){wsUrl=p.webSocketDebuggerUrl;break;}}catch{}await sleep(150);}
if(!wsUrl)throw new Error('CDP failed');
const ws=new WebSocket(wsUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
let id=0;const pend=new Map();let cerr=[];let herr=[];let ext=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data.toString());if(m.id&&pend.has(m.id)){const{resolve,reject}=pend.get(m.id);pend.delete(m.id);m.error?reject(new Error(m.error.message)):resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')cerr.push(m.params.exceptionDetails?.text||'exc');else if(m.method==='Network.responseReceived'){const u=m.params.response.url;if(m.params.response.status>=400&&u.startsWith(ORIGIN))herr.push(`${m.params.response.status} ${u}`);}else if(m.method==='Network.requestWillBeSent'){const u=m.params.request.url;if(/^https?:/i.test(u)&&!u.startsWith(ORIGIN))ext.push(u);}});
const send=(method,params={})=>new Promise((resolve,reject)=>{const i=++id;pend.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}));});
const ev=async(expression,awaitPromise=false)=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise,userGesture:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const waitFor=async(expr,t=12000)=>{const s=Date.now();while(Date.now()-s<t){if(await ev(`Boolean(${expr})`).catch(()=>false))return true;await sleep(100);}return false;};
const shot=async n=>{const{data}=await send('Page.captureScreenshot',{format:'png',fromSurface:true});writeFileSync(path.join(SHOT,n),Buffer.from(data,'base64'));};
const realClick=async sel=>{const b=await ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)});if(!el)return null;const r=el.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height};})()`);if(!b||b.w<=0||b.h<=0)return false;await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:b.x,y:b.y});await send('Input.dispatchMouseEvent',{type:'mousePressed',x:b.x,y:b.y,button:'left',buttons:1,clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:b.x,y:b.y,button:'left',buttons:0,clickCount:1});return true;};
const open=async(w,h,mob,opts={})=>{cerr=[];herr.length=0;ext.length=0;await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:mob,screenWidth:w,screenHeight:h});if(mob)await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});if(!opts.keep){try{await send('Storage.clearDataForOrigin',{origin:ORIGIN,storageTypes:'local_storage'});}catch{}}await send('Page.navigate',{url:BASE});await waitFor(`document.querySelector('[data-testid="brand-pill"]')&&document.querySelectorAll('.top-round').length===6`,15000);await sleep(700);if(opts.skipIntro){await ev(`localStorage.setItem('kw_stage1_intro_seen_v1','1')`);await send('Page.reload',{});await waitFor(`document.querySelector('[data-testid="brand-pill"]')`,15000);await sleep(600);}};
const sendChat=async t=>{await ev(`(()=>{const el=document.querySelector('[data-testid="chat-input"]');const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;set.call(el,${JSON.stringify(t)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`);await ev(`document.querySelector('[data-testid="send-btn"]').click()`);await sleep(240);};
const audioState=()=>ev(`(()=>({label:(document.querySelector('[data-testid="sound-btn"]')?.textContent||'').trim(),pressed:document.querySelector('[data-testid="sound-btn"]')?.getAttribute('aria-pressed'),music:document.querySelector('main')?.getAttribute('data-music'),status:(document.querySelector('[data-testid="bgm-status"]')?.textContent||'').trim(),src:document.querySelector('[data-testid="bgm-audio"]')?.getAttribute('src')||'',duration:document.querySelector('[data-testid="bgm-audio"]')?.duration||0,readyState:document.querySelector('[data-testid="bgm-audio"]')?.readyState||0,dbg:window.__kwBgmDebug?.()||null}))()`);
await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
const report={base:BASE,time:new Date().toISOString(),results:[],pass:false};
// static
const h1=sha('assets/01.png'),h2=sha('assets/02.png');
record('assets_head_01_02_hashes_match_copies',h1==='fdba97c1332de1e59801646e85d96bffc0d9b28798763b6c22944d75ed2af814'&&h2==='a0bc44afc8d5e86223d472bbdf1686d09e45c5c88205c3906530d5aacd071adb'&&sha('ui-stage1/public/assets/elves/head-01.png')===h1&&sha('ui-stage1/public/assets/elves/head-02.png')===h2,`${h1.slice(0,10)}/${h2.slice(0,10)}`);
record('static_helpers_audition_candidates',existsSync(path.join(ROOT,'ui-stage1/public/audition/index.html'))&&sha('ui-stage1/public/audition/meditation-impromptu-01.mp3').length===64&&existsSync(path.join(ROOT,'evidence/stage17-music-candidates.txt')),'ok');
// desktop
await open(1440,900,false);
await waitFor(`document.querySelector('[data-testid="intro-overlay"]')`,6000);
await waitFor(`(()=>{const i=document.querySelector('[data-testid="intro-head-img"]');return Boolean(i&&i.complete&&i.naturalWidth>0);})()`,6000);
const intro=await ev(`(()=>{const o=document.querySelector('[data-testid="intro-overlay"]');const st=document.querySelector('.intro-stack');const head=document.querySelector('[data-testid="intro-head"]');const img=document.querySelector('[data-testid="intro-head-img"]');const card=o?.querySelector('.intro-card');const line=document.querySelector('[data-testid="intro-elf-line"]');if(!o||!st||!head||!img||!card||!line)return{ok:false};const sr=st.getBoundingClientRect(),hr=head.getBoundingClientRect(),cr=card.getBoundingClientRect();const oc=getComputedStyle(o),hs=getComputedStyle(head),lc=getComputedStyle(line);const pt=parseFloat(oc.paddingTop)||0,pb=parseFloat(oc.paddingBottom)||0;const body=(document.body.innerText||'')+' '+(document.body.textContent||'');return{ok:true,src:img.getAttribute('src')||'',loaded:img.complete&&img.naturalWidth>0,noFrame:hs.borderRadius==='0px'&&parseFloat(hs.borderTopWidth)===0&&(hs.backgroundColor==='transparent'||hs.backgroundColor==='rgba(0, 0, 0, 0)'),diff:Math.abs((sr.top+sr.bottom)/2-((pt+innerHeight-pb)/2)),headAbove:hr.bottom<=cr.top+1,overlap:Math.min(hr.right,cr.right)-Math.max(hr.x,cr.x)>0&&Math.min(hr.bottom,cr.bottom)-Math.max(hr.y,cr.y)>0,exact:line.textContent===${JSON.stringify(ELF)},align:lc.textAlign,noReplay:!body.includes('正在重看短劇')};})()`);
record('desktop_intro_head02_center_left_exact_no_replay',intro.ok&&intro.src.includes('assets/elves/head-02.png')&&intro.loaded&&intro.noFrame&&intro.diff<=12&&intro.headAbove&&!intro.overlap&&intro.exact&&intro.align==='left'&&intro.noReplay,JSON.stringify(intro));
await sleep(3500);record('desktop_intro_waits_3500',await ev(`Boolean(document.querySelector('[data-testid="intro-overlay"]'))`),'wait');
await shot(`${PREFIX}-intro-desktop.png`);
const brand=await ev(`(()=>{const pill=document.querySelector('[data-testid="brand-pill"]');const img=document.querySelector('[data-testid="brand-avatar"]');const wrap=img?.parentElement;const r=wrap?.getBoundingClientRect();const cs=wrap?getComputedStyle(wrap):null;return{src:img?.getAttribute('src')||'',loaded:Boolean(img?.complete&&img?.naturalWidth>0),w:r?.width,h:r?.height,radius:cs?.borderRadius,bw:cs?parseFloat(cs.borderTopWidth):-1,bg:cs?.backgroundColor,text:(pill?.innerText||'').replace(/\\s+/g,' ').trim()};})()`);
record('desktop_brand_head01_no_frame_52',brand.src.includes('assets/elves/head-01.png')&&brand.loaded&&brand.w>=52&&brand.h>=52&&brand.radius==='0px'&&brand.bw===0&&(brand.bg==='transparent'||brand.bg==='rgba(0, 0, 0, 0)')&&brand.text.includes('酷酷窩'),JSON.stringify(brand));
// volume 40 + audio initial
const pre=await audioState();
record('desktop_default_volume_40_and_audio_paused',pre.music==='on'&&pre.src.includes('assets/audio/relaxing-calm-loop.mp3')&&Math.abs((pre.dbg?.volume??-1)-0.4)<=0.02&&pre.dbg?.paused===true&&pre.duration>5&&pre.readyState>=2,JSON.stringify(pre));
await realClick('[data-testid="intro-done"]');await sleep(500);
const p1=await audioState();await sleep(400);const p2=await audioState();bgmRuntime.push({phase:'desktop_after_gesture',...p1.dbg},{phase:'desktop_advance',...p2.dbg});
record('desktop_audio_plays_current_track_volume40',p1.dbg?.paused===false&&Math.abs(p1.dbg.volume-0.4)<=0.02&&p2.dbg.currentTime-p1.dbg.currentTime>0.2&&p2.dbg.currentTime>0.1,JSON.stringify({t1:p1.dbg?.currentTime,t2:p2.dbg?.currentTime,v:p2.dbg?.volume}));
await shot(`${PREFIX}-brand-head-desktop.png`);
await shot(`${PREFIX}-desktop.png`);
// settings volume display 40
await ev(`document.querySelector('[data-testid="settings-btn"]').click()`);await waitFor(`document.querySelector('[data-testid="panel-settings"]')`,5000);await sleep(250);
const volUI=await ev(`(()=>{const t=(document.querySelector('[data-testid="panel-settings"]')?.innerText||'').replace(/\\s+/g,' ');const inp=document.querySelector('[data-testid="panel-settings"] input[type="range"]');return{text:t,val:inp?.value};})()`);
record('desktop_settings_volume_shows_40',volUI.text.includes('40%')&&volUI.val==='40',JSON.stringify({val:volUI.val}));
await shot(`${PREFIX}-settings-volume40-desktop.png`);
await ev(`document.querySelector('[data-testid="panel-settings"] .panel-close').click()`);await sleep(200);
// chat tasks rule
await sendChat('你好');const t0=await ev(`(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim()`);
await sendChat('陪我聊聊天');const t1=await ev(`(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim()`);
record('desktop_casual_chat_no_task',t0==='0'&&t1==='0',`${t0}/${t1}`);
await sendChat('幫我整理昨天的檔案');await sendChat('幫我整理昨天的檔案');const t2=await ev(`(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim()`);
await sendChat('提醒我明天看書');const t3=await ev(`(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim()`);
record('desktop_actionable_chat_creates_tasks_no_dupes',t2==='1'&&t3==='2',`${t2}/${t3}`);
await ev(`document.querySelector('[data-testid="task-card"]').click()`);await waitFor(`document.querySelector('[data-testid="panel-task"]')`,5000);await sleep(200);
const tp=await ev(`(()=>({text:(document.querySelector('[data-testid="panel-task"]')?.innerText||'').replace(/\\s+/g,' ').trim(),count:document.querySelectorAll('[data-testid="task-item"]').length}))()`);
record('desktop_task_panel_only_actionable',tp.count===2&&tp.text.includes('幫我整理昨天的檔案')&&tp.text.includes('提醒我明天看書')&&!tp.text.includes('陪我聊聊天'),JSON.stringify(tp));
await ev(`document.querySelector('[data-testid="panel-task"] .panel-close').click()`);await sleep(200);
// purchase not saved + confirm
await ev(`document.querySelector('[data-testid="shop-btn"]').click()`);await waitFor(`document.querySelector('[data-testid="panel-shop"]')`,5000);await sleep(300);
await ev(`document.querySelector('[data-testid="buy-南瓜抱枕"]').click()`);await waitFor(`document.querySelector('[data-testid="confirm-dialog"]')`,3000);await sleep(200);
await shot(`${PREFIX}-confirm-buy-desktop.png`);
const bal0=await ev(`(document.querySelector('[data-testid="shop-balance-value"]')?.textContent||'').trim()`);
await ev(`document.querySelector('[data-testid="confirm-ok"]').click()`);await sleep(300);
const bought=await ev(`(()=>{const keys=Object.keys(localStorage);return{balance:(document.querySelector('[data-testid="shop-balance-value"]')?.textContent||'').trim(),btn:(document.querySelector('[data-testid="buy-南瓜抱枕"]')?.textContent||'').trim(),disabled:Boolean(document.querySelector('[data-testid="buy-南瓜抱枕"]')?.disabled),keys};})()`);
record('desktop_buy_confirm_charges_no_purchase_storage',bal0==='1,280'&&bought.balance==='1,100'&&bought.btn.includes('已購買')&&bought.disabled&&!bought.keys.some(k=>/buy|purchase|balance/i.test(k)),JSON.stringify(bought));
await send('Page.reload',{});await waitFor(`document.querySelector('[data-testid="brand-pill"]')`,15000);await sleep(500);
await ev(`document.querySelector('[data-testid="shop-btn"]').click()`);await waitFor(`document.querySelector('[data-testid="panel-shop"]')`,5000);await sleep(250);
const reset=await ev(`(()=>({balance:(document.querySelector('[data-testid="shop-balance-value"]')?.textContent||'').trim(),btn:(document.querySelector('[data-testid="buy-南瓜抱枕"]')?.textContent||'').trim(),badge:(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim(),keys:Object.keys(localStorage)}))()`);
record('desktop_buy_not_saved_after_reload_tasks_persist',reset.balance==='1,280'&&reset.btn.includes('購買')&&reset.badge==='2'&&!reset.keys.some(k=>/buy|purchase|balance/i.test(k)),JSON.stringify(reset));
await ev(`document.querySelector('[data-testid="panel-shop"] .panel-close').click()`);await sleep(200);
// delete confirm
await ev(`document.querySelector('[data-testid="settings-btn"]').click()`);await waitFor(`document.querySelector('[data-testid="panel-settings"]')`,5000);await sleep(250);
await ev(`document.querySelector('[data-testid="setting-delete"]').click()`);await waitFor(`document.querySelector('[data-testid="confirm-dialog"]')`,3000);await sleep(200);
const delD=await ev(`Boolean(document.querySelector('[data-testid="confirm-dialog"]'))&&document.querySelectorAll('.chat-msg').length>0`);
await ev(`document.querySelector('[data-testid="confirm-ok"]').click()`);await sleep(350);
const delR=await ev(`(()=>({badge:(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim(),msgs:document.querySelectorAll('.chat-msg').length,fb:(document.querySelector('[data-testid="settings-feedback"]')?.textContent||'').trim()}))()`);
record('desktop_delete_confirm_clears_tasks_history',delD&&delR.badge==='0'&&delR.msgs===0&&delR.fb.includes('已清除'),JSON.stringify(delR));
await ev(`document.querySelector('[data-testid="panel-settings"] .panel-close').click()`);await sleep(200);
// message overlap desktop 1/4/8 long messages
const checkMsg=async(scope)=>{
  const info=await ev(`(()=>{const r=document.querySelector('.chat-reply');if(!r)return null;const b=r.getBoundingClientRect();const cs=getComputedStyle(r);const q=(sel)=>{const el=document.querySelector(sel);if(!el)return null;const x=el.getBoundingClientRect();return{x:x.x,y:x.y,right:x.right,bottom:x.bottom};};const t={task:q('[data-testid="task-card"]'),shelf:q('[data-testid="shelf-card"]'),scene:q('[data-testid="scene-tabs"]'),chat:q('.chat-bar'),brand:q('[data-testid="brand-pill"]'),top:q('.top-buttons'),sprite:q('[data-testid="bubble-main"]')};const ovl={};for(const[k,v]of Object.entries(t))ovl[k]=Boolean(v)&&Math.min(b.right,v.right)-Math.max(b.x,v.x)>0&&Math.min(b.bottom,v.bottom)-Math.max(b.y,v.y)>0;return{count:document.querySelectorAll('.chat-msg').length,inView:b.x>=0&&b.y>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1,overflowY:cs.overflowY,gap:cs.gap,overlaps:ovl,any:Object.values(ovl).some(Boolean)};})()`);
  record(`${scope}_messages_no_overlap`,Boolean(info)&&!info.any&&info.inView&&info.overflowY==='auto'&&info.gap==='6px'||Boolean(info)&&!info.any&&info.inView&&info.overflowY==='auto',JSON.stringify(info));
};
// after delete messages 0; send 8 long messages
for(let i=1;i<=8;i++) await sendChat(`這是一段比較長的測試訊息第${i}句，用來確認訊息不會遮擋卡片或對話框`);
await checkMsg('desktop_8msgs');await shot(`${PREFIX}-chat-messages-desktop.png`);
// mobile 390x844
await open(390,844,true);
await waitFor(`document.querySelector('[data-testid="intro-overlay"]')`,6000);
await sleep(3500);
await realClick('[data-testid="intro-done"]');await sleep(500);
const mAudio=await audioState();bgmRuntime.push({phase:'mobile_after_gesture',...mAudio.dbg});
record('mobile_audio_plays_volume40',mAudio.src.includes('assets/audio/relaxing-calm-loop.mp3')&&mAudio.dbg?.paused===false&&Math.abs(mAudio.dbg.volume-0.4)<=0.02&&mAudio.dbg.currentTime>0.1,JSON.stringify(mAudio.dbg));
const mb=await ev(`(()=>{const pill=document.querySelector('[data-testid="brand-pill"]')?.getBoundingClientRect();const btn=document.querySelector('.top-round')?.getBoundingClientRect();const img=document.querySelector('[data-testid="brand-avatar"]');return{src:img?.getAttribute('src')||'',w:img?.parentElement?.getBoundingClientRect().width||0,brandRight:pill?.right,first:btn?.x};})()`);
record('mobile_brand_head01_layout',mb.src.includes('assets/elves/head-01.png')&&mb.w>=26&&mb.brandRight<=mb.first-4,JSON.stringify(mb));
await shot(`${PREFIX}-intro-mobile.png`);
await shot(`${PREFIX}-mobile.png`);
await sendChat('你好');await sendChat('幫我整理昨天的檔案');
const mt=await ev(`(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim()`);
record('mobile_chat_task_rule',mt==='1',`badge=${mt}`);
for(let i=1;i<=8;i++) await sendChat(`手機測試長訊息第${i}句，確認不會遮擋任務卡與場景頁籤和對話框`);
await checkMsg('mobile_390_8msgs');await shot(`${PREFIX}-chat-messages-390x844.png`);
// small 320x568 & 360x640 message overlap
for(const [w,h] of [[320,568],[360,640]]){
  await open(w,h,true,{skipIntro:true});
  for(let i=1;i<=8;i++) await sendChat(`小螢幕長訊息${i}，確認訊息不遮擋卡片與膠囊`);
  await checkMsg(`mobile_${w}x${h}_8msgs`);await shot(`${PREFIX}-chat-messages-${w}x${h}.png`);
}
// desktop layout regression quick
await open(1440,900,false,{skipIntro:true});
const dl=await ev(`(()=>{const q=s=>{const el=document.querySelector(s);if(!el)return null;const r=el.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:r.width,h:r.height};};const pill=q('[data-testid="brand-pill"]'),btn=document.querySelector('.top-round')?.getBoundingClientRect();return{brandRight:pill?.right,first:btn?.x,badge:(document.querySelector('[data-testid="task-badge"]')?.textContent||'').trim(),chat:q('.chat-bar'),scene:q('[data-testid="scene-tabs"]'),overflow:document.documentElement.scrollWidth<=innerWidth+1};})()`);
record('desktop_layout_regression',dl.brandRight<=dl.first-4&&dl.badge==='0'&&dl.chat.bottom<=900-12&&dl.chat.y-dl.scene.bottom>=15&&dl.overflow,JSON.stringify(dl));
// audition page check
await send('Page.navigate',{url:BASE.replace(/\/$/,'/')+'audition/'});await sleep(1000);
const aud=await ev(`(()=>({lang:document.documentElement.lang,audios:document.querySelectorAll('audio').length,srcs:[...document.querySelectorAll('audio')].map(a=>a.getAttribute('src')||''),text:(document.body.innerText||'').replace(/\\s+/g,' ').trim()}))()`);
record('audition_page_three_candidates',aud.audios===3&&aud.srcs.every(s=>s.includes('meditation-impromptu-0'))&&aud.text.includes('Meditation Impromptu 01')&&aud.text.includes('02')&&aud.text.includes('03')&&aud.text.includes('CC BY 3.0'),JSON.stringify({audios:aud.audios,srcs:aud.srcs}));
await shot(`${PREFIX}-audition-desktop.png`);
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true,screenWidth:390,screenHeight:844});await sleep(400);await shot(`${PREFIX}-audition-mobile.png`);
// compare
const compare=spawnSync('python3',[path.join(ROOT,'scripts','stage17-make-compare.py'),PREFIX],{encoding:'utf8'});
record('compare_images_generated',compare.status===0&&existsSync(path.join(SHOT,`${PREFIX}-compare-desktop.png`))&&existsSync(path.join(SHOT,`${PREFIX}-compare-mobile.png`)),(compare.stdout||'').trim().slice(0,80));
const bgmLog=['=== 第十七階段背景音樂執行期實測 evidence/stage17-bgm-runtime.txt ===',`time=${new Date().toISOString()}`,...bgmRuntime.map((m,i)=>`#${i+1} `+JSON.stringify(m))].join('\n')+'\n';writeFileSync(path.join(EVID,'stage17-bgm-runtime.txt'),bgmLog);
ws.close();const failed=results.filter(r=>!r.ok);report.results=results;report.pass=failed.length===0;report.failed=failed;writeFileSync(path.join(EVID,AUDIT_NAME),JSON.stringify(report,null,2));
console.log(`\n=== STAGE17 UI AUDIT ${report.pass?'PASS':'FAIL'} (${results.length-failed.length}/${results.length}) ===`);if(failed.length)console.log(failed.map(f=>` - ${f.name}: ${f.detail}`).join('\n'));process.exitCode=report.pass?0:1;
}catch(e){console.error('S17_AUDIT_ERR',e.stack||e);process.exitCode=1;}finally{try{process.kill(-child.pid,'SIGKILL');}catch{}setTimeout(()=>process.exit(process.exitCode||0),300);}
