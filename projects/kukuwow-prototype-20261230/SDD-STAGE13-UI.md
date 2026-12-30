# SDD-STAGE13-UI — 酷酷窩 ui-stage1 四項關鍵體驗修正（公開獨立路徑預覽，不覆蓋正式站）

> 撰寫者：專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）。
> 依據使用者指令（2026-12-31 第十三階段）：工人只能使用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；不准用付費工人，付費只給兩位監督者，花費逐項附證據。監督者：工廠 DeepSeek V4.1（`openrouter/deepseek/deepseek-v4.1-flash`）、專案 `deepseek-v4.1-flash-1214`（`openrouter/deepseek/deepseek-v4.1-flash-1214`），不用 Qwen。預覽部署公開連結用不同路徑（`https://shen-yang-tw.github.io/ai-template/ui-stage1/`），不准覆蓋正式站（`https://shen-yang-tw.github.io/ai-template/`），不准再給本機網址。
> **使用者在多次修改後仍未改善，本階段四項務必以實測證明做到**：①Edge/Chrome 底部膠囊對話框完整顯示並留安全間距；②開場用指定小精靈台詞**全文**等看完（不自動關閉）；③Logo 小精靈不重疊；④背景音樂**真有聲**。
> 隱私等級：**T1 一般／公開**（無個資、無帳號、無後端、無外部追蹤、無外部音檔／圖片下載）。基準 commit：`1cbe86c`（第十二階段交付）。

## 1. 需求與精確規格

### 1.1 Edge/Chrome 底部膠囊對話框完整顯示＋安全間距
- `.scene-root` 高度使用動態視窗高度：`height: 100vh; height: 100dvh;`（不支援 dvh 的瀏覽器回退 100vh），寬度 `width: 100vw; max-width: 100%; overflow: hidden;`；`<meta name="viewport">` 保留 `viewport-fit=cover`。
- 手機（≤767px）：
  - `.chat-bar`：`bottom: calc(16px + env(safe-area-inset-bottom, 0px));`、`width: calc(100vw - 24px); max-width: calc(100vw - 24px); box-sizing: border-box;`；內含 `.chat-mic`（≥42px）、`.chat-input`（`flex:1; min-width:0;`）、`.send-btn`（≥46px）；全部控制項完整在 `.chat-bar` 內且不被裁切。
  - `.scene-tabs-wrap`：`bottom: calc(104px + env(safe-area-inset-bottom, 0px));`
  - `.shelf-card`：`bottom: calc(168px + env(safe-area-inset-bottom, 0px));`
  - `.chat-reply`：`bottom: calc(150px + env(safe-area-inset-bottom, 0px)); max-height: clamp(90px, calc(100dvh - 560px), 190px); min-height: 0; overflow-y: auto;`（320×568 時高度至少 90px 可讀 1 則完整或可捲動，不遮擋卡片）。
  - `.chat-bar` 與場景頁籤垂直間距 ≥16px；`.chat-bar` 底邊與視窗底部安全距離 ≥12px（在無 safe-area 的模擬環境為 16px）。
- **必須通過以下手機視窗實測（Chrome headless/Chromium CDP，涵蓋 Chrome 與 Edge 同引擎；另外檢查 CSS 實際含 `100dvh` 與 `env(safe-area-inset-bottom)`、`viewport-fit=cover`，並以動態可視高度 320×568／360×640 模擬工具列縮減）**：**320×568、360×640、390×844、412×915**；在每個視窗都確認：
  1. `.chat-bar` bounding box 完整在視窗內（left≥8、right≤W−8、bottom≤H−12（距底至少 12px）、bottom≥H−40、top≥0），`height≥54px`；
  2. 麥克風、輸入框、送出鈕 bounding box 全部在 `.chat-bar` 內，輸入框寬度 ≥100px，無元素超出 `.chat-bar` 或重疊；
  3. `.scene-tabs` 與 `.chat-bar` 不重疊且垂直 gap ≥16px；`.shelf-card`、`.task-card` 與 `.chat-bar`、`.scene-tabs` 零交集；場景頁籤與卡片完整在視窗內；
  4. `document.documentElement.scrollWidth <= innerWidth + 1`；`.scene-root` 計算高度等於視窗可視高度（±1px）；
  5. 視窗高度 568 時聊天回覆區（1 則與 4 則訊息）仍不遮擋卡片與對話框，且 `.chat-reply` 有效高度 ≥80px、可捲動、至少能看到 1 則完整訊息（`scrollHeight` 可大於 `clientHeight` 但 `overflow-y:auto`）。
