# 酷酷窩第十二階段｜ui-stage1 七項體驗修正（公開獨立路徑預覽，不覆蓋正式站）

> 使用者指令：修 Logo 小精靈、膠囊間距、提示條不遮擋、任務／成品架卡不被切、工程師終端機 icon、加背景音樂、開場文字等看完；工人只能用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`，不准用付費工人，付費只給兩位監督者，花費逐項附證據；監督者工廠 DeepSeek V4.1、專案 deepseek-v4.1-flash-1214（不用 Qwen）；公開預覽不同路徑、不覆蓋正式站、不給本機網址；附公開預覽。

## 1. 公開預覽與截圖
- **公開預覽（不同路徑，不覆蓋正式站）**：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**
- 公開預覽伺服器已開啟（GitHub Pages，Actions run `52788337407` success）；本階段交付**不提供任何本機／區網網址**。
- 正式站（未更動、未覆蓋）：https://shen-yang-tw.github.io/ai-template/
- ⚠️ 公開連結**知道連結的人都能看**，請勿輸入機密或個資。
- **截圖**（公開部署站實拍）：
  - 開場文字（等看完）：`screenshots/stage12-deploy-intro-desktop.png`、`stage12-deploy-intro-mobile.png`
  - 關閉後桌機／手機：`stage12-deploy-desktop.png`、`stage12-deploy-mobile.png`
  - 版型圖並排比較：`stage12-deploy-compare-desktop.png`、`stage12-deploy-compare-mobile.png`
  - 工程師終端機 icon：`stage12-deploy-engineer-desktop.png`、`stage12-deploy-engineer-mobile.png`
  - 操作後（含提示條）：`stage12-deploy-{shop-filter,shop-bought,scene-bedroom,chat-history,settings-clicked}-{desktop,mobile}.png`（scene-bedroom 截圖可見提示條「已切換場景：臥室」）
  - 四面板：`stage12-deploy-{shop,settings,help,engineer}-{desktop,mobile}.png`

## 2. 本階段七項修正
1. **Logo 小精靈（含窄螢幕）**：品牌章與小精靈、主副氣泡、右上按鈕在所有目標視窗（320×700、360×800、390×844、768×1024、1024×768、1280×720、1440×900）皆零交集；≤380px 品牌文字視覺隱藏（DOM 保留）、≤340px 縮小品牌章與按鈕 gap，品牌右緣 ≤ 第一顆按鈕左緣 −4px；768–1023 平板調整小精靈位置與氣泡寬度避免與任務卡重疊。
2. **膠囊間距**：頂部六按鈕相鄰 gap 桌機 10px、手機 6px（≤340px 3px）且全部 ≥44px；商店分類膠囊 gap 桌機 10px／手機 8px；場景選單 gap ≥8px 並支援換行、同列 gap ≥8px、無重疊。
3. **提示條不遮擋**：`hint-bar` 桌機 `top:104px; left:220px; right:310px; max-width:420px; margin-inline:auto`、手機 `top:68px; left/right:12px`，3.2 秒自動清除；在 7 種視窗與品牌章、六按鈕、任務卡、成品架卡、場景頁籤、對話框、小精靈氣泡交集皆 0 且在視窗內；聊天訊息區限高可捲動且與卡片零交集。
4. **任務／成品架卡不被切**：7 種視窗下兩卡完整在視窗內（4px 邊界）、文字標籤「今日任務」「成品架」可見且不 ellipsis、無水平溢出、與提示條／聊天／場景頁籤／對話框／品牌／按鈕／氣泡零交集；手機角標改內縮避免卡寬溢出。
5. **工程師終端機 icon**：右上工程師按鈕與「工程師模式」面板標題改用終端機 SVG（`data-icon="terminal"`，圓角視窗＋`>_`），視覺隱藏保留 `</>` 與 aria-label；設定按鈕仍為齒輪 `data-icon="gear"`。
6. **背景音樂**：新增 `ui-stage1/src/lib/bgm.ts`，用 Web Audio API 合成柔和循環和弦／琶音（無外部音檔、CDN、第三方請求；try/catch 靜默）；首次使用者手勢啟動（瀏覽器不允許 autoplay），聲音按鈕切換靜音／開啟（`data-music` on/off、`bgm-status` 播放中／已關閉），音量滑桿同步 master gain，卸載停止。
7. **開場文字等看完**：首次載入顯示 `intro-overlay`（標題「酷酷窩」＋三段開場文字＋「看完了，開始吧」按鈕），**無自動關閉 timer**，等待 3.5 秒（桌機與手機皆實測）仍存在，按下才關閉並寫入 localStorage；重看短劇開啟重看浮層（含「正在重看短劇」、按鈕「看完了」）等待 1.2 秒不自動關且不清聊天歷史；重新整理已看過不再自動顯示。

## 3. 角色與模型（依使用者指定，不用 Qwen）
- **工廠監督者（付費）**：`openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，strong，OpenRouter）— 規格／驗收／交付獨立評分；smoke `SMOKE_OK 6*7=42`（`evidence/stage12-factory-smoke.json`，會話 `ses_d3857564fffe6gZKo9fvW2t8fY`，cost US$0.0011606544）。
- **專案監督者（付費）**：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，DeepSeek，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）— 規格、整合、部署、稽核。
- **工人（僅指定三個免費模型之一）**：UI 修正由 **`opencode/iceman-free`** 執行，會話 `ses_d3854f9b8ffebpV3O6CqwWRtZ4`，cost **0**；修改 `ui-stage1/src/app/page.tsx`、`globals.css`、新增 `src/lib/bgm.ts`，`npx tsc --noEmit` exit 0、build exit 0（`evidence/stage12-worker-ui.json`、`stage12-worker-model.txt`）。專案監督者整合微調手機角標與 768–1023 平板 CSS（不生圖、不改模型）。
- 工人 smoke：`opencode/iceman-free` PASS cost 0（`ses_d385741faffeFE2a4dVyh8RWYF`）；`opencode/hy4-flash-free` PASS cost 0（`ses_d38573181ffeXOloF9M89I41Na`）；`openrouter/z-ai/glm-5.3:free` 40 秒逾時（原始 JSON 連續 429 重試，`ses_d385721dfffekPLCY8MIdPTpmr`，cost 0）。無付費工人、無名單外模型。

