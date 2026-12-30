# 酷酷窩第九階段｜第一階段：最上層 UI（公開獨立路徑預覽，不覆蓋正式站）

> 依使用者指令：第一階段只做最上層 UI（右上角六按鈕、任務卡、成品架卡、場景頁籤、對話框、商店／設定／我會什麼／工程師底部面板），照 `reference/layout-desktop2.png`／`layout-mobile2.png` 版型圖，桌機手機一致，工程師圖示 `</>`、設定齒輪；公開預覽用不同路徑、不覆蓋正式站、不給本機網址；工人僅用三個指定免費模型、付費只給兩位監督者、花費逐項附證據。

## 1. 公開預覽連結（不同路徑）
- **公開預覽（本階段新 UI）**：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**
- 正式站（原 Stage6 app，**未更動、未覆蓋**）：https://shen-yang-tw.github.io/ai-template/
- ⚠️ 公開連結知道連結的人都能看，請勿輸入機密或個資。
- 公開預覽伺服器已開啟（GitHub Pages，Actions run `52765671022` success）；本階段交付**不提供任何本機／區網網址**。

## 2. 本階段完成範圍（只做最上層 UI）
- 品牌章：✦ 酷酷窩 動畫小樣原型（左上）。
- 右上六按鈕（恰 6 顆、版型圖誤植的第 7 顆重複設定已依指示修正）：開啟聲音、重看短劇、幫助、商店、**工程師（圖示 `</>`）**、**設定（齒輪 SVG `data-icon="gear"`）**。
- 任務卡（今日任務／角標 0／還沒有任務，說一句話交給我／整理全部 ›）；手機收合為右側圖示卡保留角標。
- 成品架卡（成品架／角標 0／完成的作品放在這裡／點選成品 ›）；手機收合為左下圖示卡保留角標。
- 場景頁籤（傍晚、準備晚餐、聊聊天 在一起第1天 ›）；點擊可展開／切換 客廳／臥室／廚房／浴室／庭院。
- 對話框（麥克風＋輸入框「說一句話，例如：幫我整理昨天的檔案」＋橘色送出鈕；送出顯示在地示範回覆）。
- 四個底部面板：**商店**（六商品＋餘額 1,280）、**設定**（AI 帳號連結／語言／音量 70%／通知／備份匯出／刪除資料／v1.0.2）、**我會什麼**（六列教學例句）、**工程師模式**（四模型卡／派發狀態／NT$ 0.012／工具調用與自動重試開關／執行日誌）；另有任務／成品架面板。
- 桌機 1440×900 與手機 390×844 一致呈現；手機依版型圖 MOBILE RULE：卡片收合為圖示保留角標、按鈕縮小、輸入列全寬、場景頁籤置於其上；無水平溢出、無裁切、無遮擋。
- 新 UI 為獨立 Next.js 子應用 `ui-stage1/`（Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind CSS 3.4.1、靜態輸出）；既有正式站 app `src/`、`public/`、`package.json`、`next.config.mjs` 未變更。

## 3. 截圖與版型圖比對
- 預設畫面：`screenshots/stage9-desktop.png`（1440×900）、`screenshots/stage9-mobile.png`（390×844）；公開部署站另有 `stage9-deploy-desktop.png`、`stage9-deploy-mobile.png`。
- **並排版型圖對照**：`screenshots/stage9-compare-desktop.png`、`screenshots/stage9-compare-mobile.png`（左：版型圖內層 app 裁切；右：本階段實拍）；公開站版 `screenshots/stage9-deploy-compare-desktop.png`、`stage9-deploy-compare-mobile.png`。
- 四面板截圖（桌機＋手機）：`stage9-{shop,settings,help,engineer}-{desktop,mobile}.png`；公開站版 `stage9-deploy-*`。
- 稽核：`scripts/stage9-ui-audit.mjs`（Chrome headless 1440×900／390×844，72 項檢查）本機 **72/72 PASS**（`evidence/stage9-ui-audit.json`）、**公開部署站重跑 72/72 PASS**（`evidence/stage9-deploy-audit.json`）；含六按鈕數量與順序、工程師 `</>`、設定齒輪、任務／成品角標 0、所有必要文案、四面板內容與開關、互動（聲音／重看／場景／送出／Esc）、無水平溢出、按鈕觸控 ≥44px、卡片收合 ≤72px、桌機／手機相對位置、console error 0、HTTP error 0、外部請求 0。

## 4. 正式站未被覆蓋與部署
- `.github/workflows/deploy-pages.yml` 建置兩段：正式站 root（既有 `src` 未變更，basePath `/ai-template`）＋預覽 `ui-stage1`（basePath `/ai-template/ui-stage1`）複製到 `out/ui-stage1/` 後上傳同一 Pages artifact；流程含 `! grep -q 'ui-stage1' out/index.html` 防止污染正式站 root。
- 證據 `evidence/stage9-official-unchanged.txt`：部署前後正式站 root HTML 長度皆 25,745 bytes；正規化 Next build id 後內容完全相同=true；特徵計數 `shop-btn=1`／`panorama=7`／`top-btn=11`／`酷酷窩=7` 前後相同；差異僅 Next build id。公開預覽與正式站皆 HTTP 200，預覽資源 room.webp／sprite.webp／shop 縮圖／favicon 皆 200。

