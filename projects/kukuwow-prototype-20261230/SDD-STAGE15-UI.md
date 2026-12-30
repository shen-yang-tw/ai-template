# SDD-STAGE15-UI — 酷酷窩 ui-stage1 四項體驗修正（品牌小精靈頭部最大化、開場台詞卡片齊左＋頭像垂直居中、刪除重看文字、舒壓療癒音樂預設開啟；公開獨立路徑預覽，不覆蓋正式站）

> 撰寫者：專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）。
> 依據使用者指令（2026-12-31 第十五階段）：工人只能使用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；不准用付費工人，付費只給兩位監督者，花費逐項附證據。監督者：工廠 DeepSeek V4.1（`openrouter/deepseek/deepseek-v4.1-flash`）、專案 `deepseek-v4.1-flash-1214`（`openrouter/deepseek/deepseek-v4.1-flash-1214`），不用 Qwen。預覽部署公開連結用不同路徑（`https://shen-yang-tw.github.io/ai-template/ui-stage1/`），不准覆蓋正式站（`https://shen-yang-tw.github.io/ai-template/`），不准再給本機網址。
> 修：①左上角網站名稱的小精靈**不要有圓框、只能有頭部、放到最大**；②開場小精靈台詞卡片**文字齊左**、**刪除「正在重看短劇…」**、**上方要有小精靈頭不要有身體**、**小精靈頭與卡片整體垂直居中**；③製作**舒壓療癒背景音樂**取代原背景音效並**預設開啟聲音**。附公開預覽。
> 隱私等級：**T1 一般／公開**。基準 commit：`1044441`（第十四階段交付）。

## 1. 需求與精確規格

### 1.1 左上角品牌小精靈：無圓框、只有頭部、最大化
- `[data-testid="brand-pill"]` 內之 `.brand-avatar` 不再有圓形外框／背景／邊框：`border:none; background:transparent; border-radius:0; box-shadow:none; overflow:hidden;`（僅以矩形裁切，不顯示任何框線或底色）；內含 `<img data-testid="brand-avatar" src={`${BASE}/assets/sprite.webp`} alt="小精靈頭像" />`（沿用既有 sprite.webp，sha256 `48fc56101a449469122b5e75b65570356cb3b81e1ff0b7899eec65c2c2bc1759` 不變）。
- **只顯示頭部（含帽子與臉），不得顯示身體／翅膀／腰帶**：`.brand-avatar` 以固定方形尺寸＋`position:relative; overflow:hidden;` 裁切，img 使用 `position:absolute; width:210.53%; height:210.53%; max-width:none; left:-52.63%; top:-13.16%;`（等效裁切原圖 400×400 的 x=100..290、y=25..215 頭部區域）或等效裁切；不得改用圓形 `border-radius:50%`。
- **尺寸放到最大（在品牌膠囊／不與按鈕重疊前提下）**：
  - 桌機 ≥768px：`.brand-avatar` 52×52px；`.brand-pill` padding 6px 16px 6px 8px、gap 8px；`.brand-name` 24px。
  - 381–767px：`.brand-avatar` 26×26px；`.brand-pill` left 6px、top 10px、padding 2px 4px、gap 2px；`.brand-name` 12px；`.top-buttons` gap 6px right 6px。
  - ≤380px：`.brand-avatar` 30×30px；`.brand-text` 以 sr-only 隱藏（DOM 保留「酷酷窩」「動畫小樣原型」）；`.brand-pill` left 4px、padding 3px、gap 0；`.top-buttons` gap 6px right 3px（341–380px 品牌右緣與第一顆按鈕仍 ≥4px）。
  - ≤340px：`.brand-avatar` 24×24px；`.brand-pill` left 3px、padding 3px；`.top-buttons` gap 3px right 3px。
- 稽核：brand-avatar 可見、已載入、naturalWidth>0、src 含 assets/sprite.webp、asset sha256 不變；`.brand-avatar` computed `border-radius` 為 0px、`border-style` none／border-width 0px、背景透明（無可見圓框）；img computed width ≥ 2× wrapper 寬且 top/left 為負（頭部裁切有效）；桌機 wrapper ≥52px、390px ≥26px、360px ≥30px、320px ≥24px；品牌章與小精靈／氣泡／按鈕零交集、品牌右緣 ≤ 第一顆按鈕−4px；截圖 `stage14` 對照與 `stage15-brand-head-{desktop,mobile}.png`。

