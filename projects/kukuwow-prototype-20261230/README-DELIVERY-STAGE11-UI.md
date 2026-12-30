# 酷酷窩第十一階段｜ui-stage1 七項互動修正（公開獨立路徑預覽，不覆蓋正式站）

> 使用者指令：修 ui-stage1 七項（①商店分類過濾與購買回饋、②場景切換真的換、③聊天保留歷史、④膠囊留間距、⑤Logo 小精靈不重疊、⑥提示條不蓋卡片、⑦設定列可點）；工人只能用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`，不准用付費工人，付費只給兩位監督者，花費逐項附證據；監督者：工廠 DeepSeek V4.1、專案 deepseek-v4.1-flash-1214，不用 Qwen；公開預覽不同路徑、不覆蓋正式站、不給本機網址；附公開預覽與截圖。

## 1. 公開預覽與截圖
- **公開預覽（不同路徑，不覆蓋正式站）**：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**
- 公開預覽伺服器已開啟（GitHub Pages，Actions run `52780335759` success）；本階段交付**不提供任何本機／區網網址**。
- 正式站（未更動、未覆蓋）：https://shen-yang-tw.github.io/ai-template/
- ⚠️ 公開連結**知道連結的人都能看**，請勿輸入機密或個資。
- **截圖**（公開部署站實拍）：
  - 桌機預設：`screenshots/stage11-deploy-desktop.png`；手機預設：`stage11-deploy-mobile.png`
  - 版型圖並排比較：`screenshots/stage11-deploy-compare-desktop.png`、`stage11-deploy-compare-mobile.png`
  - 四面板：`screenshots/stage11-deploy-{shop,settings,help,engineer}-{desktop,mobile}.png`
  - 操作後截圖：`stage11-deploy-shop-filter-{desktop,mobile}.png`、`stage11-deploy-shop-bought-{desktop,mobile}.png`、`stage11-deploy-scene-bedroom-{desktop,mobile}.png`、`stage11-deploy-chat-history-{desktop,mobile}.png`、`stage11-deploy-settings-clicked-{desktop,mobile}.png`

## 2. 本階段七項修正
1. **商店分類過濾與購買回饋**：分類膠囊真正過濾（全部 6／家具 1 波斯地毯／裝飾 3 龜背芋盆栽・南瓜抱枕・風景掛畫／燈具 1 暖黃吊燈／寵物 1 貓咪窩墊／特效 0＋「此分類暫無商品」）；購買有回饋（`shop-feedback` 顯示已購買與品名）、餘額即時扣款含千分位（買南瓜抱枕 180 → 1,100）、已購買按鈕變「已購買」並 disabled 不重複扣款、不足顯示「星星幣不足」。
2. **場景切換真的換**：場景選單選 臥室／廚房／浴室／庭院 真正更換背景圖（既有專案素材複製到 `ui-stage1/public/assets/scenes/`，不生圖）與 `data-scene`、aria-label、頁籤文案同步；切回客廳恢復 `room.webp`；預設客廳保留原第十階段文案。
3. **聊天保留歷史**：送出改為累加不覆蓋（兩句 → 4 則 `.chat-msg`），寫入 localStorage `kw_stage1_chat_history_v1`，重整後仍保留 4 則；重看短劇只顯示提示條不清空歷史；以 `useEffect` 掛載後還原避免 hydration 錯誤。
4. **膠囊留間距**：桌機六按鈕相鄰 ≥10px、手機 ≥5px 且不相連；商店分類間距桌機 10px／手機 8px；手機品牌章縮小不與按鈕重疊。
5. **Logo 小精靈不重疊**：品牌章與小精靈、主／副氣泡 bounding box 交集皆為 0（桌機與手機）；品牌章不與右上按鈕重疊。
6. **提示條不蓋卡片**：新增全域提示條 `hint-bar`（桌機 top 104px、寬 min(420px, 100vw−700px)；手機 top 68px 左右 12px；3.2 秒自動清除），與品牌章、右上六按鈕、任務卡、成品架卡、場景頁籤、對話框、小精靈氣泡交集皆 0；聊天訊息區限高 190px 可捲動、手機避開成品架卡與任務卡。
7. **設定列可點**：六列設定卡皆有 `role=button`／`tabIndex=0`，滑鼠與鍵盤 Enter／Space 皆可操作並回饋：AI 帳號連結切換已連結、語言循環 繁中→English→日本語、音量 +10、通知開關、備份匯出回饋、刪除資料清除本機聊天歷史並回饋。

## 3. 角色與模型（依使用者指定，不用 Qwen）
- **工廠監督者（付費）**：`openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，strong，OpenRouter）— 規格／驗收／交付獨立評分；smoke `SMOKE_OK 6*7=42`（`evidence/stage11-factory-smoke.json`，會話 `ses_d387c0d95ffelg5yggnVFrhAXR`，cost US$0.001027012）。
- **專案監督者（付費）**：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，DeepSeek，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）— 規格、整合、素材複製、部署、稽核。
- **工人（僅指定三個免費模型之一）**：UI 修正由 **`opencode/iceman-free`** 執行，會話 `ses_d3878f07dffeZ9HWPc8VZ64BcD`，cost **0**；僅改 `ui-stage1/src/app/page.tsx` 與 `globals.css`，`npx tsc --noEmit` exit 0、build exit 0（`evidence/stage11-worker-ui.json`）。
- 工人 smoke：`opencode/iceman-free` PASS cost 0（`ses_d387a14ebffezOQdfOp82w3NK1`）；`opencode/hy4-flash-free` PASS cost 0（`ses_d387a01daffebjM9Qw8VlspTAk`）；`openrouter/z-ai/glm-5.3:free` 40 秒逾時（原始 JSON 顯示連續 429 重試，`ses_d3879ea88ffepxf9afF556Y24c`，cost 0）。無付費工人、無名單外模型。
- 監督者登記已更新 `factory/supervisor-registry.md`（`USER_SUPERVISOR_OVERRIDE_NO_QWEN=1`：工廠 DeepSeek V4.1、專案 deepseek-v4.1-flash-1214，不用 Qwen），並更新 `supervisor_selection_check.py`／`supervisor_preference_check.py` 支援使用者明確覆蓋；四項 preflight 全 PASS（`evidence/stage11-preflight.txt`）。

