# SDD-STAGE12-UI — 酷酷窩 ui-stage1 七項體驗修正（公開獨立路徑預覽，不覆蓋正式站）

> 撰寫者：專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）。
> 依據使用者指令（2026-12-30 第十二階段）：工人只能使用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；不准用付費工人，付費只給兩位監督者，花費逐項附證據。監督者：工廠 DeepSeek V4.1（`openrouter/deepseek/deepseek-v4.1-flash`）、專案 `deepseek-v4.1-flash-1214`（`openrouter/deepseek/deepseek-v4.1-flash-1214`），不用 Qwen。預覽部署公開連結用不同路徑（`https://shen-yang-tw.github.io/ai-template/ui-stage1/`），不准覆蓋正式站（`https://shen-yang-tw.github.io/ai-template/`），不准再給本機網址。修：①Logo 小精靈、②膠囊間距、③提示條不遮擋、④任務／成品架卡不被切、⑤工程師終端機 icon、⑥加背景音樂、⑦開場文字等看完。附公開預覽與截圖。
> 隱私等級：**T1 一般／公開**（無個資、無帳號、無後端、無外部追蹤）。基準 commit：`0c32d88`（第十一階段交付）；本階段只修改 `projects/kukuwow-prototype-20261230/ui-stage1/` 與稽核／證據文件；正式站 app 原始碼（`src/`、`public/`、`package.json`、`next.config.mjs`）不得變更。

## 1. 需求與精確規格

### 1.1 Logo 小精靈（不重疊，含窄螢幕）
- `brand-pill`（含 Logo 星形與「酷酷窩」）與 `sprite`、`bubble-main`、`bubble-sub`、`top-buttons` 的 bounding box 在下列所有視窗寬高都必須**零交集**：**320×700、360×800、390×844、768×1024、1024×768、1280×720、1440×900**。
- 品牌章右緣必須 ≤ 第一顆頂部按鈕左緣 − 4px（所有上述視窗）。
- 窄螢幕頂部列規則（避免 Logo 與六按鈕互壓）：
  - 381–767px：`.brand-pill` 縮小（star 20px、name 13px、sub `display:none`、padding 4px 7px 4px 5px、gap 3px、left 6px top 10px）；`.top-buttons` gap 6px、right 6px；六按鈕維持寬 ≥44px、高 ≥44px。
  - ≤380px：`.brand-text` 以視覺隱藏（clip 1px，**DOM 仍保留「酷酷窩」「動畫小樣原型」文字**）；`.brand-pill` padding 5px、star 22px（整章寬 ≤34px、left 4px top 10px）；`.top-buttons` gap 6px、right 4px；六按鈕寬 ≥44px、高 ≥44px、全部在視窗內。
  - ≤340px：`.brand-pill` padding 4px、star 18px（整章寬 ≤28px、left 3px）；`.top-buttons` gap 3px、right 3px；六按鈕寬 ≥44px、高 ≥44px、全部在視窗內且互不重疊。
- 手機小精靈位置維持 top 18%、left 60%、氣泡在 sprite 上方；不得與品牌章或提示條重疊（見 1.3）。

### 1.2 膠囊間距
- 頂部六按鈕（膠囊）相鄰 gap：桌機（≥768px）≥10px；381–767px ≥6px；≤380px ≥6px；≤340px ≥3px；相鄰按鈕 bounding box 不得重疊。
- 商店分類膠囊（`.shop-cat-btn`）相鄰 gap：桌機 ≥8px、手機 ≥8px，列可橫向捲動且不溢出面板。
- 場景選單膠囊（`.scene-menu-btn`）相鄰 gap ≥8px，不重疊、不超出視窗。
- 品牌章與第一顆按鈕間距 ≥4px（所有視窗）。

### 1.3 提示條不遮擋（所有目標視窗）
- 全域提示條 `[data-testid="hint-bar"]`（role=status, aria-live=polite, pointer-events:none, z-index 30，3.2 秒自動清除）位置：
  - 桌機 ≥768px：`position:absolute; top:104px; left:220px; right:310px; width:auto; max-width:420px; margin-inline:auto; height:38px; transform:none;`（在品牌章右側、任務卡左側、頂部按鈕下方、氣泡上方；768px 時 x≈220–458、1024px x≈?–?、1440px x≈510–930）。
  - 手機 ≤767px：`top:68px; left:12px; right:12px; width:auto; height:auto; min-height:34px; max-height:44px; transform:none; padding:6px 12px; font-size:13px;`。