## 5. 工人政策與花費（逐項證據）
- **工人白名單（使用者指定）**：`opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；**無付費工人、無名單外模型**；付費只給兩位監督者（工廠監督者 Qwen、專案監督者 DeepSeek）。
- 煙霧測試（只回 `SMOKE_OK 6*7=42`）：
  - `opencode/iceman-free` PASS（`ses_d38ca890cffeo9hmtoLSpY14IC`，cost **0**）；
  - `opencode/hy4-flash-free` PASS（`ses_d38ca89cbffesiBbIN5QVfowlK`，cost **0**）；
  - `openrouter/z-ai/glm-5.3:free` 40 秒逾時（exit 124；原始 JSON 顯示連續 429 provider rate-limit 自動重試，`ses_d38ca8943ffebpz2UWLlcOPmt9`，cost **0**）；證據 `evidence/stage9-smoke-*.json`。
- 實際 UI 實作工人：**`opencode/iceman-free`**（白名單免費模型），會話 `ses_d38c971d8ffeZSGM1FyJr1GmCy`，cost **0**；建立 `ui-stage1/` 全部檔案（Next 設定、Tailwind、layout/page/globals、素材沿用），`npx tsc --noEmit` exit 0、`npm run build` exit 0；`evidence/stage9-worker-ui.json`。專案監督者（付費監督者）負責規格、素材裁切、版面微調、部署與稽核；工廠監督者（付費監督者）負責獨立規格／驗收／交付評分。
- 免費優先：`evidence/stage9-worker-chain.json` 僅列三個免費工人模型，`free_before_paid_check.py` PASS（`evidence/stage9-free-before-paid.txt`）。
- 花費逐項（`evidence/stage9-cost-evidence.txt`）：Qwen 規格閘門 US$0.013196782；Qwen 驗收評分 US$0.012100844；Qwen 交付評分第 1 次 US$0.01117022（89 FAIL）＋複評 US$0.00781475（92 PASS）；Qwen 合計 US$0.044282596；專案監督者主會話第九階段段 US$0.070580875（截至 14:12Z，`evidence/stage9-cost-query.txt`，持續累加）；第九階段可查小計約 US$0.114863471；工人全部 cost 0；無付費工人、無名單外模型。

## 6. 評分與閘門
- 開工前四項硬閘門 PASS（`evidence/stage9-preflight.txt`）：登記檢查、監督者選擇、監督者強度、監督者偏好（工廠 Qwen／專案 DeepSeek／工人先免費；本階段工人依使用者指定白名單）。
- 規格閘門：`SDD-STAGE9-UI.md` v1 **95 PASS**（工廠監督者 Qwen `ses_d38cc06e9ffeepdy2ts5K4Ek0d`，US$0.013196782；`evidence/stage9-spec-score-qwen.json`）。
- 驗收閘門（獨立評分）：**91 PASS**（工廠監督者 Qwen `ses_d38baec10ffeDeQr1XUoxN9306`，US$0.012100844；目標 38/40、品質 18/20、驗證 18/20、合規 17/20；`evidence/stage9-acceptance-score-qwen.json`）；是否可交付＝是。
- 交付閘門（獨立評分）：第 1 次 **89 FAIL**（Qwen 會話 `ses_d38b8db44ffeeZvdI9vsJsYX5I`，US$0.01117022；扣分：引用之 `evidence/stage9-notify.txt` 與 `evidence/stage9-cost-evidence.txt` 缺檔、typecheck 空檔；已全部補齊並補發手機通知）→ 退回補件後複評 **92 PASS**（Qwen 會話 `ses_d38b642a9ffetfSWfMrQej6Hy2`，US$0.00781475；目標 38/40、品質 18/20、驗證 18/20、合規 18/20；是否可交付＝是；`evidence/stage9-delivery-score-qwen-v2.json`）。
- 全廠閘門 `full_factory_gate.py` **PASS**（`evidence/stage9-full-gate.txt`）；root `npx tsc --noEmit` PASS（`evidence/stage9-typecheck-root.txt`）。
- GitHub Actions 部署 run `52765671022` **success**（commit `83363ae`）；公開站稽核 72/72 PASS；手機通知已實送 `2026-12-30T22:09:56 status=200 id=xeBSymd80Jfa`（`factory/evidence/phone-notify.log`、`evidence/stage9-notify.txt`）；root `tsc` 證據補上指令與 `exit_code=0`（`evidence/stage9-typecheck-root.txt`）。

## 7. 已知限制（誠實列表）
- 本階段只做最上層 UI：底層房間背景與小精靈使用既有靜態素材（非新版版型圖的重新繪製背景），四面板內容為本地示範資料，無真實 API／商店扣款／語音辨識／角色 Spine 動畫。
- 無實機手機：以 Chrome headless 390×844 模擬＋公開站實際 HTTP/截圖；未測實體 iOS／Android Safari。
- 版型圖右上角誤植 7 顆按鈕（重複「設定」），依使用者「六按鈕」指示修正為恰 6 顆；版型圖部分文案（如「我在喔」「完成成品」）依使用者原話與 webp 面板參考正規化為「我在聽。」「完成的作品」。
- 公開連結知道連結的人都能看，請勿輸入機密或個資。

## 8. 退回補件紀錄（交付第 1 次 89 FAIL → 補齊重評）
1. 手機通知檔缺：已以 `factory/notify_phone.py` 實送第九階段完工通知（`2026-12-30T22:09:56 status=200 id=xeBSymd80Jfa`），落檔 `evidence/stage9-notify.txt` 與 `factory/evidence/phone-notify.log`。
2. 花費證據檔缺：已建立 `evidence/stage9-cost-evidence.txt`（逐項列 Qwen 規格／驗收／交付第1次、工人三模型 smoke 與 iceman 實作 cost 0、專案監督者唯讀 SQLite 第九階段段成本）。
3. root typecheck 空檔：已重產 `evidence/stage9-typecheck-root.txt` 含指令、時間、`exit_code=0`、結論 PASS。