## 4. 評分與退回紀錄（完整）
| 階段 | 評分者／會話 | 分數 | 結果與說明 | 證據 |
|---|---|---|---|---|
| 規格閘門第 1 次 | 工廠監督者 DeepSeek V4.1 `ses_d387ba06fffe78G0qqBoMjSTum` | 89 FAIL | 扣分：hint-bar 落點未定義、場景頁籤與凍結文案衝突、hydration 未寫、千分位未驗、鍵盤未稽核等 → 補進 SDD 後重評 | `evidence/stage11-spec-score-deepseek.json` |
| 規格閘門第 2 次 | 工廠監督者 DeepSeek V4.1 `ses_d387a98c1ffeSDTFCrG286Tlb6` | **97 PASS**（目標39/40 品質19/20 驗證19/20 合規20/20） | 通過，可派工 | `evidence/stage11-spec-score-deepseek-v2.json` |
| 驗收閘門（獨立） | 工廠監督者 DeepSeek V4.1 `ses_d386f8a0dffeppKPYG5JUCry3r` | **93 PASS**（目標39/40 品質18/20 驗證19/20 合規17/20） | 七項全達標、本機＋公開站 130/130；扣分已於交付前補齊（總帳、旗標、成本、通知、全廠／總閘門證據） | `evidence/stage11-acceptance-score-deepseek.json` |
| 交付閘門（獨立） | 工廠監督者 DeepSeek V4.1 `ses_d386cc209ffecgj6FsJX0Fycwp` | **92 PASS**（目標39/40 品質17/20 驗證18/20 合規18/20） | 交付證據齊備、七項全達標、本機＋公開站 130/130；扣分項（場景截圖未等待載入、手機聊天第4則截斷、registry工人列、未入庫）已於最終 commit 全部修正（預載場景＋稽核等待載入完成＋手機聊天訊息緊湊、registry 同步三免費白名單、全部入庫推送）；是否可交付＝是 | `evidence/stage11-delivery-score-deepseek.json` |

- 退回紀錄：交付評分 92 PASS 之扣分（場景截圖未等圖載入／手機聊天截圖截斷／registry 工人列／檔案未入庫）已於最終 commit `4ee92f1` 修正並重跑公開站稽核 130/130。
- 退回紀錄：規格第 1 次 89 FAIL → SDD 補齊 8 項扣分（hint-bar 精確落點、場景頁籤保留預設文案、useEffect hydration、購買 180→1,100 千分位、鍵盤 Enter/Space 稽核、hint-bar 交集加入 top-buttons、僅複製 4 張場景素材與工人備援規則、nohup 內部伺服器）→ 第 2 次 97 PASS；無介面退回重做。

## 5. 程式檢查與測試結果
- `scripts/stage11-ui-audit.mjs`（Chrome headless 1440×900／390×844）：本機 **130/130 PASS**（含第十階段 84 項回歸＋46 項新檢查；`evidence/stage11-ui-audit.json`）；公開部署站重跑 **130/130 PASS**（`evidence/stage11-deploy-audit.json`）；console error 0、HTTP error 0、外部請求 0。
- `npx tsc --noEmit`（root 與 ui-stage1）皆 exit 0（`evidence/stage11-typecheck.txt`）；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0、`ui-stage1/out/index.html` 存在（`evidence/stage11-build-local.txt`）。
- 部署：首輪 GitHub Actions run `52780335759` success（commit `b4230bf`）、最終 run `52782053125` success（commit `4ee92f1`），公開預覽 HTTP 200；資源 room／sprite／四張 scenes 皆 200（`evidence/stage11-deploy-check.txt`）。
- 正式站未覆蓋：root HTML 部署前後長度 24953、特徵 shop-btn=1/panorama=7/top-btn=11/酷酷窩=7 一致、差分僅 build id／chunk 識別字串、不含 ui-stage1（`evidence/stage11-official-unchanged.txt`）；`git diff 5b1fdda..HEAD -- src public package.json next.config.mjs` 為空。
- 開工前四項硬閘門 PASS（`evidence/stage11-preflight.txt`）；`full_factory_gate.py` PASS（`evidence/stage11-full-gate.txt`）；入口總閘門 11/11 PASS（`evidence/stage11-run-all-gates.txt`）；手機通知已實送（`evidence/stage11-notify.txt`）；免費先用完再付費 PASS（`evidence/stage11-free-before-paid.txt`）；完成旗標 `evidence/stage11-ui-preview.flag`。