- `hint-bar` 在所有目標視窗（320×700、360×800、390×844、768×1024、1024×768、1280×720、1440×900）與 `brand-pill`、`top-buttons`、`task-card`、`shelf-card`、`scene-tabs`、`chat-bar`、`bubble-main`、`bubble-sub` 的 bounding box 交集皆為 **0**；且完整在視窗內（不裁切）。
- 聊天訊息區 `.chat-reply`：桌機 `width: min(720px, calc(100vw - 620px)); max-height: min(190px, calc(100vh - 430px)); overflow-y:auto;`；手機 `left:96px; right:12px; width:auto; transform:none; bottom:150px; max-height: min(190px, calc(100vh - 560px)); overflow-y:auto; gap:6px;`；`.chat-msg` 手機 padding 7px 12px、font-size 13px、line-height 1.45。所有目標視窗在 1 則與 4 則訊息時 `.chat-reply` 與 `task-card`、`shelf-card`、`scene-tabs`、`chat-bar` 交集皆 0，且不超出視窗。
- 設定面板開啟時 `settings-feedback` 不含在 hint-bar 範圍；面板 feedback 可見且不溢出。

### 1.4 任務／成品架卡不被切
- 在 320×700、360×800、390×844、768×1024、1024×768、1280×720、1440×900 所有目標視窗：
  - `task-card` 與 `shelf-card` bounding box 完整在視窗內（x≥4、y≥4、right≤W−4、bottom≤H−4），寬高 >0，無被 `overflow:hidden` 裁切。
  - 文字標籤 `[data-testid="task-label"]`（今日任務）與 `[data-testid="shelf-label"]`（成品架）可見（display≠none、visibility≠hidden、opacity≠0、bounding box 寬高>0、非 0/1px clip），且文字不被 ellipsis 截斷（`scrollWidth <= clientWidth + 1`）。
  - 卡片不得與 `hint-bar`、`.chat-reply`、`scene-tabs`、`chat-bar`、`brand-pill`、`top-buttons`、`bubble-main`、`bubble-sub` 重疊；桌機卡內文字完整（`task-card`／`shelf-card` `scrollWidth <= clientWidth + 1` 且 `scrollHeight <= clientHeight + 2`）。
  - 頁面無水平溢出（`document.documentElement.scrollWidth <= innerWidth + 1`）。
- 手機仍保留第九階段收合尺寸：卡片寬度 ≤96px（80px）並含圖示、文字標籤、角標 0。

### 1.5 工程師終端機 icon
- 右上工程師按鈕 `[data-testid="engineer-btn"]` 的可見圖示改為**終端機 SVG**：`<svg data-icon="terminal">`（圓角視窗外框＋頂部列＋`>` 提示符＋底線 `_`），尺寸 22–30px、可見（bounding box 寬高 ≥16px、display≠none、opacity≠0），顏色跟隨按鈕文字色；不得再以純文字 `</>` 當可見圖示。
- 「工程師模式」面板標題列圖示 `[data-testid="panel-engineer"] [data-icon="terminal"]` 亦使用同一終端機 SVG（36px）。
- 既有無障礙／相容：按鈕 DOM 內保留視覺隱藏的 `</>` 文字（`.sr-only`）與 `aria-label="工程師"`；設定按鈕齒輪仍為 `[data-icon="gear"]`、明確不是終端機。