- 截圖：`screenshots/stage13-mobile-390x844.png`、`stage13-mobile-360x640.png`、`stage13-mobile-320x568.png`（含底部對話框完整與安全間距）。

### 1.2 開場用指定小精靈台詞全文等看完
- 開場浮層 `[data-testid="intro-overlay"]`（role=dialog aria-modal=true）首次載入（localStorage 無 `kw_stage1_intro_seen_v1='1'`）顯示；`.intro-card` 內以 **單一文字元素** `[data-testid="intro-elf-line"]` 呈現以下**指定台詞全文**。**唯一正本為使用者 2026-12-31 第十三階段訊息逐字原文（包含外層「」與內層「」、以及「生活 、一起變老」中「生活」與「、」之間的一個半形空白）；舊版 SDD-STAGE4.md／i18n.ts／e2e.mjs 的舊文案不再適用，不得以舊文案複寫。** 字元必須完全一致，不得省略、改寫、截斷或拆成不同文字元素：
```
哈囉！你是不是覺得現實生活中好像有太多AI工具一直不斷出現，而且還一直在持續增加，甚至還需要一直不斷地學習這些新工具，但是從現在開始，你不用再浪費時間了！這些你通通都可以不用學！就讓小精靈我來替你學習這些AI工具，你只要告訴我一聲，你有什麼需求，我就可以使用魔法變出來喔！你要永遠記得：「AI工具一直換，這個家永遠不會！而且一直在這裡陪伴你成長生活 、一起變老！」
```
- 卡片標題保留「酷酷窩」；按鈕 `[data-testid="intro-done"]` 文字「看完了，開始吧」（可見、可點、min-height≥44px、完整在卡片與視窗內）。
- **等待規則**：沒有任何自動關閉 timer；開啟後等待 **3.5 秒**仍必須可見（桌機 1440×900 與手機 390×844 都要實測）；只有按下「看完了，開始吧」才關閉並寫入 localStorage `kw_stage1_intro_seen_v1='1'`。重新整理後不再自動顯示。
- `.intro-card`：`max-height: calc(100dvh - 32px); overflow-y:auto;` 文字全文可讀（若需捲動可捲動，不得被 `overflow:hidden` 截掉），按鈕不被裁切；在 320×568、360×640、390×844、1440×900 視窗內實測：`intro-elf-line` textContent 含指定全文、`.intro-card` 無水平溢出、將 `.intro-card` 捲到底（若可捲動）後 `intro-done` bounding box 完整在卡片與視窗內且可點；初始不需捲動即可見按鈕或捲動後可見皆可。
- 重看短劇按鈕 `[data-testid="replay-btn"]`：點擊開啟同一浮層（重看模式），加一行「正在重看短劇…」，**仍顯示同一段指定台詞全文**，按鈕「看完了」，等待 1.2 秒仍不自動關；關閉後聊天歷史不變、不改寫首次已讀以外的狀態（首次已看過才點重看時 seen 保持 1）。
- 稽核以 `textContent.includes(EXACT_LINE)` 完全比對；截圖 `stage13-intro-desktop.png`、`stage13-intro-mobile.png`、`stage13-intro-360x640.png`。

### 1.3 Logo 小精靈不重疊
- 在 320×568、360×640、390×844、412×915、768×1024、1024×768、1280×720、1440×900 所有視窗：
  - `brand-pill` 與 `sprite`、`bubble-main`、`bubble-sub`、`top-buttons` bounding box 交集皆為 0；
  - 品牌章右緣 ≤ 第一顆頂部按鈕左緣 − 4px；
  - 頂部六按鈕全部在視窗內、寬高 ≥44px、相鄰 gap：≥768px ≥10px；381–767px ≥6px；≤380px ≥6px；≤340px ≥3px；彼此不重疊；
  - 小精靈與氣泡不含品牌章、不被提示條或底部對話框遮擋；無水平溢出。
- 延續第十二階段窄螢幕規則（≤380px 品牌文字視覺隱藏但 DOM 保留；≤340px 縮小品牌章）。

