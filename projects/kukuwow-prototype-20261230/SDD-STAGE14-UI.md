# SDD-STAGE14-UI — 酷酷窩 ui-stage1 三項關鍵修正（品牌頭像、面板與底部膠囊同時完整顯示、背景音樂一定有聲；公開獨立路徑預覽，不覆蓋正式站）

> 撰寫者：專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）。
> 依據使用者指令（2026-12-31 第十四階段）：工人只能使用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；不准用付費工人，付費只給兩位監督者，花費逐項附證據。監督者：工廠 DeepSeek V4.1（`openrouter/deepseek/deepseek-v4.1-flash`）、專案 `deepseek-v4.1-flash-1214`（`openrouter/deepseek/deepseek-v4.1-flash-1214`），不用 Qwen。預覽部署公開連結用不同路徑（`https://shen-yang-tw.github.io/ai-template/ui-stage1/`），不准覆蓋正式站（`https://shen-yang-tw.github.io/ai-template/`），不准再給本機網址。
> 修：①左上角網站名稱改成「小精靈頭像＋酷酷窩」；②右上角 6 個按鈕點擊後的卡片（面板／開場卡片）與下方膠囊對話框**同時完整顯示，不能顧此失彼**；③背景音樂**一直沒有聲音一定要有改**（首次互動即真的播得出聲、可驗證有波形）。
> 隱私等級：**T1 一般／公開**（無個資、無帳號、無後端、無外部追蹤、無外部音檔／圖片下載）。基準 commit：`fc06f61`（第十三階段交付）。

## 1. 需求與精確規格

### 1.1 左上角網站名稱＝小精靈頭像＋酷酷窩
- `[data-testid="brand-pill"]` 內移除原本橘色星形「✦」視覺（`.brand-star` 不得可見，DOM 不得有可見的 `✦`），改為**小精靈頭像**：
  - `<div className="brand-avatar"><img data-testid="brand-avatar" src={`${BASE}/assets/sprite.webp`} alt="小精靈頭像" /></div>`（沿用既有 `public/assets/sprite.webp`，不新增圖片）；
  - `.brand-avatar` 直徑 38px（手機 ≤767px 20px、≤380px 22px、≤340px 18px，與既有品牌縮放一致），圓形（border-radius:50%）、`overflow:hidden`、暖色底 `#f6ead8`、淡金邊框；`img` `object-fit:contain` 填滿且可見（`naturalWidth>0`）；
  - 文字保留 `.brand-name`「酷酷窩」（字級與既有相同），`.brand-sub`「動畫小樣原型」以 `.sr-only` 視覺隱藏但 DOM 保留（相容既有 required texts）。
- 稽核：`brand-avatar` img 存在、`src` 含 `assets/sprite.webp`、可見且已載入（complete && naturalWidth>0）、bounding box 寬高 ≥16px；**頭像檔案 sha256 必須等於 `48fc56101a449469122b5e75b65570356cb3b81e1ff0b7899eec65c2c2bc1759`（即既有 `ui-stage1/public/assets/sprite.webp`，參考圖 01 的藍色圓形 Q 小精靈，非仙女／非人形，未替換人形圖）**；brand-pill 可見文字含「酷酷窩」、不含可見「✦」；截圖 `screenshots/stage14-brand-avatar-{desktop,mobile}.png`。
- **版型比對退件判準（量化）**：稽核需產生 `stage14-compare-{desktop,mobile}.png`（左版型圖裁切右實拍）並通過位置門檻：品牌章 top<6%H、left<4%W；六按鈕 top<12%H 且靠右（x+w>55%W，right≤W）；任務卡 x>65%W、8%H<y<35%H、寬>150px；成品架卡 left<8%W、bottom>65%H；場景頁籤中心誤差 ≤5%W 且在對話框上方；對話框中心誤差 ≤5%W、bottom>94%H、寬 42–60%W（桌機）或 ≥88%W（手機）。任一項不符或截圖缺少比較圖、或工廠監督者 Visual 評分低於 16/20，即「差太多退回」，不得交付。