### 1.6 背景音樂（Web Audio 合成、無外部檔）
- 新增模組 `ui-stage1/src/lib/bgm.ts`，匯出 `createBgmController()`（或等效 API）：使用瀏覽器 **Web Audio API** 合成柔和循環背景音樂（例如低音量正弦波／三角波和弦或琶音，含 master GainNode 控制音量；不得載入任何外部音訊檔、CDN、第三方網域，不得新增圖片／音檔素材）。API 至少提供 `start()`、`stop()`、`setVolume(0..1)`、`isRunning()`；所有 Web Audio 建立／resume 失敗必須以 try/catch 靜默處理，不得產生 console error 或未捕捉 rejection。
- `page.tsx` 整合：`.scene-root`（`main`）加 `data-music="on|off"`；隱藏狀態 `[data-testid="bgm-status"]`（sr-only）文字為「背景音樂播放中」或「背景音樂已關閉」。
  - 初始 `muted=false`（按鈕文字「開啟聲音」）、音樂尚未播放（尚未有使用者手勢）；首次使用者互動（任何點擊或輸入／送出／按鈕）時自動 `start()` 並更新 `data-music="on"`、狀態「背景音樂播放中」（瀏覽器不允許 autoplay 故不在無手勢前播放）。
  - 點聲音按鈕：第一次由未靜音→靜音（文字「已靜音」、`aria-pressed=true`、`data-music="off"`、狀態「背景音樂已關閉」、`stop()`）；再點由靜音→未靜音（文字「開啟聲音」、`aria-pressed=false`、`data-music="on"`、狀態「背景音樂播放中」、`start()`）。
  - 音量設定列／滑桿變更時同步 `setVolume(volume/100)`；元件卸載時 `stop()`。
  - 既有 `interaction_sound_toggle` 相容：第一次點擊後按鈕文字含「已靜音」。
- 稽核：本機與公開站以 Chrome headless 實測 `data-music` 切換 on/off、`bgm-status` 文案、無外部請求（externalRequests=0）、無 console error；檢查 `ui-stage1/src/lib/bgm.ts` 存在且使用 `AudioContext`（靜態檔案檢查），無 `<audio src>`／外部音檔 URL。

### 1.7 開場文字等看完（不自動關閉）
- 新增開場浮層 `[data-testid="intro-overlay"]`（role=dialog aria-modal=true，z-index 60）：首次載入（`localStorage` 無 `kw_stage1_intro_seen_v1='1'`）時顯示，內容必須完整包含以下開場文字（不得截斷，全部在卡片內）：
  - 標題「酷酷窩」
  - 「我是住在這裡的小精靈，會陪你聊天、整理任務，也會幫你把小窩變得更溫暖。」
  - 「想說什麼就對我說一句話；不知道從哪裡開始，就先看看房間，再慢慢探索。」
  - 「看完了再開始，不用著急。」
  - 按鈕 `[data-testid="intro-done"]` 文字「看完了，開始吧」（可見、可點、觸控高 ≥44px）。
- **等待規則**：浮層沒有任何自動關閉 timer；在開啟後等待 3.5 秒仍必須存在（`intro-overlay` 可見），直到使用者按下「看完了，開始吧」才關閉，並寫入 `localStorage` `kw_stage1_intro_seen_v1='1'`。重新整理後（已看過）不再自動顯示。
- 重看短劇按鈕 `[data-testid="replay-btn"]`：點擊後開啟同一浮層（重看模式），文字必須包含「正在重看短劇」與上述開場文字之一，按鈕文字「看完了」（`[data-testid="intro-done"]`）；同樣不自動關閉，按下後才關閉（不改寫 seen 狀態）；重看期間原聊天歷史不得被清空。
- 浮層與卡片：`intro-overlay` 內卡片 `.intro-card` 完整在視窗內（320×700～1440×900 不裁切、可捲動且無水平溢出）；文字不得被遮擋；按鈕 bounding box 完整在卡片與視窗內。
- 截圖：`screenshots/stage12-intro-{desktop,mobile}.png`（開啟時）與關閉後 `stage12-{desktop,mobile}.png`。

## 2. 修改範圍與技術
- 修改／新增：`ui-stage1/src/app/page.tsx`、`ui-stage1/src/app/globals.css`、`ui-stage1/src/lib/bgm.ts`（工人執行；工人只寫程式、不得生圖或新增圖片／音檔）；由專案監督者新增 `scripts/stage12-ui-audit.mjs`、`scripts/stage12-make-compare.py`、證據與文件。素材沿用既有（`room.webp`、`sprite.webp`、`shop/*.webp`、`scenes/*.webp`），不變更。
- 不得變更：正式站 app `src/`、`public/`、`package.json`、`next.config.mjs`；`reference/`；`projects/kukuwow/`；無外部網路資源（包含音訊／字型／CDN／追蹤器）。
- 技術棧維持 Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind CSS 3.4.1、靜態輸出、`NEXT_PUBLIC_BASE_PATH` 子路徑支援。
- 保留第十一階段七項功能全部行為與所有既有 `data-testid`／文案（除工程師可見圖示改終端機 SVG 外）。