### 1.4 背景音樂真有聲（修正按鈕語意與音訊輸出）
- 修改 `ui-stage1/src/lib/bgm.ts`（Web Audio API 合成，無外部音檔／CDN／網路）。`createBgmController()` 必須提供 `start()`、`stop()`、`setVolume(0..1)`、`isRunning()`、`getState()`：
  - 內部建立 `AudioContext`、`masterGain`（初始 gain = volume × **0.22**，volume 預設 0.7 → gain ≈0.154）、`AnalyserNode`（fftSize 256）串接 `masterGain → analyser → destination`；`start()` 必須同步建立 context、如 `state==='suspended'` 呼叫 `ctx.resume()`、立即播放第一組可聽音符（正弦波／三角波和弦＋低音，frequencies 約 130–440Hz，peak gain 0.45–0.8，fade 0.1–1.8s）並每 1.4 秒循環琶音；`stop()` 清 timer 並 suspend／靜音；`getState()` 回傳 `{ ctxState, running, volume, masterGain, level }`，其中 `level` 由 analyser 的時域資料計算 RMS（0–1），無資料時 0。
  - 所有操作 try/catch 靜默，不得 console error／未捕捉 rejection。
- `page.tsx` 修正聲音按鈕語意（**解決過去按第一下反而變靜音、聽不到的問題**）：
  - state `soundOn` 初始 `false`、`musicOn` 初始 `false`；`<main data-music={musicOn ? 'on' : 'off'}>`；隱藏 `<span data-testid="bgm-status" className="sr-only">{musicOn ? '背景音樂播放中' : '背景音樂已關閉'}</span>`。
  - **移除** `onPointerDownCapture` 自動啟動（避免與按鈕切換互相抵銷）。
  - 聲音按鈕 `[data-testid="sound-btn"]` 初始：文字「開啟聲音」、`aria-pressed="false"`、`aria-label="開啟聲音"`；**第一次點擊（單一 onclick 內同步）**：`startMusic()`（建立／resume AudioContext＋音量同步＋setMusicOn(true)）並 `setSoundOn(true)`；顯示文字改「關閉聲音」、`aria-pressed="true"`、`aria-label="關閉聲音"`、`data-music="on"`、`bgm-status` 文字「背景音樂播放中」。**第二次點擊**：`stopMusic()`、`setSoundOn(false)`，文字回「開啟聲音」、`aria-pressed="false"`、`data-music="off"`、`bgm-status`「背景音樂已關閉」。再點第三次可再次開啟（可反覆）。
  - 音量滑桿／音量設定變更時同步 `bgmRef.current?.setVolume(volume/100)`；元件卸載時 stop。
  - 提供除錯狀態（給自動稽核）：`useEffect` 設定 `(window as unknown as { __kwBgmDebug?: () => unknown }).__kwBgmDebug = () => ({ soundOn, musicOn, ...(bgmRef.current?.getState?.() ?? { ctxState: 'none', running: false, volume: 0, masterGain: 0, level: 0 }) })`（依賴 soundOn/musicOn/volume 更新）。
- **必須通過的實測（Chrome headless 啟動參數 `--autoplay-policy=no-user-gesture-required`；按真實 click 流程）**：
  1. 初始：`main[data-music="off"]`、聲音按鈕文字「開啟聲音」、`aria-pressed="false"`、bgm-status「背景音樂已關閉」、`__kwBgmDebug().running===false`。
  2. 點擊 `sound-btn` 一次後 800ms：按鈕文字「關閉聲音」、`aria-pressed="true"`、`data-music="on"`、bgm-status「背景音樂播放中」、`__kwBgmDebug().running===true`、`ctxState==='running'`、`masterGain > 0.01`、`level > 0.0001`（Analyser 實測有波形能量，證明真有聲音輸出）。
  3. 再點一次後 300ms：文字「開啟聲音」、`data-music="off"`、bgm-status「背景音樂已關閉」、`running===false`；第三次點再開啟 `running===true`、`ctxState==='running'`。
  4. 調音量滑桿（設定面板）到 40% 後 `masterGain` 改變（約 0.7→0.4 比例），再開啟仍 running。
  5. 全程 console error=0、externalRequests=0；`src/lib/bgm.ts` 使用 `AudioContext` 與 `AnalyserNode`、無 `<audio>`／外部 URL；報告與證據附實測 level／gain 數值。

### 1.5 回歸與保留
- 保留第十二階段全部功能：商店分類過濾＋購買回饋、場景切換真換、聊天歷史＋localStorage 重整持久化、膠囊間距、提示條不遮擋、卡片不被切、工程師終端機 icon `data-icon="terminal"`、四面板內容、六按鈕、設定六列點擊與鍵盤、無水平溢出、無 console／HTTP error、無外部請求。
- 既有正式站 app `src/`、`public/`、`package.json`、`next.config.mjs` 不改；不新增圖片／音檔素材。