## 4. 評分與退回紀錄（完整）
| 階段 | 評分者／會話 | 分數 | 結果與說明 | 證據 |
|---|---|---|---|---|
| 規格閘門 | 工廠監督者 DeepSeek V4.1 `ses_d38559719ffeWNvEQ2HqgLb9J0` | **96 PASS**（目標39/40 品質18/20 驗證19/20 合規20/20） | 通過，可派工 | `evidence/stage12-spec-score-deepseek.json` |
| 驗收閘門（獨立） | 工廠監督者 DeepSeek V4.1 `ses_d38468874ffekwol9Do2P581xK` | **93 PASS**（目標39/40 品質18/20 驗證18/20 合規18/20） | 七項全達標、本機＋公開站 209/209、多視窗實測；扣除文件與交付證據待補已於交付前補齊（手機 intro 等待亦已改 3.5 秒重跑） | `evidence/stage12-acceptance-score-deepseek.json` |
| 交付閘門（獨立） | 工廠監督者 DeepSeek V4.1 `ses_d3840d57dffeRxq5bfU9ndZkDW` | **94 PASS**（目標39/40 品質18/20 驗證19/20 合規18/20） | 交付證據齊備、七項全達標、本機＋公開站 209/209；是否可交付＝是 | `evidence/stage12-delivery-score-deepseek.json` |

- 無介面退回重做；本階段未使用 Qwen。

## 5. 程式檢查與測試結果
- `scripts/stage12-ui-audit.mjs`（Chrome headless CDP，1440×900、390×844＋7 種視窗響應式 320×700～1440×900）：本機 **209/209 PASS**（`evidence/stage12-ui-audit.json`）；公開部署站重跑 **209/209 PASS**（`evidence/stage12-deploy-audit.json`）；console error 0、HTTP error 0、外部請求 0；intro 桌機與手機皆等待 3.5 秒不自動關。
- `npx tsc --noEmit`（root 與 ui-stage1）皆 exit 0（`evidence/stage12-typecheck.txt`）；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0、`ui-stage1/out/index.html` 存在（`evidence/stage12-build-local.txt`）。
- 部署：GitHub Actions run `52788337407` success（commit `e8263f6`），公開預覽 HTTP 200；資源 room／sprite／四張 scenes 皆 200（`evidence/stage12-deploy-check.txt`）。
- 正式站未覆蓋：root HTML 部署前後長度 24953、特徵 shop-btn=1/panorama=7/top-btn=11/酷酷窩=7 一致、差分僅 build id/chunk 識別字串、不含 ui-stage1（`evidence/stage12-official-unchanged.txt`）；`git diff 5b1fdda..HEAD -- src public package.json next.config.mjs` 為空。
- 開工前四項硬閘門 PASS（`evidence/stage12-preflight.txt`）；`full_factory_gate.py` PASS（`evidence/stage12-full-gate.txt`）；入口總閘門 11/11 PASS（`evidence/stage12-run-all-gates.txt`）；手機通知已實送（`evidence/stage12-notify.txt`）；免費先用完再付費 PASS（`evidence/stage12-free-before-paid.txt`）；完成旗標 `evidence/stage12-ui-preview.flag`。