## 3. 驗收標準（可程式化）
- `scripts/stage12-ui-audit.mjs` 本機與公開部署站各跑一次全部 PASS，產出 `evidence/stage12-ui-audit.json`、`evidence/stage12-deploy-audit.json` `pass=true`：
  1. **第十一階段回歸**：保留 130 項檢查的核心（六按鈕/四面板/文案/互動/商店過濾與購買/場景真換/聊天歷史/localStorage/膠囊/Logo/hint/settings 可點與鍵盤/無 console、HTTP、外部請求），依本階段規格調整工程師圖示與重看短劇為 intro overlay；四面板與所有必要文案仍存在。
  2. **intro**：首次載入 `intro-overlay` 可見、文字含五段指定文案、`intro-done` 可見且在視窗內；等待 3.5 秒（桌機）後仍存在；截圖 `stage12-intro-desktop.png`／`stage12-intro-mobile.png`；點 `intro-done` 後關閉並寫入 localStorage seen=1；重新整理不再顯示；點 `replay-btn` 開啟重看浮層（含「正在重看短劇」、按鈕「看完了」）、等待 1.2 秒仍存在、原聊天歷史不變、點 `intro-done` 後關閉。
  3. **工程師終端機 icon**：`[data-testid="engineer-btn"] [data-icon="terminal"]` 與 `panel-engineer` 內 `[data-icon="terminal"]` 可見且 bounding box ≥16px；設定按鈕維持 `[data-icon="gear"]`；按鈕文字（含隱藏 `</>`）仍含 `</>`。
  4. **背景音樂**：初始 `main[data-music="off"]`、`bgm-status` 含「已關閉」；點 `sound-btn` 一次→文字含「已靜音」、`data-music="off"`、`aria-pressed=true`；再點一次→文字含「開啟聲音」、`data-music="on"`、`aria-pressed=false`、`bgm-status` 含「播放中」；音效／音樂無外部請求、console error=0；`src/lib/bgm.ts` 存在且含 `AudioContext`，無 `<audio>` 外部來源（靜態檢查寫入證據）。
  5. **多視窗版面**：對 320×700、360×800、390×844、768×1024、1024×768、1280×720、1440×900 逐一檢查：
     - Logo 與 sprite／bubble-main／bubble-sub／top-buttons 零交集；品牌右緣 ≤ 第一顆按鈕左緣−4；
     - 頂部六按鈕全部在視窗內、寬高≥44、相鄰 gap 符合門檻（≥768px≥10px；381–767≥6px；≤380≥6px；≤340≥3px）；
     - 商店分類 gap≥8（在 390 與 1440 開商店量測）、場景選單 gap≥8；
     - 任務卡／成品架卡完整在視窗內（4px 邊界）、文字標籤可見、`scrollWidth<=clientWidth+1`、與 hint/chat-reply/scene/chat/brand/top-buttons/bubbles 零交集、無水平溢出；
     - 觸發場景切換顯示 `hint-bar` 後，hint-bar 可見、在視窗內、與 brand/top-buttons/task/shelf/scene/chat/bubble-main/bubble-sub 交集皆 0；
     - 送出一則訊息後 `.chat-reply` 與 task/shelf/scene/chat 交集皆 0、在視窗內；再送第二則（共 4 則 `.chat-msg`）仍零交集。
  6. **截圖**：`screenshots/stage12-{desktop,mobile}.png`、`stage12-intro-{desktop,mobile}.png`、`stage12-{shop,settings,help,engineer}-{desktop,mobile}.png`、操作後 `stage12-{shop-filter,shop-bought,scene-bedroom,chat-history,settings-clicked}-{desktop,mobile}.png`、`stage12-engineer-icon-desktop.png`、`stage12-compare-{desktop,mobile}.png`；公開站重拍 `stage12-deploy-*.png`。