### 1.2 右上 6 按鈕點擊後的卡片＋下方膠囊對話框同時完整顯示
- **核心原則**：任何右上按鈕點擊後出現的卡片（help／shop／engineer／settings 底部面板、replay 開場/重看卡片）與下方 `.chat-bar` 膠囊對話框必須**同時完整在視窗內、互不重疊、皆可操作且不被遮罩蓋住**；不得為了顯示面板而把對話框切掉或蓋住，也不得為了顯示對話框而裁切面板。
- **CSS 規格**：
  - `.chat-bar { z-index: 70; }`（高於 `.panel-overlay` 的 40 與 `.intro-overlay` 的 60；三種寬度下都生效）；`.chat-bar` 在面板／開場開啟時仍保持原位置與完整寬度（手機 `width: calc(100vw - 24px); bottom: calc(16px + env(safe-area-inset-bottom, 0px))`；桌機 `bottom: 24px; width: min(720px, calc(100vw - 48px))`）。
  - `.panel-overlay`：桌機 `padding: 24px 16px calc(112px + env(safe-area-inset-bottom, 0px)); align-items:flex-end;`；手機（≤767px）`padding: 16px 0 calc(100px + env(safe-area-inset-bottom, 0px));`。
  - `.panel-sheet`：`max-height: calc(100dvh - 130px - env(safe-area-inset-bottom, 0px));`；手機 `max-height: calc(100dvh - 116px - env(safe-area-inset-bottom, 0px));`（panel 底部距聊天框頂部至少 8px；頂部不超出視窗；panel-body 可捲動）。
  - `.intro-overlay`（開場與重看）：`padding: 16px 16px calc(104px + env(safe-area-inset-bottom, 0px));`；`.intro-card { max-height: calc(100dvh - 132px - env(safe-area-inset-bottom, 0px)); }`（卡片底部在 chat-bar 上方，兩者不重疊）。
  - `.hint-bar` z-index 維持 30（低於 overlay），不影響卡片與對話框。
  - **Stacking context 前提**：`.chat-bar`、`.panel-overlay`、`.intro-overlay`、`.hint-bar` 必須同為 `.scene-root` 直接子元素且 `.scene-root` 不建立低於它們的 stacking context（現況 `position:relative; z-index:auto` 無 transform/opacity/filter）；在此前提下 z-index 比較成立（chat-bar 70 > intro 60 > panel 40 > hint 30）；`.chat-reply` z-index 19 低於 overlay，面板開啟時不需顯示回覆區，但只要 chat-bar 仍高於 overlay 即可操作。稽核以 `elementFromPoint` 實測 `.chat-bar` 中心命中其子孫，不以 z-index 數字單獨判定。
  - 既有面板關閉鈕、卡片內按鈕/滑桿/開關、聊天輸入框與送出鈕在開啟期間都必須可點（chat-bar z-index 高於 overlay，`elementFromPoint` 在 chat-bar 中心需命中其子孫）。
- **必須通過的實測**（桌機 1440×900、手機 390×844，以及手機 320×568、360×640 至少驗證 settings/shop 兩面板與 replay 卡片）：
  1. 對右上六按鈕逐一測試：
     - `sound-btn`：點擊後只切換音樂（無面板），chat-bar 完整在視窗內；並顯示短暫提示（hint-bar）「背景音樂已開啟/已關閉」。
     - `replay-btn`：點擊後 `intro-overlay` 開啟；量測 `intro-card` 與 `.chat-bar` 皆完整在視窗內、兩者 bounding box 交集為 0、垂直 gap ≥8px、`.chat-bar` 在 overlay 之上（elementFromPoint 命中 chat-bar）、`intro-done` 可見；等待 1.2 秒不自動關，按 `intro-done` 關閉。截圖 `stage14-replay-{desktop,mobile}.png`。
     - `help-btn`／`shop-btn`／`engineer-btn`／`settings-btn`：點擊後對應 `panel-{help,shop,engineer,settings}` 開啟；量測 panel-sheet 與 `.chat-bar` 皆完整在視窗內（panel top≥0、bottom≤H、left≥0、right≤W；chat left≥8、right≤W−8、bottom≤H−12），兩者 bounding box 交集為 0 且 panel.bottom ≤ chat.y − 8，panel 關閉鈕在視窗內，chat-bar 內 mic/input/send 全在 chat-bar 內（elementFromPoint 命中 chat-bar），panel-body 可捲動且無水平溢出。截圖 `stage14-panel-{help,shop,engineer,settings}-{desktop,mobile}.png`。
  2. 既有面板內容與關閉行為（X／關閉／Esc）回歸通過；開著面板時 chat-input 仍可輸入文字並送出（送出後訊息仍被記錄，面板不被迫關閉），關閉面板後回覆仍可見。
  3. 320×568 與 360×640：settings 與 shop 面板＋chat-bar 仍完整顯示、零重疊、panel 可捲動；replay 卡片與 chat-bar 零重疊。