## 6. 預設值清單
- 背景音樂以 Web Audio API 合成（C3 系柔和琶音／低音／pad，mute gain 低音量 0.08 上限），無外部音檔與授權問題；首次手勢啟動、初始 `data-music="off"` 避免瀏覽器 autoplay 限制。
- 開場浮層首次顯示並以 localStorage `kw_stage1_intro_seen_v1` 記錄已讀；重看短劇重用同一浮層；不自動關閉。
- 窄螢幕（≤380/≤340）品牌文字以視覺隱藏保留 DOM，避免壓縮六按鈕 44px 觸控目標。
- 768–1023 平板媒體查詢：成品架卡 bottom 172px、小精靈 left 42%、氣泡寬 min(240px,36vw) 以避免與任務卡重疊。
- 手機卡片角標內縮（top/right 6px）避免 scrollWidth 溢出卡片；聊天區 `max-height: min(190px, calc(100vh - 560px))` 依視窗高度自適應。
- 本機稽核伺服器 nohup 常駐僅內部稽核截圖（PID `/tmp/opencode/stage12-local.pid`、日誌 `/tmp/opencode/stage12-local.log`），交付只列公開連結。

## 7. 各階段用量（花費逐項，USD）
| 項目 | 模型／角色 | 會話 ID | 花費（USD） | 證據 |
|---|---|---|---|---|
| 工廠監督者 smoke | `openrouter/deepseek/deepseek-v4.1-flash`（付費監督者） | `ses_d3857564fffe6gZKo9fvW2t8fY` | 0.0011606544 | `evidence/stage12-factory-smoke.json` |
| 規格閘門（96 PASS） | 同上 | `ses_d38559719ffeWNvEQ2HqgLb9J0` | 0.005593342 | `evidence/stage12-spec-score-deepseek.json` |
| 驗收評分（93 PASS） | 同上 | `ses_d38468874ffekwol9Do2P581xK` | 0.04655195838 | `evidence/stage12-acceptance-score-deepseek.json` |
| 交付評分（94 PASS） | 同上 | `ses_d3840d57dffeRxq5bfU9ndZkDW` | 0.0119002788 | `evidence/stage12-delivery-score-deepseek.json` |
| 工人 smoke iceman-free | `opencode/iceman-free`（免費） | `ses_d385741faffeFE2a4dVyh8RWYF` | 0 | `evidence/stage12-smoke-opencode_iceman-free.json` |
| 工人 smoke hy4-flash-free | `opencode/hy4-flash-free`（免費） | `ses_d38573181ffeXOloF9M89I41Na` | 0 | `evidence/stage12-smoke-opencode_hy4-flash-free.json` |
| 工人 smoke glm-5.3:free | `openrouter/z-ai/glm-5.3:free`（免費） | `ses_d385721dfffekPLCY8MIdPTpmr` | 0 | `evidence/stage12-smoke-openrouter_z-ai_glm-5.3_free.json`（40s timeout／429 重試） |
| 工人 UI 實作 | `opencode/iceman-free`（免費） | `ses_d3854f9b8ffebpV3O6CqwWRtZ4` | 0 | `evidence/stage12-worker-ui.json` |
| 專案監督者本階段段 | `openrouter/deepseek/deepseek-v4.1-flash-1214`（付費監督者） | `ses_d38a8c18dffe8jQZ60DXPbZ8xR` | 見 `evidence/stage12-cost-query.txt`（查詢時間點，持續累加） | 唯讀 SQLite `evidence/stage12-cost-query.txt` |

- 明細與小計見 `evidence/stage12-cost-evidence.txt`；工人全部 cost 0、無付費工人、無名單外模型、無編造；**未使用 Qwen**。

## 8. 未完成或風險限制
- 無實機手機：以 Chrome headless 多視窗（320×700～1440×900）模擬＋公開站實拍截圖；未測實體 iOS／Android Safari。
- 背景音樂為 Web Audio 合成（非真實 lo-fi 音檔），headless 無法聽感驗收；實機首次手勢後才會播放（瀏覽器 autoplay 政策）。開場文字／商店／場景／聊天／設定為本地示範狀態（localStorage），無真實 API／扣款／語音。
- 底層房間與小精靈沿用既有靜態素材，未自行生圖；臥室等四張場景沿用既有 stage3 素材（畫風與客廳略有差異，已於前階段揭露）。
- 規格 → 驗收扣分微調項（手機頂部列密度、聊天區與場景膠囊餘裕、場景透視）為觀感空間，未影響功能與不遮擋硬性檢查；列為後續優化。
- 公開連結知道連結的人都能看，請勿輸入機密或個資。
