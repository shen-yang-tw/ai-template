# 酷酷窩第十階段｜ui-stage1 三處 UI 修正（公開獨立路徑預覽，不覆蓋正式站）

> 使用者指令：修 ui-stage1 三處（①設定面板左右排列不堆疊、②任務／成品架卡加文字標籤、③底部卡片與對話框間距拉開不遮擋），附公開預覽與截圖；工人只能用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`，不准用付費工人，付費只給兩位監督者，花費逐項附證據；公開預覽不同路徑、不覆蓋正式站、不給本機網址。

## 1. 公開預覽與截圖
- **公開預覽（不同路徑，不覆蓋正式站）**：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**
- 公開預覽伺服器已開啟（GitHub Pages，Actions run `52772757343` success）；本階段交付**不提供任何本機／區網網址**。
- 正式站（未更動、未覆蓋）：https://shen-yang-tw.github.io/ai-template/
- ⚠️ 公開連結**知道連結的人都能看**，請勿輸入機密或個資。
- **截圖**（皆為公開部署站實拍）：
  - 桌機預設：`screenshots/stage10-deploy-desktop.png`（1440×900）
  - 手機預設：`screenshots/stage10-deploy-mobile.png`（390×844）— 手機任務卡與成品架卡已顯示文字標籤「今日任務」「成品架」
  - 設定面板（左右排列）：`screenshots/stage10-deploy-settings-desktop.png`、`stage10-deploy-settings-mobile.png`
  - 版型圖並排比較：`screenshots/stage10-deploy-compare-desktop.png`、`stage10-deploy-compare-mobile.png`
  - 四面板（桌機＋手機）：`screenshots/stage10-deploy-{shop,settings,help,engineer}-{desktop,mobile}.png`
  - 本機稽核版：`screenshots/stage10-*.png`

## 2. 本階段修正內容（只改 ui-stage1）
1. **設定面板左右排列不堆疊**：`.setting-row`／`.setting-account` 在桌機與手機一律 `flex-direction: row`（左側標題＋說明、右側控制項：未連結›／繁體中文／音量滑桿 70%／通知開關／›）；移除手機 media query 原本的 `flex-direction: column` 堆疊規則；手機縮小字級與滑桿寬度，無水平溢出。
2. **任務／成品架卡加文字標籤**：`data-testid="task-label"`（今日任務）與 `data-testid="shelf-label"`（成品架）於桌機與手機皆為可見文字；手機收合卡片寬 80px（≤96px），除圖示與角標 0 外顯示文字標籤，點擊仍開啟對應面板。
3. **底部卡片與對話框間距拉開不遮擋**：桌機場景頁籤與對話框間距 20px、成品架卡與對話框 40px；手機 26px／90px；成品架卡、場景頁籤、任務卡、對話框彼此 bounding box 交集皆為 0；對話回覆氣泡不遮擋場景頁籤與對話框。
- 既有正式站 app `src/`、`public/`、`package.json`、`next.config.mjs` 維持 `5b1fdda` 未變更；未新增或自行生成任何圖片素材。

## 3. 角色與模型
- **工廠監督者（付費）**：`openrouter/qwen/qwen3.8-flash`（strong，Qwen；依偏好規則 Gemini 免費 0% 不可用改用 Qwen）— 規格／驗收／交付獨立評分。
- **專案監督者（付費）**：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，DeepSeek，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）— 規格、整合、部署、稽核。
- **工人（僅指定三個免費模型之一）**：UI 修正由 **`opencode/iceman-free`** 執行，會話 `ses_d389c31b6ffezqiwqegHW6lNd4`，cost **0**；僅改 `ui-stage1/src/app/page.tsx` 與 `globals.css`，`npx tsc --noEmit` exit 0、build exit 0（`evidence/stage10-worker-ui.json`）。
- 煙霧測試：`opencode/iceman-free` PASS cost 0（`ses_d389d7cc2ffeXIejagQAeJKUMm`）；`opencode/hy4-flash-free` PASS cost 0（`ses_d389cf753ffeoZtOVU0AXb5j0a`）；`openrouter/z-ai/glm-5.3:free` 40 秒逾時（原始 JSON 顯示連續 429 重試，`ses_d389ce70bffeJJQteHHzzyGPn5`，cost 0）。無付費工人、無名單外模型。

## 4. 評分與退回紀錄（完整）
| 階段 | 評分者／會話 | 分數 | 結果與說明 | 證據 |
|---|---|---|---|---|
| 規格閘門 | 工廠監督者 Qwen `ses_d389f0218ffeqpbKaDovOy746G` | **95 PASS**（目標38/40 品質19/20 驗證19/20 合規19/20） | 通過，可派工 | `evidence/stage10-spec-score-qwen.json` |
| 驗收閘門（獨立） | 工廠監督者 Qwen `ses_d38933a5affer6f9iIi0GU3A6d` | **95 PASS**（目標38/40 品質19/20 驗證19/20 合規19/20） | 本機＋公開站稽核 84/84、截圖目視確認三處修正；是否可交付＝是 | `evidence/stage10-acceptance-score-qwen-v2.json` |
| 驗收閘門第 1 次嘗試 | 工廠監督者 Qwen `ses_d38965e0effeX731NfMAsMyvJN` | 未完成（200 秒逾時，exit 124） | 花費 US$0.036575366 已照實計入成本；改用精簡證據清單重評（上一列） | 原始輸出 `evidence/stage10-acceptance-score-qwen.json` |
| 交付閘門（獨立） | 工廠監督者 Qwen `ses_d389031ceffeBnNI1VFQHCTqHC` | **95 PASS**（目標38/40 品質19/20 驗證19/20 合規19/20） | 交付證據齊備、三處修正與公開站稽核 84/84；是否可交付＝是 | `evidence/stage10-delivery-score-qwen.json` |

- 本階段無介面退回重做；唯一插曲為驗收評分第 1 次逾時（已照實計費），重跑後 95 PASS；交付閘門一次 95 PASS。

## 5. 程式檢查與測試結果
- `scripts/stage10-ui-audit.mjs`（Chrome headless 1440×900／390×844）：本機 **84/84 PASS**（含第九階段 72 項回歸＋12 項新檢查：設定面板左右排列、文字標籤可見、間距 ≥16／≥24px、無交集、回覆氣泡不遮擋；`evidence/stage10-ui-audit.json`）；公開部署站重跑 **84/84 PASS**（`evidence/stage10-deploy-audit.json`）。
- `npx tsc --noEmit`（root 與 ui-stage1）皆 exit 0（`evidence/stage10-typecheck.txt`）；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0、`ui-stage1/out/index.html` 存在（`evidence/stage10-build-local.txt`）。
- 部署：GitHub Actions run `52772757343` success（commit `1ab34f9`），公開預覽 HTTP 200，資源 room/sprite/shop/favicon 皆 200（`evidence/stage10-deploy-check.txt`）。
- 正式站未覆蓋：root HTML 部署前後長度 24953、特徵 `shop-btn=1/panorama=7/top-btn=11/酷酷窩=7` 一致、正規化 build id 後內容相同、不含 ui-stage1（`evidence/stage10-official-unchanged.txt`）；`git diff 5b1fdda..HEAD -- src public package.json next.config.mjs` 為空。
- 開工前四項硬閘門全 PASS（`evidence/stage10-preflight.txt`）；`full_factory_gate.py` PASS（`evidence/stage10-full-gate.txt`）；入口總閘門 11/11 PASS（`evidence/stage10-run-all-gates.txt`）；手機通知已實送（`evidence/stage10-notify.txt`、`factory/evidence/phone-notify.log`）；免費先用完再付費 PASS（`evidence/stage10-free-before-paid.txt`）。

## 6. 預設值清單
- 預覽路徑沿用第九階段的 `/ui-stage1/`（與正式站 root 不同路徑）；本階段修正的就是此 `ui-stage1`，正式站不覆蓋。
- 手機卡片寬度由 68px 調整為 80px 以容納可見文字標籤（維持收合圖示卡、≤96px）。
- 手機設定面板採縮小字級與滑桿寬度而非堆疊，達成左右排列且無水平溢出。
- 底部間距採「場景頁籤與對話框 ≥16px、成品架卡與對話框 ≥24px、彼此零交集」的固定值；不論斷點皆維持同一相對佈局。
- 截圖與稽核沿用 Chrome headless 390×844／1440×900；無實機手機（列風險限制）。
- 稽核腳本、截圖前綴與證據檔沿用第九階段 naming 規則改為 `stage10`。

## 7. 各階段用量（花費逐項，USD）
| 項目 | 模型／角色 | 會話 ID | 花費（USD） | 證據 |
|---|---|---|---|---|
| 規格閘門（95 PASS） | 工廠監督者 `openrouter/qwen/qwen3.8-flash`（付費） | `ses_d389f0218ffeqpbKaDovOy746G` | 0.009937446 | `evidence/stage10-spec-score-qwen.json` |
| 驗收評分第 1 次（逾時 exit124） | 同上 | `ses_d38965e0effeX731NfMAsMyvJN` | 0.036575366 | `evidence/stage10-acceptance-score-qwen.json` |
| 驗收評分第 2 次（95 PASS） | 同上 | `ses_d38933a5affer6f9iIi0GU3A6d` | 0.036008554 | `evidence/stage10-acceptance-score-qwen-v2.json` |
| 交付評分（95 PASS） | 同上 | `ses_d389031ceffeBnNI1VFQHCTqHC` | 0.034283042 | `evidence/stage10-delivery-score-qwen.json` |
| 工人 smoke iceman-free | `opencode/iceman-free`（免費） | `ses_d389d7cc2ffeXIejagQAeJKUMm` | 0 | `evidence/stage10-smoke-opencode_iceman-free.json` |
| 工人 smoke hy4-flash-free | `opencode/hy4-flash-free`（免費） | `ses_d389cf753ffeoZtOVU0AXb5j0a` | 0 | `evidence/stage10-smoke-opencode_hy4-flash-free.json` |
| 工人 smoke glm-5.3:free | `openrouter/z-ai/glm-5.3:free`（免費） | `ses_d389ce70bffeJJQteHHzzyGPn5` | 0 | `evidence/stage10-smoke-openrouter_z-ai_glm-5.3_free.json`（40s timeout／429 重試） |
| 工人 UI 實作 | `opencode/iceman-free`（免費） | `ses_d389c31b6ffezqiwqegHW6lNd4` | 0 | `evidence/stage10-worker-ui.json` |
| 專案監督者本階段段 | `openrouter/deepseek/deepseek-v4.1-flash-1214`（付費監督者） | `ses_d38a8c18dffe8jQZ60DXPbZ8xR` | 見 `evidence/stage10-cost-query.txt`（查詢時間點，持續累加） | 唯讀 SQLite `evidence/stage10-cost-query.txt` |

- 明細與小計見 `evidence/stage10-cost-evidence.txt`；工人全部 cost 0、無付費工人、無名單外模型、無編造。

## 8. 未完成或風險限制
- 無實機手機：以 Chrome headless 390×844 模擬＋公開站實拍截圖；未測實體 iOS／Android Safari。
- 只做最上層 UI 三處修正；四面板為本地示範資料、無真實 API／扣款／語音；底層房間與小精靈沿用既有靜態素材（未自行生圖）。
- 公開連結知道連結的人都能看，請勿輸入機密或個資。