### 1.3 背景音樂一直沒有聲音一定要有改（首次互動即出聲、真能量測）
- **修正聽不到的根本原因**：使用者不必先找到聲音按鈕；**首次任何使用者手勢**（`pointerdown` 點擊畫面任何地方、包含按「看完了，開始吧」、點聊天框、點場景等）就自動啟動背景音樂（AudioContext 在該手勢同步建立／resume 並立即播放和弦）；聲音按鈕仍可一鍵關／開。
- `ui-stage1/src/lib/bgm.ts`（Web Audio API 合成，無外部音檔／CDN）：
  - `createBgmController()` 提供 `start/stop/setVolume/isRunning/getState`；`masterGain` 初始 gain = `clamp(volume,0,1) × 0.35`（volume 預設 0.7 → **0.245**，比前一版 0.154 更大聲）；`masterGain → AnalyserNode(fftSize 256) → destination`；
  - `start()`：建立 `AudioContext`（或既有）、若 `state==='suspended'` 呼叫 `ctx.resume()`（同步在同一手勢內）、`running=true`、立即 `playChord()`（4 個和弦音 130.81/164.81/196/261.63Hz＋低音 65.4Hz，sine/triangle，peak 0.55~0.9，duration 1.2~2.2s，fade 0.08s）並每 1.4 秒重複；`stop()` 清 timer、`running=false`、`ctx.suspend()`；`setVolume` 更新 master gain = v×0.35；`getState()` 回傳 `{ctxState, running, volume, masterGain, level}`（level 由 analyser 時域資料算 RMS，無資料為 0）。
  - 全部 try/catch 靜默，不得 console error／unhandled rejection。
- `page.tsx` 行為：
  - state：`soundOn`（初始 false）、`musicOn`（初始 false）、`userMutedRef = useRef(false)`；`<main data-music={musicOn ? 'on' : 'off'} onPointerDownCapture={handleFirstGesture}>`；隱藏 `<span data-testid="bgm-status" className="sr-only">{musicOn ? '背景音樂播放中' : '背景音樂已關閉'}</span>`。
  - `handleFirstGesture(e)`：若 `!soundOn && !userMutedRef.current` 且事件目標不在 `[data-testid="sound-btn"]` 內，則呼叫 `startMusic(); setSoundOn(true);`（在 pointerdown capture 同步觸發，屬有效手勢）；在 sound 按鈕上的手勢交給按鈕 onClick 處理，避免雙重切換。
  - 聲音按鈕 `[data-testid="sound-btn"]`：初始文字「開啟聲音」、`aria-pressed="false"`；onClick：若 `!soundOn` → `startMusic(); setSoundOn(true); userMutedRef.current=false; showHint('背景音樂已開啟')`；若 `soundOn` → `stopMusic(); setSoundOn(false); userMutedRef.current=true; showHint('背景音樂已關閉')`；文字依 `soundOn ? '關閉聲音' : '開啟聲音'`、aria-label 同步。若使用者曾按聲音鈕靜音，之後其他手勢不自動重開；再按聲音鈕可恢復。
  - 其他既有互動（場景切換、聊天、商店、設定、面板）不影響音樂狀態；音量滑桿／設定音量變更同步 `setVolume(volume/100)`；元件卸載 stop；`window.__kwBgmDebug = () => ({ soundOn, musicOn, userMuted: userMutedRef.current, ...getState() })`。