### 1.2 開場台詞卡片：文字齊左、無「正在重看短劇…」、上方小精靈頭（無身體）、頭＋卡片整體垂直居中
- **刪除「正在重看短劇…」**：`page.tsx` 內不得再出現字串「正在重看短劇」或「正在重看短劇…」；點 `replay-btn` 只開啟同一開場浮層（不再加任何「正在重看」文字）；整個 `document.body.innerText`／`textContent` 在首次與重看狀態都不得含「正在重看短劇」。按鈕本身「重看短劇」label 保留（不含「正在」）。
- **上方小精靈頭（不要身體）**：intro overlay 內新增 `.intro-stack` 包住上方 `.intro-head` 與下方 `.intro-card`：
  - `<div className="intro-head" data-testid="intro-head"><img data-testid="intro-head-img" src={`${BASE}/assets/sprite.webp`} alt="小精靈頭部" /></div>`；無圓框、無背景、無邊框；以與 1.1 相同頭部裁切（img width/height 210.53%、left -52.63%、top -13.16%、wrapper overflow hidden）；**只能有頭部，不得看到身體、翅膀或腰帶**。
  - `.intro-head` 尺寸：桌機 104×104px；≤767px 84×84px；≤380px 72×72px；≤340px 60×60px；`flex-shrink:0`。
- **文字齊左**：`.intro-card` 改 `text-align:left; align-items:stretch;`，`.intro-elf-line`（`[data-testid="intro-elf-line"]`）`text-align:left;`；`h2` 可居中；`intro-done` 按鈕 `align-self:center`。稽核 computed `text-align` 為 `left`。
- **整體垂直居中**：`.intro-overlay` 保持 `display:flex; align-items:center; justify-content:center; padding: calc(16px + safe-top) 16px calc(104px + safe-bottom)`；`.intro-stack { display:flex; flex-direction:column; align-items:center; gap:10px; width:100%; max-height: calc(100dvh - 132px - env(safe-area-inset-bottom, 0px)); }`；`.intro-card { width:min(440px,100%); flex:1 1 auto; min-height:0; max-height:none; overflow-y:auto; }`（卡片內容超長時可捲動，head 不壓縮）。
- 稽核（桌機 1440×900、手機 390×844、360×640、320×568）：
  1. `intro-head` 與 `intro-head-img` 可見、已載入、無圓框（border-radius 0px、背景透明、border none）、wrapper 尺寸 ≥ 規格、img 為 210.53% 裁切（只顯示頭部）；
  2. `intro-stack` 垂直中心（top+bottom）/2 與 overlay 可用內容區中心（padding-top 與 H−padding-bottom 之中點）誤差 ≤12px（整體垂直居中）；head 完整在 stack 上方、卡片在 head 下方、head 與 card 不重疊；
  3. `intro-elf-line` textContent 逐字等於使用者指定台詞全文（沿用第十三階段唯一正本，含「生活 、一起變老」半形空格與引號）、computed textAlign === 'left'；
  4. 等待 3.5 秒（桌機與手機）仍不自動關；`body.innerText`／`textContent` 不含「正在重看短劇」；
  5. 卡片與 chat-bar 仍同時完整顯示（延續第十四階段：零重疊、gap≥8、chat-bar 可操作）；
  6. 點 replay-btn 開啟浮層，head＋card 同樣齊左且無「正在重看短劇」、等待 1.2 秒不自動關、關閉後聊天歷史不變；截圖 `stage15-intro-{desktop,mobile,intro-360x640}.png`、`stage15-replay-{desktop,mobile}.png`。

