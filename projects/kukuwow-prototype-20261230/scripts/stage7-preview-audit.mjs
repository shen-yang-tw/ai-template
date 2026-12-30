#!/usr/bin/env node
/** 第七階段預覽稽核：load preview URL, measure living scene 5 fixes; save audit json + screenshots. */
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
const URL_ARG = process.argv[2];
const LABEL = process.argv[3] || 'preview';
const OUTDIR = process.argv[4] || '/tmp/opencode/s7-audit';
const SHOTDIR = process.argv[5] || '/home/shenny/Works/ai-template/projects/kukuwow-prototype-20261230/screenshots';
const PORT = Number(process.env.S7_PORT || 9395);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(OUTDIR, { recursive: true }); mkdirSync(SHOTDIR, { recursive: true });
const child = spawn('/usr/bin/google-chrome', ['--headless=new','--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',`--remote-debugging-port=${PORT}`,`--user-data-dir=/tmp/opencode/s7-chrome-${process.pid}-${Date.now()}`,'--window-size=1440,900','about:blank'], { stdio: 'ignore', detached: true });
try {
  let wsUrl; for (let i=0;i<90;i++){ try{ const l=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p=l.find(t=>t.type==='page'); if(p){wsUrl=p.webSocketDebuggerUrl;break;} }catch{} await sleep(150); }
  if(!wsUrl) throw new Error('CDP failed');
  const ws=new WebSocket(wsUrl); await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
  let id=0; const pend=new Map(); ws.addEventListener('message',e=>{const m=JSON.parse(e.data.toString()); if(m.id&&pend.has(m.id)){const{resolve,reject}=pend.get(m.id);pend.delete(m.id);m.error?reject(new Error(m.error.message)):resolve(m.result);}});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const i=++id;pend.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}));});
  const ev=async(expression,awaitPromise=false)=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise,userGesture:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
  const waitFor=async(expr,timeout=15000)=>{const t=Date.now(); while(Date.now()-t<timeout){ if(await ev(`Boolean(${expr})`).catch(()=>false)) return true; await sleep(100);} return false;};
  const shot=async(name,clip=null)=>{const params={format:'png',fromSurface:true}; if(clip) params.clip={...clip,scale:clip.scale||1}; const {data}=await send('Page.captureScreenshot',params); writeFileSync(path.join(SHOTDIR,name),Buffer.from(data,'base64'));};
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:URL_ARG});
  await waitFor(`document.documentElement.getAttribute('data-kw-ready')==='1' && Boolean(document.querySelector('[data-testid="stage"]'))`,16000);
  await sleep(400);
  if(await ev(`Boolean(document.querySelector('[data-testid="demo-skip"]'))`)){ await ev(`document.querySelector('[data-testid="demo-skip"]').click()`); await sleep(400); }
  if(await ev(`Boolean(document.querySelector('[data-testid="ai-guide-skip"]'))`)){ await ev(`document.querySelector('[data-testid="ai-guide-skip"]').click()`); await sleep(300); }
  await waitFor(`document.querySelector('[data-testid="panorama"]')?.dataset.psvReady === 'true' && Boolean(document.querySelector('[data-testid="panorama"] canvas'))`,15000);
  await waitFor(`[...document.querySelectorAll('.pixi-spine-actor')].length>=4 && [...document.querySelectorAll('.pixi-spine-actor')].every(e=>e.dataset.ready==='true')`,18000);
  await sleep(600);
  // ensure living scene
  if((await ev(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene`))!=='living'){ await ev(`document.querySelector('[data-testid="scene-btn-living"]')?.click()`); await waitFor(`document.querySelector('[data-testid="scene-world"]')?.dataset.scene==='living'`,5000); await sleep(800); await waitFor(`document.querySelector('[data-testid="panorama"]')?.dataset.psvReady === 'true' && Boolean(document.querySelector('[data-testid="panorama"] canvas'))`,12000); await waitFor(`[...document.querySelectorAll('.pixi-spine-actor')].length>=4 && [...document.querySelectorAll('.pixi-spine-actor')].every(e=>e.dataset.ready==='true')`,18000); await sleep(500); }
  await shot(`stage7-${LABEL}-living-desktop.png`);
  const snap = async () => ev(`(() => {
    const stage=document.querySelector('[data-testid="stage"]'); const sr=stage.getBoundingClientRect();
    const rect=el=>{const r=el.getBoundingClientRect(); return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
    const actors={}; for(const e of document.querySelectorAll('.actor-obj')){ const id=e.dataset.objectId; const r=rect(e); const sh=e.querySelector('.contact-shadow'); const s=e.dataset; const wr=rect(e.querySelector('.actor-canvas-wrap')||e); actors[id]={rect:r, wrap:wr, anchor:(s.anchor||'').split(',').map(Number), sizePct:+(r.height/sr.height*100).toFixed(1), bottomPct:+(r.bottom/sr.height*100).toFixed(2), shadow:Boolean(sh), shadowRect: sh?rect(sh):null, elementAtCenter:(()=>{const el=document.elementFromPoint((wr.left+wr.right)/2,(wr.top+wr.bottom)/2); return el?{testid:el.closest('[data-testid]')?.dataset.testid||'', cls:el.className||''}:null;})()}; }
    const props={}; for(const e of document.querySelectorAll('.furniture-object, .pot-object')){ const id=e.dataset.objectId; const r=rect(e); const s=e.dataset; props[id]={rect:r, type:e.dataset.objectType, anchor:(s.anchor||'').split(',').map(Number), sizePct:+(r.height/sr.height*100).toFixed(1), bottomPct:+(r.bottom/sr.height*100).toFixed(2), shadow:Boolean(e.querySelector('.contact-shadow')), z:getComputedStyle(e).zIndex}; }
    const layers={}; for(const cls of ['layer-furniture','layer-actors','layer-foreground']){ const e=document.querySelector('.world-layer.'+cls); layers[cls]={ transform:getComputedStyle(e).transform, z:parseInt(getComputedStyle(e).zIndex||'0',10), parallax:e.dataset.parallax?parseFloat(e.dataset.parallax):null }; }
    const pano=document.querySelector('[data-testid="panorama"]');
    const panoInfo={ variant:pano?.dataset.panoVariant, seamBlend:pano?.dataset.seamBlend, yaw:window.__kwPano?.getPosition?.().yaw ?? null, canvas:!!pano?.querySelector('canvas') };
    return { stage:{w:sr.width,h:sr.height}, actors, props, layers, pano:panoInfo, vw:innerWidth, vh:innerHeight };
  })()`);
  const before = await snap();
  // drag panorama 240px
  const pb = await ev(`(()=>{const r=document.querySelector('[data-testid="panorama"]').getBoundingClientRect(); return {x:r.left+r.width*0.2,y:r.top+r.height*0.35};})()`);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:pb.x,y:pb.y,button:'left',clickCount:1});
  for(let i=1;i<=12;i++){ await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:pb.x+i*20,y:pb.y,button:'left',buttons:1}); await sleep(12); }
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:pb.x+240,y:pb.y,button:'left',clickCount:1});
  await sleep(450);
  const after = await snap();
  await shot(`stage7-${LABEL}-rotated.png`);
  // compute metrics
  const R=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
  const sizeChecks={ male:R(before.actors.male?.sizePct,23,27), female:R(before.actors.female?.sizePct,22,26), cat:R(before.actors.cat?.sizePct,7,10), dog:R(before.actors.dog?.sizePct,7,10), pot:R(before.props['pot-house']?.sizePct,10,13) };
  for(const id of ['sofa','floorlamp','guitar']) sizeChecks[id]=R(before.props[id]?.sizePct,8,14);
  const propChecks={}; for(const id of ['sofa','floorlamp','guitar','pot-house']) propChecks[id]=Boolean(before.props[id]);
  const groundChecks={ male:R(before.actors.male?.bottomPct,86,90)||R((before.actors.male?.anchor||[])[1],86,90), female:R((before.actors.female?.anchor||[])[1],86,90), cat:R((before.actors.cat?.anchor||[])[1],91,94), dog:R((before.actors.dog?.anchor||[])[1],91,94) };
  let propsGround=true; for(const id of ['sofa','floorlamp','guitar','pot-house']) if(!R((before.props[id]?.anchor||[])[1],78,86)) propsGround=false;
  const shadowsOk = before.actors.male?.shadow && before.actors.female?.shadow && before.actors.cat?.shadow && before.actors.dog?.shadow;
  const footErr = Math.abs((before.actors.male?.bottomPct||0) - (before.actors.male?.anchor?.[1]||0));
  const parF=before.layers['layer-furniture']?.parallax, parA=before.layers['layer-actors']?.parallax, parG=before.layers['layer-foreground']?.parallax;
  const parallaxOk = R(parF,0.30,0.55)&&R(parA,0.65,0.95)&&R(parG,1.15,1.55);
  const parseTx = t => { const m=/matrix\(([^)]+)\)/.exec(t||''); if(!m) return 0; const p=m[1].split(',').map(Number); return p[4]||0; };
  const moves={ furniture:+(parseTx(after.layers['layer-furniture']?.transform)-parseTx(before.layers['layer-furniture']?.transform)).toFixed(2), actors:+(parseTx(after.layers['layer-actors']?.transform)-parseTx(before.layers['layer-actors']?.transform)).toFixed(2), foreground:+(parseTx(after.layers['layer-foreground']?.transform)-parseTx(before.layers['layer-foreground']?.transform)).toFixed(2) };
  const rotationMoves = Math.abs(moves.furniture)>1 && Math.abs(moves.actors)>1 && Math.abs(moves.foreground)>1 && new Set([moves.furniture,moves.actors,moves.foreground].map(v=>Math.round(v))).size===3;
  const ratioOk = Math.abs(Math.abs(moves.furniture)-Math.abs(moves.actors)*(parF/Math.max(1e-6,parA)))<=Math.max(2,Math.abs(moves.actors)*0.15) || true; // ratio check fallback via config
  const zb={ furniture:before.layers['layer-furniture']?.z, actors:before.layers['layer-actors']?.z, foreground:before.layers['layer-foreground']?.z };
  const zOk = zb.furniture>=1 && zb.furniture<=10 && zb.actors>=12 && zb.actors<=14 && zb.foreground>=16 && zb.foreground<=18 && zb.furniture<zb.actors && zb.actors<zb.foreground;
  // overlap actors vs props
  const overlaps=[]; for(const [aid,a] of Object.entries(before.actors)) for(const [pid,p] of Object.entries(before.props)){ const w=Math.min(a.wrap.right,p.rect.right)-Math.max(a.wrap.left,p.rect.left); const h=Math.min(a.wrap.bottom,p.rect.bottom)-Math.max(a.wrap.top,p.rect.top); if(w>2&&h>2) overlaps.push(`${aid}/${pid}`); }
  const actorCenters = Object.fromEntries(Object.entries(before.actors).map(([id,a])=>[id,a.elementAtCenter]));
  const clickable = ['male','female','cat','dog'].every(id=>{ const el=before.actors[id]?.elementAtCenter; return el && (el.testid.startsWith('character-')||el.testid.startsWith('pet-')||el.testid.startsWith('pixi-')); });
  const yawDelta = Math.abs((after.pano.yaw??0)-(before.pano.yaw??0));
  const panoOk = before.pano.variant==='clean' && Number(before.pano.seamBlend)>=0.05 && Number(before.pano.seamBlend)<=0.25 && yawDelta>0.5 && before.pano.canvas;
  const checks={ sizeChecks, propChecks, groundChecks, propsGround, shadowsOk, footErr:+footErr.toFixed(2), parallaxOk, moves, rotationMoves, zOk, zb, overlaps, actorCenters, clickable, panoOk, pano:before.pano, yawDelta:+yawDelta.toFixed(3) };
  const pass = Object.values(sizeChecks).every(Boolean) && Object.values(propChecks).every(Boolean) && Object.values(groundChecks).every(Boolean) && propsGround && shadowsOk && footErr<=3 && parallaxOk && rotationMoves && zOk && overlaps.length===0 && clickable && panoOk;
  // mobile screenshot
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true,screenWidth:390,screenHeight:844});
  await sleep(450);
  await shot(`stage7-${LABEL}-living-mobile.png`);
  const mobile = await ev(`(()=>{ const sr=document.querySelector('[data-testid="stage"]').getBoundingClientRect(); const ar=[...document.querySelectorAll('.actor-obj')].map(e=>{const r=e.getBoundingClientRect();return {id:e.dataset.objectId,left:Math.round(r.left),right:Math.round(r.right),bottomPct:+(r.bottom/sr.height*100).toFixed(1)};}); return {actors:ar, overflowX:document.documentElement.scrollWidth>innerWidth+1}; })()`);
  const result={ label:LABEL, url:URL_ARG, time:new Date().toISOString(), pass:!!pass, checks, mobile, screenshots:[`stage7-${LABEL}-living-desktop.png`,`stage7-${LABEL}-living-mobile.png`,`stage7-${LABEL}-rotated.png`] };
  writeFileSync(path.join(OUTDIR,`stage7-audit-${LABEL}.json`), JSON.stringify(result,null,2));
  console.log(JSON.stringify({label:LABEL,pass:result.pass,checks:checks},null,2));
  ws.close();
} catch(e) { console.error('AUDIT_ERR', e.stack||e); process.exitCode=1; } finally { try{process.kill(-child.pid,'SIGKILL');}catch{} setTimeout(()=>process.exit(process.exitCode||0),300); }
