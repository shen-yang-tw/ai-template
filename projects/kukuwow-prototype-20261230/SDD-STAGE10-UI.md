# SDD-STAGE10-UI — 酷酷窩 ui-stage1 三處 UI 修正（公開獨立路徑預覽，不覆蓋正式站）

> 撰寫者：專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（本會話，strong）。
> 依據使用者指令（2026-12-30）：工人只能使用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free` 三個指定模型；不准用付費工人，付費只給兩位監督者，花費逐項附證據。預覽部署公開連結用不同路徑（`https://shen-yang-tw.github.io/ai-template/ui-stage1/`），不准覆蓋正式網站（`https://shen-yang-tw.github.io/ai-template/`），不准再給本機網址。修正 `ui-stage1` 三處：①設定面板左右排列不堆疊；②任務／成品架卡加文字標籤；③底部卡片與對話框間距拉開不遮擋。附公開預覽與截圖。
> 隱私等級：**T1 一般／公開**（無個資、無帳號、無後端、無外部追蹤）。基準：第九階段交付 `222b6fd`（ui-stage1 公開預覽已上線）；本階段只小步修改 `projects/kukuwow-prototype-20261230/ui-stage1/` 內的 UI 程式與稽核腳本。

## 1. 需求與目標
- **目標**：在不變更既有正式站 app（`src/`、`public/`、`package.json`、`next.config.mjs` 維持 `5b1fdda`）與不新增外部素材／不生圖的前提下，修正 `ui-stage1` 下列三處，並保持第九階段所有既有功能、文案、六按鈕、四面板、桌機 1440×900／手機 390×844 不退化。
- **需求 1（設定面板左右排列不堆疊）**：設定面板內六列設定卡（AI 帳號連結、語言、音量、通知、備份匯出、刪除資料）在桌機與手機都必須是**左右排列**：左側標題＋說明，右側控制項（未連結 ›／繁體中文／音量滑桿＋70%／開關／›）。`.setting-card` 的 `flex-direction` 必須為 `row`；不得在手機以 `flex-direction: column` 堆疊。卡片與面板不得水平溢出，控制項完整在卡片內。
- **需求 2（任務／成品架卡加文字標籤）**：任務卡與成品架卡必須顯示可見文字標籤「今日任務」與「成品架」。桌機維持原卡片標題；手機收合卡片（寬度 ≤96px）除圖示與角標 0 外，必須可見顯示文字標籤「今日任務」／「成品架」（不得以 1px clip 隱藏），且點擊仍開啟對應面板。
- **需求 3（底部卡片與對話框間距拉開不遮擋）**：底部區域（成品架卡、場景頁籤、底部對話框 `.chat-bar`）之間不得重疊；桌機與手機都必須滿足：
  - 場景頁籤底邊與對話框頂邊垂直間距 ≥16px；
  - 成品架卡底邊與對話框頂邊垂直間距 ≥24px；
  - 成品架卡與場景頁籤、任務卡與對話框、場景頁籤與對話框的 bounding box 交集面積為 0；
  - 對話回覆氣泡（`.chat-reply`）不遮擋場景頁籤與對話框。
  - 成品架卡與場景頁籤仍位於畫面下半部、不超出視窗（不得為拉開間距而移出畫面或裁切）。

## 2. 功能與修改範圍
- **只改 `ui-stage1/` 與本階段稽核／截圖／證據／文件**：
  - `ui-stage1/src/app/page.tsx`：任務卡與成品架卡的標題加上 `data-testid="task-label"`／`data-testid="shelf-label"`（文字仍為「今日任務」／「成品架」）；設定面板維持既有結構與全部文案。
  - `ui-stage1/src/app/globals.css`：
    - 設定面板：`.setting-row`、`.setting-account` 一律 `flex-direction: row; align-items: center; justify-content: space-between;`；手機 media query 移除 `flex-direction: column`；左側區塊 `min-width:0; flex:1`，右側控制項 `flex-shrink:0`；手機縮小字級與音量滑桿寬度，確保 390px 不溢出。
    - 任務卡／成品架卡：手機 `.card-title` 改為可見文字（例如 font-size 11px、static、不 clip、不 hidden），卡片寬度調整為 76–88px（≤96px），保留原圖示與右上角標 0；桌機 `card-title` 維持可見。
    - 間距：調整 `.scene-tabs-wrap`、`.shelf-card`、`.chat-bar`、`.chat-reply` 的 `bottom` 數值，使桌機與手機皆滿足第 1 節需求 3 的實測間距；不得遮擋。
  - `scripts/stage10-ui-audit.mjs`、`scripts/stage10-make-compare.py`：以第九階段稽核為基底，新增三處修正的程式化檢查與新截圖前綴 `stage10`。