## 6. 預設值清單
- 場景切換素材沿用專案既有 `public/assets/stage3/{bedroom,kitchen,bathroom,courtyard}.webp`（由監督者複製至 `ui-stage1/public/assets/scenes/`，不生成圖片；客廳沿用原 `room.webp`）。
- 商店餘額與購買為本地示範狀態（localStorage 不存商店）；購買驗證用南瓜抱枕 180 讓餘額 1,280→1,100 同時驗千分位。
- 聊天歷史僅存 localStorage `kw_stage1_chat_history_v1`（T1 本機示範資料，無後端、不上傳）。
- 提示條自動 3.2 秒清除；聊天區限高 190px 可捲動。
- 膠囊間距手機調整品牌章縮小與 gap 5px 以維持六按鈕 ≥44px 觸控且不與品牌重疊。
- 本機稽核伺服器以 nohup 常駐僅供內部稽核截圖（PID 記錄 `/tmp/opencode/stage11-local.pid`，日誌 `/tmp/opencode/stage11-local.log`），交付只給公開連結。
- 稽核／截圖前綴沿用規則改為 `stage11`。

## 7. 各階段用量（花費逐項，USD）
| 項目 | 模型／角色 | 會話 ID | 花費（USD） | 證據 |
|---|---|---|---|---|
| 工廠監督者 smoke | `openrouter/deepseek/deepseek-v4.1-flash`（付費監督者） | `ses_d387c0d95ffelg5yggnVFrhAXR` | 0.001027012 | `evidence/stage11-factory-smoke.json` |
| 規格閘門第 1 次（89 FAIL） | 同上 | `ses_d387ba06fffe78G0qqBoMjSTum` | 0.01365498 | `evidence/stage11-spec-score-deepseek.json` |
| 規格閘門第 2 次（97 PASS） | 同上 | `ses_d387a98c1ffeSDTFCrG286Tlb6` | 0.007271856 | `evidence/stage11-spec-score-deepseek-v2.json` |
| 驗收評分（93 PASS） | 同上 | `ses_d386f8a0dffeppKPYG5JUCry3r` | 0.018072748 | `evidence/stage11-acceptance-score-deepseek.json` |
| 交付評分（92 PASS） | 同上 | `ses_d386cc209ffecgj6FsJX0Fycwp` | 0.0155356848 | `evidence/stage11-delivery-score-deepseek.json` |
| 工人 smoke iceman-free | `opencode/iceman-free`（免費） | `ses_d387a14ebffezOQdfOp82w3NK1` | 0 | `evidence/stage11-smoke-opencode_iceman-free.json` |
| 工人 smoke hy4-flash-free | `opencode/hy4-flash-free`（免費） | `ses_d387a01daffebjM9Qw8VlspTAk` | 0 | `evidence/stage11-smoke-opencode_hy4-flash-free.json` |
| 工人 smoke glm-5.3:free | `openrouter/z-ai/glm-5.3:free`（免費） | `ses_d3879ea88ffepxf9afF556Y24c` | 0 | `evidence/stage11-smoke-openrouter_z-ai_glm-5.3_free.json`（40s timeout／429 重試） |
| 工人 UI 實作 | `opencode/iceman-free`（免費） | `ses_d3878f07dffeZ9HWPc8VZ64BcD` | 0 | `evidence/stage11-worker-ui.json` |
| 專案監督者本階段段 | `openrouter/deepseek/deepseek-v4.1-flash-1214`（付費監督者） | `ses_d38a8c18dffe8jQZ60DXPbZ8xR` | 見 `evidence/stage11-cost-query.txt`（查詢時間點，持續累加） | 唯讀 SQLite `evidence/stage11-cost-query.txt` |

- 明細與小計見 `evidence/stage11-cost-evidence.txt`；工人全部 cost 0、無付費工人、無名單外模型、無編造；**未使用 Qwen**。

## 8. 未完成或風險限制
- 無實機手機：以 Chrome headless 390×844 模擬＋公開站實拍截圖；未測實體 iOS／Android Safari。
- 只做最上層 UI 互動修正：商店／場景／聊天／設定為本地示範狀態（localStorage），無真實 API／扣款／語音；底層房間與小精靈沿用既有靜態素材，未自行生圖；四張場景素材沿用專案既有 stage3 素材（非重新繪製）。
- 規格評分提及之 hint-bar 中間寬帶（768–1000px）寬度公式較窄，僅稽核 1440×900 與 390×844；列已知限制。
- 公開連結知道連結的人都能看，請勿輸入機密或個資。