### 1.3 舒壓療癒背景音樂（取代原音效）＋預設開啟聲音
- **音樂風格（Web Audio 合成，無外部音檔／CDN）**：改寫 `ui-stage1/src/lib/bgm.ts` 為柔和療癒的 C 大調五聲音階慢板旋律（鋼琴感 sine/triangle 柔和音符）＋溫暖 pad＋低通濾波（lowpass ~1600Hz），節奏放慢（每 1.8 秒一個樂句／音符），長 attack 0.25–0.35s、長 release 2.2–3.0s、峰值 0.35–0.55，避免刺耳；每 4 拍加入 130.81/196/261.63Hz 低音量 pad；主音量 `masterGain = clamp(volume,0,1) × 0.35`（預設 70% → 0.245）；訊號鏈 `masterGain → lowpass filter → AnalyserNode(fftSize 256) → destination`；`createBgmController()` 提供 `start/stop/setVolume/isRunning/getState`（getState 回 `ctxState, running, volume, masterGain, level`，level 為 analyser RMS）。全部 try/catch 靜默不得 console error。取代第十四階段舊的短促和弦音效（不再使用 130.81/164.81/196/261.63 同時 1.4 秒循環的舊 chord）。
- **預設開啟聲音**：`soundOn` 初始 `true`、`musicOn` 初始 `false`（尚未有手勢所以實際 AudioContext 尚未播放）、`userMutedRef` 初始 `false`。
  - 初始 UI：聲音按鈕 `[data-testid="sound-btn"]` 文字「關閉聲音」、`aria-label="關閉聲音"`、`aria-pressed="true"`；`<main data-music="on">`；`[data-testid="bgm-status"]` 文字「背景音樂已開啟（等待首次互動）」（sr-only）；`__kwBgmDebug()`：`soundOn===true, musicOn===false, userMuted===false, running===false`。
  - **首次任何 pointer 手勢**（`onPointerDownCapture` 於 main；目標不在 sound-btn 時）：若 `soundOn && !userMutedRef.current && !musicOn` → `startMusic(); setMusicOn(true);`；在該手勢同步建立／resume AudioContext 並立即播放第一個療癒樂句。
  - 首次手勢後：`data-music="on"`、按鈕文字「關閉聲音」、`aria-pressed="true"`、`bgm-status` 文字「背景音樂播放中」、`__kwBgmDebug()`：`ctxState==='running'`、`running===true`、`masterGain>=0.2`（約 0.245）、`level>0.002`。
  - 聲音按鈕 onClick：若 `soundOn`（目前開啟）→ `stopMusic(); setSoundOn(false); musicOn=false; userMutedRef.current=true; showHint('背景音樂已關閉')`，按鈕文字「開啟聲音」、`aria-pressed="false"`、`data-music="off"`、`bgm-status`「背景音樂已關閉」、`running===false`；若 `!soundOn` → `startMusic(); setSoundOn(true); setMusicOn(true); userMutedRef.current=false; showHint('背景音樂已開啟')`，按鈕文字「關閉聲音」、`aria-pressed="true"`、`data-music="on"`、`bgm-status`「背景音樂播放中」、`running===true`、`level>0.002`。使用者按聲音鈕關閉後，其他手勢不自動重開。
  - 音量滑桿同步 `setVolume(volume/100)`（70% gain 0.245、40% 0.14±0.01、80% 0.28）；卸載 stop。
- **必須通過的實測（Chrome headless＋`--autoplay-policy=no-user-gesture-required`＋CDP 真實 pointer 點擊）**：
  1. 首次載入 intro 未互動：按鈕「關閉聲音」、`aria-pressed=true`、`data-music="on"`、bgm-status 含「已開啟」、debug `soundOn=true, running=false`。
  2. 真實 pointer 點 intro「看完了，開始吧」後 **≤30ms**：`ctxState==='running'`、`running===true`；500ms 後：按鈕「關閉聲音」、`aria-pressed=true`、`data-music="on"`、bgm-status「背景音樂播放中」、`masterGain>=0.2`、`level>0.002`；寫入 `evidence/stage15-bgm-runtime.txt`。
  3. 第二獨立佐證：`OfflineAudioContext` 以新療癒樂句同參數（五聲音階音符＋pad＋lowpass 等效、gain 0.245）渲染 1 秒，buffer RMS **>0.01**（記錄 offlineRms）。
  4. 真實 pointer 點 sound-btn 一次：關閉（按鈕「開啟聲音」、`aria-pressed=false`、`data-music="off"`、status 已關閉、running=false、hint「背景音樂已關閉」）；再點一次：開啟（按鈕「關閉聲音」、aria-pressed true、data-music on、status 播放中、≤30ms running、500ms level>0.002、hint「背景音樂已開啟」）。
  5. 重新整理頁面（已看過 intro 不顯示）：初始按鈕「關閉聲音」、data-music on、debug running=false；真實點聊天框後 ≤30ms running、500ms level>0.002。
  6. 音量 40%→70%：gain ≈0.14→0.245；手機 390×844 首次點 intro-done 同樣自動播放（≤30ms running、500ms level>0.002）；無 console error／外部請求；靜態檢查 bgm.ts 含 `AudioContext`、`AnalyserNode`、`BiquadFilterNode` 或 `createBiquadFilter`、無外部音檔 URL、「0.35」。