## 2. 修改範圍與技術
- 修改：`ui-stage1/src/app/page.tsx`、`ui-stage1/src/app/globals.css`、`ui-stage1/src/lib/bgm.ts`（工人執行；工人只寫程式、不得生圖或新增圖片／音檔）；專案監督者新增 `scripts/stage13-ui-audit.mjs`、`scripts/stage13-make-compare.py`、證據與文件。
- 不得變更：正式站 app `src/`、`public/`、`package.json`、`next.config.mjs`；`reference/`；`projects/kukuwow/`；無外部網路資源。
- 技術棧：Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind CSS 3.4.1、靜態輸出、`NEXT_PUBLIC_BASE_PATH` 子路徑支援。

## 3. 驗收標準（可程式化）
- `scripts/stage13-ui-audit.mjs` 本機與公開部署站各跑一次全部 PASS（`evidence/stage13-ui-audit.json`、`evidence/stage13-deploy-audit.json` `pass=true`）：
  1. 保留 stage12 稽核核心檢查（intro/terminal/bgm/多視窗/商店/場景/聊天/settings/面板/無錯誤）並依新規格更新 bgm 按鈕語意與 intro 全文比對。
  2. **底部對話框安全間距**：對 320×568、360×640、390×844、412×915 逐一驗證 §1.1 五點（bar 完整在視窗且距底≥12px、子控制項都在 bar 內且輸入寬≥100、與 scene/shelf/task 零重疊且 scene-chat gap≥16、無水平溢出、root 高度=視窗高）；並在 320×568 送 1 則與 4 則訊息時 `.chat-reply` 不遮擋卡片與對話框。
  3. **intro 全文等看完**：桌機 1440×900 與手機 390×844 首次顯示、`intro-elf-line` textContent 完全包含指定台詞字串（逐字比對）、等待 3.5 秒仍存在、按鈕在視窗內、按下關閉且 localStorage seen=1、重整不重顯；重看浮層含「正在重看短劇」與同一全文、等 1.2 秒不自動關、關閉後聊天歷史不變；intro 卡在 360×640 與 320×568 可顯示/捲動不溢出且按鈕可點。
  4. **Logo 小精靈**：八個視窗（含 320×568、360×640、412×915 與既有 7 視窗）Logo 與 sprite／bubbles／top-buttons 零交集、品牌右緣 ≤ 第一顆按鈕−4、六按鈕 ≥44px 且在視窗內、gap 門檻、彼此不重疊。
  5. **背景音樂真有聲**：依 §1.4 五點實測（含 `level > 0.0001`、`masterGain > 0.01`、`ctxState==='running'`、三次切換、音量同步、無外部請求）；證據 `evidence/stage13-bgm-runtime.txt` 記錄三次量測的 ctxState/gain/level 實測值（由稽核輸出寫入）。
  6. **回歸**：商店分類/購買、場景切換、聊天歷史/重整、提示條不遮擋、卡片不被切、工程師終端機 icon、四面板與設定列可點鍵盤操作、console/HTTP/外部請求 0。
- 截圖（明確清單）：`screenshots/stage13-desktop.png`、`stage13-mobile.png`、`stage13-intro-desktop.png`、`stage13-intro-mobile.png`、`stage13-intro-360x640.png`、`stage13-mobile-390x844.png`、`stage13-mobile-360x640.png`、`stage13-mobile-320x568.png`、`stage13-{shop,settings,help,engineer}-{desktop,mobile}.png`、`stage13-{shop-filter,shop-bought,scene-bedroom,chat-history,settings-clicked}-{desktop,mobile}.png`、`stage13-compare-{desktop,mobile}.png`；公開站重拍 `stage13-deploy-{desktop,mobile,intro-desktop,intro-mobile,intro-360x640,mobile-390x844,mobile-360x640,mobile-320x568,shop-desktop,shop-mobile,settings-desktop,settings-mobile,help-desktop,help-mobile,engineer-desktop,engineer-mobile,compare-desktop,compare-mobile}.png`。
- `npx tsc --noEmit`（root、ui-stage1）exit 0；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0；`ui-stage1/out/index.html` 存在。
- 正式站未覆蓋：部署後 root HTTP 200、HTML 特徵（長度、shop-btn=1/panorama=7/top-btn=11/酷酷窩=7）與部署前一致、不含 ui-stage1、差異僅 build id/chunk 識別字串；正式站 app 自第九階段凍結於 commit `5b1fdda`，因此用 `git diff 5b1fdda..HEAD -- src public package.json next.config.mjs` 為空驗證正式站 app 未曾改動（本階段回滾基準為 `1cbe86c`，兩者用途不同）；`evidence/stage13-official-unchanged.txt`。
- 獨立評分：工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（不用 Qwen）規格 ≥95 PASS、驗收 ≥90 PASS、交付 ≥90 PASS；證據 `evidence/stage13-*-score-deepseek.json`，花費逐項列於 `evidence/stage13-cost-evidence.txt`。
- 免費先用完再付費：工人僅三指定免費模型（`evidence/stage13-worker-chain.json`、`evidence/stage13-free-before-paid.txt` PASS）；無付費工人；付費只給兩位監督者；**嚴禁監督者兼任工人或任何付費／名單外模型寫程式**。三模型皆不可用時停止該派工、保存原始錯誤並等待免費模型額度回復後重派（不進行 UI 實作替代）。工人煙霧判準：40 秒內文字回覆精確含 `SMOKE_OK 6*7=42`、cost 0、原始 JSON 留存。