- **必須通過的實測（Chrome headless＋`--autoplay-policy=no-user-gesture-required`，使用 CDP 真實 pointer 點擊 `Input.dispatchMouseEvent` 觸發 pointerdown）**：
  1. 首次載入 intro 尚未互動前：`data-music="off"`、`bgm-status` 含「已關閉」、`__kwBgmDebug().running===false`。
  2. **真實 pointer 點擊 intro「看完了，開始吧」**：事件處理後 **≤50ms** 內 `ctxState==='running'`、`running===true`（同一手勢內已 resume，不是等 900ms 才檢查）；500ms 後：音樂自動開啟（`soundOn===true`、`musicOn===true`、`data-music="on"`、聲音按鈕文字「關閉聲音」、`aria-pressed="true"`、`bgm-status` 含「播放中」），`masterGain>=0.2`（約 0.245）、`level>0.002`（Analyser RMS 實測，門檻較前一版提高 20 倍）、`ctx.currentTime` 500ms 內前進 >0.05s；寫入 `evidence/stage14-bgm-runtime.txt`。
  3. **第二種獨立佐證**：稽核以 `OfflineAudioContext(1, 48000, 48000)` 渲染與 `bgm.ts` 相同合成參數（4 和弦音＋低音、gain 0.245）1 秒，計算 buffer RMS，必須 **>0.01**（證明合成公式本身產生足夠能量，不依賴現場環境）；記錄 `offlineRms` 至 `stage14-bgm-runtime.txt`。
  4. 真實 pointer 點擊 `sound-btn` 一次：音樂關閉（`data-music="off"`、文字「開啟聲音」、`aria-pressed="false"`、`bgm-status` 含「已關閉」、`running===false`、hint-bar 顯示「背景音樂已關閉」）；再點一次：恢復播放（`running===true`、`ctxState==='running'`、`level>0.002`、hint-bar「背景音樂已開啟」）。
  5. 重新整理頁面（已看過 intro，不顯示 intro）：初次互動前 off；**真實點擊聊天輸入框**（pointerdown）後 ≤50ms `ctxState==='running'`、500ms 後 `level>0.002`（證明不用找聲音按鈕也有聲音）。
  6. 音量調到 40%（滑桿）：`masterGain` 約 0.14（0.4×0.35，容差 ±0.01），再調回 70% 約 0.245；桌面與手機 390×844 都通過；console error=0、externalRequests=0；靜態檢查 `bgm.ts` 含 `AudioContext`／`AnalyserNode`、無外部音檔 URL。
  7. 手機 390×844 首次互動（真實 pointer 點 intro-done）同樣 ≤50ms running、500ms 後 `level>0.002`。

### 1.4 回歸與保留
- 保留第十三階段全部：底部膠囊安全間距（100dvh＋safe-area，320×568～412×915）、開場指定小精靈台詞全文逐字（無自動關閉、等 3.5 秒、按下才關）、Logo 小精靈八視窗零交集、膠囊間距、提示條不遮擋、任務/成品架卡不被切、工程師終端機 icon `data-icon="terminal"`、商店分類/購買、場景切換、聊天歷史、設定六列可點鍵盤、四面板內容；正式站 app `src/`、`public/`、`package.json`、`next.config.mjs` 不改。

## 2. 修改範圍與技術
- 修改：`ui-stage1/src/app/page.tsx`、`ui-stage1/src/app/globals.css`、`ui-stage1/src/lib/bgm.ts`（工人執行；只寫程式、不得生圖或新增圖片／音檔）；專案監督者新增 `scripts/stage14-ui-audit.mjs`、`scripts/stage14-make-compare.py`、證據與文件。
- 不得變更：正式站 app 檔案、`reference/`、`projects/kukuwow/`；無外部網路資源。技術棧：Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind CSS 3.4.1、靜態輸出。