### 1.4 回歸與保留
- 保留第十四階段全部：6 按鈕卡片＋對話框同時完整顯示（z-index 70、零重疊）、面板/開場可操作、開場台詞全文逐字等看完（3.5 秒不自動關）、底部對話框安全間距（320×568～412×915 100dvh+safe-area）、Logo 小精靈不重疊（以新頭部裁切重新驗證）、膠囊間距、提示條不遮擋、卡片不被切、工程師終端機 icon、商店/場景/聊天歷史/設定六列可點鍵盤、四面板內容；正式站 app 不改。

## 2. 修改範圍與技術
- 修改：`ui-stage1/src/app/page.tsx`、`ui-stage1/src/app/globals.css`、`ui-stage1/src/lib/bgm.ts`（工人執行；只寫程式、不得生圖或新增圖片／音檔）；專案監督者新增 `scripts/stage15-ui-audit.mjs`、`scripts/stage15-make-compare.py`、證據與文件。
- 不得變更：正式站 app 檔案、`reference/`、`projects/kukuwow/`；無外部網路資源。技術棧：Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind CSS 3.4.1、靜態輸出。

## 3. 驗收標準（可程式化）
- `scripts/stage15-ui-audit.mjs` 本機與公開站各跑一次全部 PASS（`evidence/stage15-ui-audit.json`、`stage15-deploy-audit.json` `pass=true`）：
  1. **品牌頭部**：依 §1.1 驗證無圓框、頭部裁切、最大化尺寸、asset sha256=48fc56101a449469122b5e75b65570356cb3b81e1ff0b7899eec65c2c2bc1759、多視窗 Logo/按鈕零交集；截圖 `stage15-brand-head-{desktop,mobile}.png`。
  2. **intro**：依 §1.2 六點（head 無圓框/頭部裁切/可見、stack 垂直中心誤差 ≤12px、head 與 card 零重疊、elf 台詞逐字相等、textAlign left、`body.innerText`/`textContent` 不含「正在重看短劇」、等 3.5 秒不自動關、replay 同測 1.2 秒、卡片與 chat-bar 零重疊）；四視窗（1440×900、390×844、360×640、320×568）。
  3. **BGM 預設開啟＋療癒音樂**：依 §1.3 六點實測（初始 soundOn true/按鈕關閉聲音/running false；首次真實手勢 ≤30ms running、500ms masterGain>=0.2、level>0.002；OfflineAudioContext offlineRms>0.01；sound 關/開；重整後點聊天框自動播放；音量 40→70 gain；手機同測）；寫入 `evidence/stage15-bgm-runtime.txt`；無 console error／外部請求；靜態檢查療癒參數（lowpass、五聲音階、不在 1.4 秒舊 chord）。
  4. **回歸**：第十四階段六按鈕卡片+對話框零重疊、intro 指定台詞全文、底部對話框四種手機視窗安全間距、Logo 八視窗、提示條不遮擋、卡片不被切、工程師終端機 icon、商店/場景/聊天/設定/四面板、console/HTTP/外部請求 0；另保留版型量化退件門檻（位置範圍＋compare 圖＋Visual<16/20 退回，沿用第十四階段定義）。