## 4. 測試與稽核計畫
- 先 typecheck（root、ui-stage1）、build；本機 nohup 伺服器（僅內部稽核截圖用，PID／日誌 `/tmp/opencode/stage13-local.pid`、`/tmp/opencode/stage13-local.log`，不列入交付連結）；跑 `node scripts/stage13-ui-audit.mjs`（Chrome headless CDP＋`--autoplay-policy=no-user-gesture-required`）；目視截圖；公開站重跑稽核並重拍。
- 弱掃／閘門：`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS、`npm audit` 0 high/critical、手機通知已送、完成旗標 `evidence/stage13-ui-preview.flag`。
- 每階段 commit 並 push main 觸發 GitHub Pages 自動部署；保留基準 `1cbe86c` 可 `git revert` 回滾。

## 5. 部署（公開獨立路徑、不覆蓋正式站、不給本機網址）
- 公開預覽：**`https://shen-yang-tw.github.io/ai-template/ui-stage1/`**（與正式站 root 不同路徑）。
- 正式站：`https://shen-yang-tw.github.io/ai-template/` 不得被覆蓋。
- 交付只提供公開預覽連結，不得以 `http://127.0.0.1` 或 `http://192.168.x.x` 作為交付連結；公開提醒：知道連結的人都能看，請勿輸入機密或個資。

## 6. 監督者、工人與花費
- 監督者（使用者指定，不用 Qwen）：工廠 `openrouter/deepseek/deepseek-v4.1-flash`（strong，付費；smoke `evidence/stage13-factory-smoke.json` 會話 `ses_d37f34819ffeSpNyMKtjdUjDPE`，cost US$0.0014780298）；專案 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話）。
- 工人白名單僅 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；派工前先三模型煙霧（`evidence/stage13-smoke-*.json`）；實際 UI 由白名單免費工人執行（`evidence/stage13-worker-ui.json`）；無付費工人。
- 花費證據 `evidence/stage13-cost-evidence.txt`：逐項列 DeepSeek V4.1 工廠監督 smoke／規格／驗收／交付 step_finish cost 與會話 ID、專案監督者本階段唯讀 SQLite 查詢成本、工人 smoke／實作 cost（0）；不得編造。

## 7. 交付物與回滾
- 公開預覽連結＋公開提醒；截圖（手機底部對話框多尺寸、intro 全文、Logo、工程師終端機、商店/場景/聊天/設定、版型圖並排、公開站版）。
- `README-DELIVERY-STAGE13-UI.md`、`HANDOVER-STATE.md` 第十三階段、`TDD.md` 第十三階段、`evidence/` 全套證據（preflight、factory smoke、smoke、worker、spec/acceptance/delivery 評分、成本、稽核、bgm runtime、部署、正式站未覆蓋、全廠／總閘門、手機通知、旗標）。
- 回滾：開工前備份 `/tmp/opencode/backup-stage13/src`；基準 commit `1cbe86c`；本階段 commit 可 `git revert`。
- 已知限制：背景音樂為 Web Audio 合成（無外部音檔），以 Chrome headless＋Analyser 實測 ctxState running／level／gain，無實機聽感；開場／商店／場景／聊天／設定為本地示範狀態（localStorage），無真實 API／扣款／語音；無實機手機（CDP 多視窗模擬＋公開站實拍）。
