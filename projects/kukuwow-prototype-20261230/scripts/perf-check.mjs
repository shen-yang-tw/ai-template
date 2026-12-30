#!/usr/bin/env node
/** 第三階段效能檢查：4G 冷啟動首屏可互動 ≤3000ms、動畫 FPS ≥50（寫入 evidence/perf.json）。 */
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.E2E_URL || 'http://127.0.0.1:8931/';
const PORT = 9377;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const child = spawn('/usr/bin/google-chrome', ['--headless=new','--no-sandbox','--disable-dev-shm-usage','--mute-audio','--use-gl=angle','--use-angle=gl','--ignore-gpu-blocklist',`--remote-debugging-port=${PORT}`,`--user-data-dir=/tmp/opencode/perf-s3-${Date.now()}`,'--window-size=1440,900','about:blank'], { stdio: 'ignore' });
let wsUrl;
for (let i=0;i<80;i++){ try{ const l=await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); const p=l.find(t=>t.type==='page'); if(p){wsUrl=p.webSocketDebuggerUrl;break;} }catch{} await sleep(150); }
const ws = new WebSocket(wsUrl); await new Promise((r)=>ws.addEventListener('open',r,{once:true}));
let id=0; const pend=new Map(); const hosts=new Set(); const errs=[];
ws.addEventListener('message',(e)=>{ const m=JSON.parse(e.data.toString()); if(m.id&&pend.has(m.id)){const{resolve,reject}=pend.get(m.id);pend.delete(m.id);m.error?reject(new Error(m.error.message)):resolve(m.result);} else if(m.method==='Network.requestWillBeSent'){try{hosts.add(new URL(m.params.request.url).host);}catch{}} else if(m.method==='Runtime.exceptionThrown'){errs.push(m.params.exceptionDetails?.text||'exc');} });
const send=(method,params={})=>new Promise((resolve,reject)=>{const i=++id;pend.set(i,{resolve,reject});ws.send(JSON.stringify({id:i,method,params}));});
const evaluate=async(expression,awaitPromise=false)=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise,userGesture:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.text);return r.result.value;};
await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
await send('Network.setBypassServiceWorker',{bypass:true}).catch(()=>{});
await send('Network.clearBrowserCache');
await send('Network.setCacheDisabled',{cacheDisabled:true});
await send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:(1.6*1024*1024)/8,uploadThroughput:(750*1024)/8});
const t0=Date.now();
const loaded = new Promise((resolve)=>{ const cb=()=>resolve(); const l=[]; l.push(cb); });
await send('Page.navigate',{url:`${BASE}?clock=14`});
for(let i=0;i<400;i++){
  const ok = await evaluate(`document.documentElement.getAttribute('data-kw-ready')==='1' && Boolean(document.querySelector('[data-testid="stage"]')) && Boolean(document.querySelector('[data-testid="panorama"][data-psv-ready="true"] canvas')) && Boolean(document.querySelector('[data-testid="call-sprite-btn"]'))`).catch(()=>false);
  if(ok) break;
  await sleep(25);
}
const interactive4gMs = Date.now() - t0;
const nav = await evaluate(`(()=>{const n=performance.getEntriesByType('navigation')[0]||{}; return {dcl:Math.round(n.domContentLoadedEventEnd||0), load:Math.round(n.loadEventEnd||0)};})()`);
await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
await send('Network.setCacheDisabled',{cacheDisabled:false});
await send('Page.navigate',{url:`${BASE}?clock=14`});
for(let i=0;i<300;i++){
  const ok = await evaluate(`document.documentElement.getAttribute('data-kw-ready')==='1' && Boolean(document.querySelector('[data-testid="call-sprite-btn"]'))`).catch(()=>false);
  if(ok) break;
  await sleep(50);
}
await sleep(400);
if(await evaluate(`Boolean(document.querySelector('[data-testid="demo-skip"]'))`)){ await evaluate(`document.querySelector('[data-testid="demo-skip"]').click()`); await sleep(400); }
if(await evaluate(`Boolean(document.querySelector('[data-testid="ai-guide-skip"]'))`)){ await evaluate(`document.querySelector('[data-testid="ai-guide-skip"]').click()`); await sleep(250); }
await evaluate(`document.querySelector('[data-testid="call-sprite-btn"]')?.click(); true`);
await sleep(800);
const avgFps = await evaluate(`new Promise((resolve)=>{ let frames=0; const start=performance.now(); function tick(now){ frames+=1; if(now-start>=3000){ resolve(Math.round((frames/((now-start)/1000))*10)/10); } else requestAnimationFrame(tick);} requestAnimationFrame(tick); })`, true);
const perf = { time:new Date().toISOString(), base:BASE, interactive4gMs, budgetMs:3000, navTiming:nav, avgFps, fpsTarget:50, networkHosts:[...hosts], consoleErrors:errs, pass: interactive4gMs<=3000 && avgFps>=50 && errs.length===0 && [...hosts].every(h=>h==='' || ['127.0.0.1:8931','shen-yang-tw.github.io'].includes(h)) };
writeFileSync(path.join(ROOT,'evidence','perf.json'), JSON.stringify(perf,null,2));
console.log(JSON.stringify(perf,null,2));
ws.close(); child.kill('SIGTERM');
process.exit(perf.pass?0:1);