- 截圖：`stage15-{desktop,mobile,intro-desktop,intro-mobile,intro-360x640,brand-head-desktop,brand-head-mobile,replay-desktop,replay-mobile,panel-{help,shop,engineer,settings}-{desktop,mobile},mobile-390x844,mobile-360x640,mobile-320x568,compare-desktop,compare-mobile}.png`；公開站重拍 `stage15-deploy-*.png`。
- `npx tsc --noEmit`（root、ui-stage1）exit 0；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0。
- 正式站未覆蓋：root HTTP 200、HTTP bytes 長度與部署前相等（前階段 25745 bytes，以部署前後相等為準）、特徵 shop-btn=1/panorama=7/top-btn=11/酷酷窩≥7 前後一致、不含 ui-stage1、差分正規化 build id/chunk 後相同；正式站 app 凍結點 `5b1fdda`（fix(stage6)）`git diff 5b1fdda..HEAD -- src public package.json next.config.mjs` 為空；本階段回滾基準 `1044441`；`evidence/stage15-official-unchanged.txt`。
- 獨立評分：工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（不用 Qwen）規格 ≥95 PASS、驗收 ≥90 PASS、交付 ≥90 PASS；證據 `evidence/stage15-*-score-deepseek.json`。
- **開工前四項硬閘門**：`preflight_registry_check.py`／`supervisor_selection_check.py`／`supervisor_strength_check.py`／`supervisor_preference_check.py` 全 PASS 存 `evidence/stage15-preflight.txt`；`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS；registry 含 `USER_SUPERVISOR_OVERRIDE_NO_QWEN=1`。
- 免費先用完再付費：工人僅三指定免費模型（`evidence/stage15-worker-chain.json` fallbackModels 恰 3 個免費、無付費候選；`stage15-free-before-paid.txt` PASS 且 paid in chain=[]）；無付費工人；付費只給兩位監督者；嚴禁監督者兼任工人；三免費皆不可用時停止派工回報，不得用付費／名單外模型。工人煙霧判準：40 秒內回覆含 `SMOKE_OK 6*7=42`、cost 0、原始 JSON 留存。

## 4. 測試與稽核計畫
- 先 typecheck、build；本機 nohup 伺服器（僅內部稽核截圖用，PID／日誌 `/tmp/opencode/stage15-local.pid`、`/tmp/opencode/stage15-local.log`，不列入交付連結）；跑 `node scripts/stage15-ui-audit.mjs`；目視截圖；公開站重跑並重拍；弱掃／閘門同前；每階段 commit＋push main。

## 5. 部署（公開獨立路徑、不覆蓋正式站、不給本機網址）
- 公開預覽：**`https://shen-yang-tw.github.io/ai-template/ui-stage1/`**；正式站 `https://shen-yang-tw.github.io/ai-template/` 不得被覆蓋。
- 交付只提供公開預覽連結，不得以 `http://127.0.0.1` 或 `http://192.168.x.x` 作為交付連結；公開提醒：知道連結的人都能看，請勿輸入機密或個資。

## 6. 監督者、工人與花費
- 監督者（使用者指定，不用 Qwen）：工廠 `openrouter/deepseek/deepseek-v4.1-flash`（strong，付費；smoke `evidence/stage15-factory-smoke.json` 會話 `ses_d37660b59ffe2VA6Er093pKCdb`，cost US$0.001028272）；專案 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話）。
- 工人白名單僅 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；三模型 smoke 皆存 `evidence/stage15-smoke-*.json`（iceman PASS cost0 `ses_d376600d4ffeiLIwrfQVp1H7kv`、hy4 PASS cost0 `ses_d3765f06effesabf62xASo86iM`、glm-5.3:free PASS cost0 `ses_d3765cd37ffeJze3ONhu567L7e`）；實際 UI 由白名單免費工人執行（`evidence/stage15-worker-ui.json`、`stage15-worker-model.txt`）；無付費工人。
- 花費證據 `evidence/stage15-cost-evidence.txt`：逐項列 DeepSeek V4.1 工廠監督 smoke／規格／驗收／交付 step_finish cost 與會話 ID、專案監督者本階段唯讀 SQLite 查詢成本、工人 smoke／實作 cost（0）；不得編造。

## 7. 交付物與回滾
- 公開預覽連結＋公開提醒；截圖（品牌頭部、intro 頭像+齊左卡片+垂直居中、replay、面板+對話框、多尺寸手機、操作後、版型圖並排、公開站版）。
- `README-DELIVERY-STAGE15-UI.md`、`HANDOVER-STATE.md` 第十五階段、`TDD.md` 第十五階段、`evidence/` 全套證據（preflight、factory smoke、smoke、worker、spec/acceptance/delivery 評分、成本、稽核、bgm runtime、部署、正式站未覆蓋、全廠／總閘門、手機通知、旗標）。
- 回滾：開工前備份 `/tmp/opencode/backup-stage15/src`；基準 commit `1044441`；本階段 commit 可 `git revert`。
- 已知限制：背景音樂為 Web Audio 合成（無外部音檔），以 Chrome headless＋Analyser 與 OfflineAudioContext 客觀量測，無實機人耳／Edge 獨立二進位；開場／商店／場景／聊天／設定為本地示範狀態（localStorage），無真實 API／扣款／語音；無實機手機（CDP 多視窗模擬＋公開站實拍）。