- **不得變更**：既有正式站 app 檔案（`src/`、`public/`、`package.json`、`next.config.mjs`）、`ui-stage1/public/assets/` 素材、外部網路資源、`reference/`、`projects/kukuwow/`。不得自行生圖或新增圖片。
- **技術棧**：維持 Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind CSS 3.4.1、靜態輸出、`NEXT_PUBLIC_BASE_PATH` 支援子路徑。

## 3. 驗收標準（可程式化；全部 PASS 才算通過）
- `scripts/stage10-ui-audit.mjs` 於本機與公開部署站（`UI_BASE=https://shen-yang-tw.github.io/ai-template/ui-stage1/`）各跑一次，全部 PASS，`evidence/stage10-ui-audit.json`／`evidence/stage10-deploy-audit.json` `pass=true`：
  1. **既有回歸**：保留第九階段全部 72 項檢查（六按鈕數量與順序、工程師 `</>`、設定齒輪、角標 0、全部文案、四面板內容與開關、互動、無水平溢出、無 console/HTTP 錯誤、無外部請求、無裁切等），其中手機卡片寬度條件改為 ≤96px（含文字標籤）。
  2. **設定面板左右排列**：桌機與手機開啟設定面板後，`.setting-card` 數量 6，每張計算樣式 `flex-direction === 'row'`；每張卡片第一個子元素（左側文字區）與第二個子元素（右側控制項）滿足：右側控制項左邊界 ≥ 左側區塊右邊界 − 2px，且兩者垂直中心差 ≤ 24px（左右並排、非上下堆疊）；面板 `scrollWidth <= clientWidth + 1`，無水平溢出。
  3. **任務／成品架文字標籤**：桌機與手機 `task-label` 可見文字含「今日任務」、`shelf-label` 可見文字含「成品架」，兩者 bounding box 寬高 >0 且 visible（非 clip/display:none/opacity 0）；手機兩卡仍為收合尺寸（寬度 ≤96px）且角標顯示 0；點擊可開面板。
  4. **底部間距不遮擋**：桌機與手機皆滿足：`chat.y - (scene.y+scene.h) >= 16`；`chat.y - (shelf.y+shelf.h) >= 24`；`intersect(shelf, chat)`、`intersect(shelf, scene)`、`intersect(task, chat)`、`intersect(scene, chat)` 皆為 0（無交集）；`shelf` 與 `scene` 完整在視窗內且位於下半部；送出訊息後 `.chat-reply` 與 `.chat-reply` 皆不與 `scene`／`chat` 重疊。
  5. **截圖**：`screenshots/stage10-{desktop,mobile}.png`、`stage10-settings-{desktop,mobile}.png`、`stage10-{shop,help,engineer}-{desktop,mobile}.png`、並排比較 `stage10-compare-{desktop,mobile}.png`（左版型圖裁切／右實拍）；公開站重拍 `stage10-deploy-*.png`。
- `npx tsc --noEmit`（root 與 ui-stage1）exit 0；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0 且 `ui-stage1/out/index.html` 存在。
- 既有正式站未被覆蓋：部署後 `https://shen-yang-tw.github.io/ai-template/` HTTP 200；root HTML 特徵（長度、`shop-btn`／`panorama`／`top-btn` 數量、`酷酷窩` 次數）與部署前一致（`evidence/stage10-official-unchanged.txt`）；`git diff 5b1fdda..HEAD -- projects/kukuwow-prototype-20261230/src projects/kukuwow-prototype-20261230/public projects/kukuwow-prototype-20261230/package.json projects/kukuwow-prototype-20261230/next.config.mjs` 為空。
- 獨立評分：工廠監督者 `openrouter/qwen/qwen3.8-flash` 規格評分 ≥95 PASS、驗收 ≥90 PASS、交付 ≥90 PASS；評分證據存 `evidence/stage10-*-score-qwen.json`，並計入花費證據。

