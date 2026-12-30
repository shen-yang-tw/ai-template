#!/usr/bin/env node
/** 第八階段：還原前後預覽截圖與 DOM 特徵稽核（Stage6 app 5b1fdda vs Stage2 587b083 預覽）。 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BEFORE = process.env.S8_BEFORE || 'http://127.0.0.1:8931/?clock=14';
const AFTER = process.env.S8_AFTER || 'http://127.0.0.1:8936/';
const PORT = Number(process.env.S8_PORT || 9399);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SHOT = path.join(ROOT, 'screenshots');
const EVID = path.join(ROOT, 'evidence');
const child = spawn('/usr/bin/google-chrome', ['--headless=new','--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--mute-audio','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',`--remote-debugging-port=${PORT}`,`--user-data-dir=/tmp/opencode/s8-chrome-${process.pid}-${Date.now()}`,'--window-size=1440,900','about:blank'], { stdio: 'ignore', detached: true });
try {
  let wsUrl; for (let i=0;i<90;i++){ try{ const l=await(await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p=l.find(t=>t.type==='page'); if(p){wsUrl=p.webSocketDebuggerUrl;break;} }catch{} await sleep(150); }
  if(!wsUrl) throw new Error('CDP failed');
  const ws=new WebSocket(wsUrl); await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
  let id=0; const pend=new Map(); let consoleErrors=[]; const httpErrors=[];
  ws.addEventListener('message',e=>{const m=JSON.parse(e.data.toString()); if(m.id&&pend.has(m.id)){const{resolve,reject}=pend.get(m.id);pend.delete(m.id);m.error?reject(new Error(m.error.message)):resolve(m.result);} else if(m.method==='Runtime.exceptionThrown'){consoleErrors.push(m.params.exceptionDetails?.text||'exc');} else if(m.method==='Network.responseReceived'){const u=m.params.response.url; if(m.params.response.status>=400 && (u.startsWith('http://127.0.0.1')||u.startsWith('https://shen-yang-tw.github.io'))) httpErrors.push(`${m.params.response.status} ${u}`);} });
  const send=(method,params={})=>new Promise((resolve,reject)=>{const i=++id;pend.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}));});
  const ev=async(expression,awaitPromise=false)=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise,userGesture:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
  const waitFor=async(expr,timeout=15000)=>{const t=Date.now(); while(Date.now()-t<timeout){ if(await ev(`Boolean(${expr})`).catch(()=>false)) return true; await sleep(100);} return false;};
  const shot=async(name)=>{const {data}=await send('Page.captureScreenshot',{format:'png',fromSurface:true}); writeFileSync(path.join(SHOT,name),Buffer.from(data,'base64'));};
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  async function scan(label,url,width,height,mobile){
    consoleErrors=[]; httpErrors.length=0;
    await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile,screenWidth:width,screenHeight:height});
    await send('Page.navigate',{url});
    await waitFor(`document.documentElement.getAttribute('data-kw-ready')==='1' && Boolean(document.querySelector('[data-testid="stage"]'))`,15000);
    await sleep(500);
    for(const sel of ['demo-skip','ai-guide-skip']){ if(await ev(`Boolean(document.querySelector('[data-testid="${sel}"]'))`).catch(()=>false)){ await ev(`document.querySelector('[data-testid="${sel}"]').click()`); await sleep(400); } }
    await sleep(1200);
    await shot(`stage8-${label}-${mobile?'mobile':'desktop'}.png`);
    const info=await ev(`(()=>{ const q=s=>document.querySelectorAll(s).length; const ids=[...document.querySelectorAll('[data-testid]')].map(e=>e.dataset.testid); const body=(document.body.innerText||'').slice(0,2000); return { title:document.title, lang:document.documentElement.lang, ids:[...new Set(ids)], counts:{ input:q('[data-testid="input"]'), dock:q('[data-testid="dock"]'), chatInput:q('[data-testid="chat-input"]'), capabilities:q('[data-testid="capabilities-btn"]'), replay:q('[data-testid="replay-demo-btn"]'), sound:q('[data-testid="sound-btn"]'), shopBtn:q('[data-testid="shop-btn"]'), panorama:q('[data-testid="panorama"]'), characterMale:q('[data-testid="character-male"]'), petCard:q('[data-testid="pet-card"]'), pixi:q('.pixi-spine-actor'), topBtn:q('.top-btn') }, textSample: body.slice(0,400) }; })()`);
    return { url, width, height, screenshot:`screenshots/stage8-${label}-${mobile?'mobile':'desktop'}.png`, consoleErrors:[...consoleErrors], httpErrors:[...httpErrors], ...info };
  }
  const beforeDesktop=await scan('before',BEFORE,1440,900,false);
  const beforeMobile=await scan('before',BEFORE,390,844,true);
  const afterDesktop=await scan('after',AFTER,1440,900,false);
  const afterMobile=await scan('after',AFTER,390,844,true);
  writeFileSync(path.join(EVID,'stage8-restore-dom.json'), JSON.stringify({ time:new Date().toISOString(), beforeDesktop,beforeMobile,afterDesktop,afterMobile },null,2));
  console.log(JSON.stringify({before:{title:beforeDesktop.title,counts:beforeDesktop.counts,text:beforeDesktop.textSample.slice(0,120)},after:{title:afterDesktop.title,counts:afterDesktop.counts,text:afterDesktop.textSample.slice(0,120)}},null,2));
  ws.close();
} catch(e){ console.error('S8_AUDIT_ERR',e.stack||e); process.exitCode=1; } finally { try{process.kill(-child.pid,'SIGKILL');}catch{} setTimeout(()=>process.exit(process.exitCode||0),300); }