## 3. 驗收標準（可程式化）
- `scripts/stage14-ui-audit.mjs` 本機與公開站各跑一次全部 PASS（`evidence/stage14-ui-audit.json`、`stage14-deploy-audit.json` `pass=true`）：
  1. **品牌頭像**：brand-avatar img 存在/已載入/可見、src 含 sprite.webp、brand-pill 可見文字含酷酷窩且無可見 ✦、品牌章與小精靈/氣泡/按鈕零交集（八視窗回歸）、品牌右緣與第一顆按鈕 −4px；截圖 `stage14-brand-avatar-{desktop,mobile}.png`。
  2. **面板／卡片＋對話框同時完整顯示**：桌機 1440×900、手機 390×844 對 sound／replay／help／shop／engineer／settings 六按鈕逐一點擊驗證 §1.2（chat-bar 與 panel/intro-card 皆完整在視窗、零交集、gap≥8、elementFromPoint 命中 chat-bar、關閉鈕與輸入框/送出鈕可見可操作、面板可捲動）；手機 320×568 與 360×640 再驗 settings／shop／replay 三項；開著 settings 面板時 chat 輸入送出成功且面板仍開；截圖 `stage14-panel-*-{desktop,mobile}.png`、`stage14-replay-{desktop,mobile}.png`。
  3. **背景音樂真有聲（稽核腳本必須綁定與 §1.3 相同數值，不得放寬）**：依 §1.3 七點實測，寫入 `evidence/stage14-bgm-runtime.txt`（含 intro-done 後自動播放、sound 關/開、重整後點聊天框自動播放、音量 70→40→70 gain、桌面與手機量測）；全部必須同時滿足：真實 pointer 事件後 **≤50ms** `ctxState === 'running'` 且 `running === true`；500ms 後 `masterGain >= 0.2`（70% 音量時約 0.245，容差 ±0.015）、`level > 0.002`；`OfflineAudioContext` 第二獨立佐證 `offlineRms > 0.01`（寫入同一 runtime 檔）；音量 40% 時 `masterGain` 約 0.14±0.01；hint-bar 顯示背景音樂已開啟/已關閉；無 console error／外部請求。
  4. **回歸**：第十三階段 intro 指定台詞全文逐字（等待 3.5 秒不自動關）、底部對話框安全間距（320×568/360×640/390×844/412×915）、Logo 八視窗、提示條不遮擋、卡片不被切、工程師終端機 icon、商店/場景/聊天/設定/四面板、console/HTTP/外部請求 0。
- 截圖：`stage14-{desktop,mobile,intro-desktop,intro-mobile,brand-avatar-desktop,brand-avatar-mobile,replay-desktop,replay-mobile,panel-{help,shop,engineer,settings}-{desktop,mobile},mobile-390x844,mobile-360x640,mobile-320x568,compare-desktop,compare-mobile}.png`；公開站重拍 `stage14-deploy-*.png`。
- `npx tsc --noEmit`（root、ui-stage1）exit 0；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0；`out/index.html` 存在。
- 正式站未覆蓋：部署後 root HTTP 200、**以 curl 取得 HTTP bytes 長度與部署前完全相同**（前階段實測 24953 bytes；以部署前後相等為準，不硬編字元數）、特徵計數 shop-btn=1/panorama=7/top-btn=11/酷酷窩≥7 與部署前一致、不含 ui-stage1、字串差分正規化 build id/chunk 識別字串後相同；正式站 app 自 commit `5b1fdda`（fix(stage6)）後未再修改，因此以 `git diff 5b1fdda..HEAD -- projects/kukuwow-prototype-20261230/src projects/kukuwow-prototype-20261230/public projects/kukuwow-prototype-20261230/package.json projects/kukuwow-prototype-20261230/next.config.mjs` 為空驗證（`5b1fdda`＝正式站 app 凍結點；`fc06f61`＝本階段回滾基準，兩者用途不同）；`evidence/stage14-official-unchanged.txt`。
- 獨立評分：工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（不用 Qwen）規格 ≥95 PASS、驗收 ≥90 PASS、交付 ≥90 PASS；證據 `evidence/stage14-*-score-deepseek.json`。
- **開工前四項監督者硬閘門必列**：`preflight_registry_check.py`／`supervisor_selection_check.py`／`supervisor_strength_check.py`／`supervisor_preference_check.py` 全部 PASS 並存 `evidence/stage14-preflight.txt`；`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS；監督者登記檔含 `USER_SUPERVISOR_OVERRIDE_NO_QWEN=1`，工廠 DeepSeek V4.1、專案 deepseek-v4.1-flash-1214。
- 免費先用完再付費：工人僅三指定免費模型（`evidence/stage14-worker-chain.json` 的 fallbackModels 恰為 3 個免費模型且**無任何付費候選、順序無付費**；`stage14-free-before-paid.txt` 必須 `[PASS]` 且 `paid in chain: []`）；無付費工人；付費只給兩位監督者；嚴禁監督者兼任工人；三免費皆不可用時停止派工回報，不得用付費／名單外模型。工人煙霧判準：40 秒內回覆含 `SMOKE_OK 6*7=42`、cost 0、原始 JSON 留存。

## 4. 測試與稽核計畫
- 先 typecheck、build；本機 nohup 伺服器（僅內部稽核截圖用，PID／日誌 `/tmp/opencode/stage14-local.pid`、`/tmp/opencode/stage14-local.log`，不列入交付連結）；跑 `node scripts/stage14-ui-audit.mjs`（Chrome headless CDP＋autoplay flag＋真實 pointer 點擊）；目視截圖；公開站重跑並重拍。
- 弱掃／閘門：`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS、`npm audit` 0 high/critical、手機通知已送、完成旗標 `evidence/stage14-ui-preview.flag`；每階段 commit＋push main；基準 `fc06f61` 可 revert。