- `npx tsc --noEmit`（root 與 ui-stage1）exit 0；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0；`ui-stage1/out/index.html` 存在。
- 正式站未覆蓋：部署後 https://shen-yang-tw.github.io/ai-template/ HTTP 200、root HTML 特徵（長度、shop-btn=1/panorama=7/top-btn=11/酷酷窩=7）與部署前一致、不含 ui-stage1、差異僅 build id/chunk 識別字串；`git diff 5b1fdda..HEAD -- src public package.json next.config.mjs` 為空；`evidence/stage12-official-unchanged.txt`。
- 獨立評分：工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，**不用 Qwen**）規格 ≥95 PASS、驗收 ≥90 PASS、交付 ≥90 PASS；證據 `evidence/stage12-*-score-deepseek.json`，花費逐項列於 `evidence/stage12-cost-evidence.txt`。
- 免費先用完再付費：工人僅三指定免費模型（`evidence/stage12-worker-chain.json`、`evidence/stage12-free-before-paid.txt` PASS）；無付費工人；付費只給兩位監督者。工人備援規則：三模型依序實測；若單一模型 429／逾時存原始錯誤後切下一個；三個皆不可用時依 AGENTS 三次升級由專案監督者（付費監督者，不是工人）接手整合或稍後重派，**嚴禁付費工人或名單外模型**。

## 4. 測試與稽核計畫
- 先 typecheck（root、ui-stage1）、build；本機 nohup 伺服器（僅內部稽核截圖用，PID／日誌 `/tmp/opencode/stage12-local.pid`、`/tmp/opencode/stage12-local.log`，不列入交付連結）跑 `node scripts/stage12-ui-audit.mjs`（Chrome headless CDP，1440×900、390×844 與 7 種視窗響應式檢查）；目視截圖；公開站重跑稽核並重拍。
- 弱掃／閘門：`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS、`npm audit` 0 high/critical、手機通知已送、完成旗標 `evidence/stage12-ui-preview.flag`。
- 每階段 commit 並 push main 觸發 GitHub Pages 自動部署；保留基準 `0c32d88` 可 `git revert` 回滾。

## 5. 部署（公開獨立路徑、不覆蓋正式站、不給本機網址）
- 公開預覽：**`https://shen-yang-tw.github.io/ai-template/ui-stage1/`**（與正式站 root 不同路徑）。
- 正式站：`https://shen-yang-tw.github.io/ai-template/` 不得被覆蓋。
- 交付只提供公開預覽連結，不得以 `http://127.0.0.1` 或 `http://192.168.x.x` 作為交付連結；公開提醒：知道連結的人都能看，請勿輸入機密或個資。

## 6. 監督者、工人與花費
- **監督者（使用者指定，不用 Qwen）**：工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（strong，付費）；專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話）；`factory/supervisor-registry.md` 已記錄 `USER_SUPERVISOR_OVERRIDE_NO_QWEN=1`。工廠監督者 smoke 見 `evidence/stage12-factory-smoke.json`（`SMOKE_OK 6*7=42`，會話 `ses_d3857564fffe6gZKo9fvW2t8fY`，cost US$0.0011606544）。
- **工人白名單僅** `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；派工前先做三模型煙霧（原始 JSON／sessionID／cost 存 `evidence/stage12-smoke-*.json`）；實際 UI 由白名單內實測可用免費工人執行，派工紀錄 `evidence/stage12-worker-ui.json`；無付費工人。
- 花費證據 `evidence/stage12-cost-evidence.txt`：逐項列 DeepSeek V4.1 工廠監督 smoke／規格／驗收／交付 step_finish cost 與會話 ID、專案監督者本階段唯讀 SQLite 查詢成本、工人 smoke／實作 cost（0）；不得編造。

## 7. 交付物與回滾
- 公開預覽連結＋公開提醒；截圖（intro、預設、四面板、操作後、響應式、版型圖並排比較、公開站版）。
- `README-DELIVERY-STAGE12-UI.md`、`HANDOVER-STATE.md` 第十二階段、`TDD.md` 第十二階段、`evidence/` 全套證據（preflight、factory smoke、smoke、worker、spec/acceptance/delivery 評分、成本、稽核、部署、正式站未覆蓋、全廠／總閘門、手機通知、旗標）。
- 回滾：開工前備份 `/tmp/opencode/backup-stage12/src`；基準 commit `0c32d88`；本階段 commit 可 `git revert`。
- 已知限制：所有音樂為 Web Audio 合成（無外部音檔），四面板／商店／場景／聊天／開場為本地示範狀態（localStorage），無真實 API／扣款／語音；無實機手機（Chrome headless 多視窗模擬＋公開站實拍）。