## 4. 測試與稽核計畫
- 先 `npx tsc --noEmit`（root、ui-stage1）與靜態建置，再啟動本機預覽伺服器（僅內部稽核用、不寫入交付連結）跑 `node scripts/stage10-ui-audit.mjs`（1440×900 與 390×844 Chrome headless CDP）產生截圖與 `evidence/stage10-ui-audit.json`。
- 人工目視檢視截圖：設定面板列是否左右排列、手機卡片文字標籤是否清楚、底部卡與對話框間距是否明顯拉開；對照 `reference/layout-desktop2.png`／`layout-mobile2.png`。
- 推送 `main` 後 GitHub Actions 建置正式站 root＋`ui-stage1` 子路徑並部署 GitHub Pages；待 run success 後 curl 實測公開預覽 HTTP 200、資源 200，以 `UI_BASE` 重跑稽核並重拍公開站截圖。
- 弱掃：`npm audit` 0 high/critical（沿用 lockfile）、`python3 factory/full_factory_gate.py --repo-root . --project projects/kukuwow-prototype-20261230` PASS、`python3 factory/run_all_gates.py ...` 11/11 PASS。
- 每個階段 commit 並 push main，可 `git revert` 回上一 commit；正式站可回滾上一版部署。

## 5. 部署（公開獨立路徑、不覆蓋正式站、不給本機網址）
- 公開預覽不變：**`https://shen-yang-tw.github.io/ai-template/ui-stage1/`**（與正式站 root 不同路徑；本階段即修此路徑的 `ui-stage1`）。
- 正式站：`https://shen-yang-tw.github.io/ai-template/` 內容不得被覆蓋。
- 交付**只提供公開預覽連結**，不得以 `http://127.0.0.1` 或 `http://192.168.x.x` 作為交付連結；本機伺服器僅供內部稽核截圖。
- 公開提醒：知道連結的人都能看，請勿輸入機密或個資。

## 6. 工人政策與花費（逐項證據）
- **工人白名單僅** `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；不得使用付費工人或名單外模型。付費只允許兩位監督者：工廠監督者 `openrouter/qwen/qwen3.8-flash`（規格／驗收／交付獨立評分）；專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（規格、素材整合、部署、稽核）。
- 派工前先做三指定免費模型煙霧測試（只回 `SMOKE_OK 6*7=42`，逾時 35 秒；原始 JSON、sessionID、cost 存 `evidence/stage10-smoke-*.json`）；實際 UI 修正派給白名單內實測可用免費工人（優先 `opencode/iceman-free`，失敗依序 `opencode/hy4-flash-free`、`openrouter/z-ai/glm-5.3:free`），派工紀錄 `evidence/stage10-worker-ui.json`（模型、會話 ID、cost、產出與 tsc/build 結果）。
- 花費證據 `evidence/stage10-cost-evidence.txt`：逐項列 Qwen 規格／驗收／交付會話 ID 與 step_finish cost、專案監督者本階段唯讀成本查詢、免費工人 cost（應為 0）；不得編造。
- 免費先用完再付費：`evidence/stage10-worker-chain.json` 僅列三個指定免費工人；`free_before_paid_check.py` PASS。

## 7. 交付物與回滾
- 公開預覽連結＋公開提醒；截圖（預設、設定面板、四面板桌機／手機、版型圖並排比較、公開站版）。
- `README-DELIVERY-STAGE10-UI.md` 一頁報告、`HANDOVER-STATE.md` 第十階段紀錄、`TDD.md` 第十階段章節、`evidence/` 全套證據（preflight、smoke、worker、spec/acceptance/delivery 評分、成本、稽核、部署、正式站未覆蓋、全廠／總閘門、手機通知）。
- 回滾：保留 `222b6fd` 為基準；本階段 commit 可 `git revert`；UI 原始碼備份於 `/tmp/opencode/backup-stage10/src`（開工前）。
- 已知限制：只做最上層 UI 三處修正，不新增真實 API／商店扣款／語音；底層房間與小精靈沿用既有靜態素材；無實機手機（以 Chrome headless 390×844 模擬＋公開站實測截圖）。