## 5. 部署（公開獨立路徑、不覆蓋正式站、不給本機網址）
- 公開預覽：**`https://shen-yang-tw.github.io/ai-template/ui-stage1/`**；正式站 `https://shen-yang-tw.github.io/ai-template/` 不得被覆蓋。
- 交付只提供公開預覽連結，不得以 `http://127.0.0.1` 或 `http://192.168.x.x` 作為交付連結；公開提醒：知道連結的人都能看，請勿輸入機密或個資。

## 6. 監督者、工人與花費
- 監督者（使用者指定，不用 Qwen）：工廠 `openrouter/deepseek/deepseek-v4.1-flash`（strong，付費；smoke `evidence/stage14-factory-smoke.json` 會話 `ses_d378b8f61ffegyP6dMb5Ye2hA0`，cost US$0.00222546）；專案 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話）。
- 工人白名單僅 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；三模型 smoke 皆存 `evidence/stage14-smoke-*.json`（iceman PASS cost0 `ses_d378b871cffeS441AzJM4S52pA`、hy4 PASS cost0 `ses_d378b7209ffexcXAa5IzogjgC4`、glm-5.3:free PASS cost0 `ses_d378b5badffeD063w6IzXYqwDg`）；實際 UI 由白名單免費工人執行（`evidence/stage14-worker-ui.json`、`stage14-worker-model.txt`）；無付費工人。
- 花費證據 `evidence/stage14-cost-evidence.txt`：逐項列 DeepSeek V4.1 工廠監督 smoke／規格／驗收／交付 step_finish cost 與會話 ID、專案監督者本階段唯讀 SQLite 查詢成本、工人 smoke／實作 cost（0）；不得編造。

## 7. 交付物與回滾
- 公開預覽連結＋公開提醒；截圖（品牌頭像、面板+對話框同時顯示、replay 卡片+對話框、intro、多尺寸手機、操作後、版型圖並排、公開站版）。
- `README-DELIVERY-STAGE14-UI.md`、`HANDOVER-STATE.md` 第十四階段、`TDD.md` 第十四階段、`evidence/` 全套證據（preflight、factory smoke、smoke、worker、spec/acceptance/delivery 評分、成本、稽核、bgm runtime、部署、正式站未覆蓋、全廠／總閘門、手機通知、旗標）。
- 回滾：開工前備份 `/tmp/opencode/backup-stage14/src`；基準 commit `fc06f61`；本階段 commit 可 `git revert`。
- 已知限制：背景音樂為 Web Audio 合成（無外部音檔），以 Chrome headless＋Analyser 實測 ctxState running／level／gain 並以 CDP 真實 pointer 事件觸發，無實機人耳／Edge 獨立二進位；開場／商店／場景／聊天／設定為本地示範狀態（localStorage），無真實 API／扣款／語音；無實機手機（CDP 多視窗模擬＋公開站實拍）。
