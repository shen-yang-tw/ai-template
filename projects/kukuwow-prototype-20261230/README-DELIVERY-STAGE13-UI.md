# 酷酷窩第十三階段｜ui-stage1 四項關鍵體驗修正（公開獨立路徑預覽，不覆蓋正式站）

> 使用者指令：務必確認做到（已修改多次未改善）：①Edge/Chrome 底部膠囊對話框完整顯示並留安全間距；②開場用指定小精靈台詞**全文**等看完；③Logo 小精靈不重疊；④背景音樂**真有聲**。工人只能用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`，不准用付費工人，付費只給兩位監督者，花費逐項附證據；監督者工廠 DeepSeek V4.1、專案 deepseek-v4.1-flash-1214（不用 Qwen）；公開預覽不同路徑、不覆蓋正式站、不給本機網址。

## 1. 公開預覽與截圖
- **公開預覽（不同路徑，不覆蓋正式站）**：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**
- 公開預覽伺服器已開啟（GitHub Pages，Actions run `52806937803` success）；本階段交付**不提供任何本機／區網網址**。
- 正式站（未更動、未覆蓋）：https://shen-yang-tw.github.io/ai-template/
- ⚠️ 公開連結**知道連結的人都能看**，請勿輸入機密或個資。
- **截圖**（公開部署站實拍）：
  - 開場指定台詞全文：`screenshots/stage13-deploy-intro-desktop.png`、`stage13-deploy-intro-mobile.png`、`stage13-deploy-intro-360x640.png`
  - 手機底部膠囊安全間距：`stage13-deploy-mobile-390x844.png`、`stage13-deploy-mobile-360x640.png`、`stage13-deploy-mobile-320x568.png`
  - 桌機／手機預設：`stage13-deploy-desktop.png`、`stage13-deploy-mobile.png`
  - 版型圖並排比較：`stage13-deploy-compare-desktop.png`、`stage13-deploy-compare-mobile.png`
  - 四面板與操作後：`stage13-deploy-{shop,settings,help,engineer}-{desktop,mobile}.png`、`stage13-deploy-{shop-filter,shop-bought,scene-bedroom,chat-history,settings-clicked}-{desktop,mobile}.png`

## 2. 本階段四項修正（實測證明）
1. **Edge/Chrome 底部膠囊對話框完整顯示＋安全間距**：
   - `.scene-root` 改用 `height: 100vh; height: 100dvh;`（動態可視高度，避免行動瀏覽器工具列遮住底部）；手機加入 `env(safe-area-inset-bottom)` 安全距離並 `box-sizing: border-box`。
   - 手機 `.chat-bar` bottom `calc(16px + env(safe-area-inset-bottom, 0px))`、寬 `calc(100vw - 24px)`；`.scene-tabs-wrap` bottom 104px+safe、`.shelf-card` bottom 168px+safe、`.chat-reply` bottom 150px+safe。
   - **320×568、360×640、390×844、412×915 四種手機視窗實測 PASS**：對話框距底 16px（≥12）、完整在視窗內、麥克風/輸入框/送出鈕全在對話框內（輸入寬 170/210/240/262 ≥100）、與場景頁籤垂直 gap 26px（≥16）、不重疊卡片、無水平溢出、`scene-root` 高度=可視高度；320×568 聊天回覆限高可捲動且不遮擋。
2. **開場用指定小精靈台詞全文等看完**：
   - `[data-testid="intro-elf-line"]` 以**單一文字元素逐字**呈現使用者提供台詞全文（包含「生活 、一起變老」之半形空格與內外引號），與使用者原文完全一致；標題「酷酷窩」、按鈕「看完了，開始吧」。
   - **無自動關閉 timer**：桌機與手機都實測等待 **3.5 秒**仍顯示；按下按鈕才關閉並寫入 localStorage `kw_stage1_intro_seen_v1='1'`；重新整理不再自動顯示；320×568／360×640 卡片可捲動看完且按鈕可點。
   - 重看短劇開啟同一浮層（含「正在重看短劇…」＋同一台詞全文、按鈕「看完了」），等 1.2 秒不自動關，關閉後聊天歷史不變。
3. **Logo 小精靈不重疊**：在 320×568、360×640、390×844、412×915、768×1024、1024×768、1280×720、1440×900 八種視窗，品牌章與小精靈、主副氣泡、右上按鈕零交集；品牌右緣與第一顆按鈕間距 ≥4px；六按鈕 ≥44px、相鄰間距符合門檻（桌機 ≥10／手機 ≥6／≤340px ≥3）且不重疊。
4. **背景音樂真有聲**：
   - 修正聲音按鈕語意（過去第一下反而變靜音導致聽不到）：初始「開啟聲音」/off；**第一下即同步建立或 resume AudioContext、立即播放可聽和弦並每 1.4 秒循環**，按鈕變「關閉聲音」/`aria-pressed=true`/`data-music=on`；第二下關閉；第三下可再開。
   - `ui-stage1/src/lib/bgm.ts` 以 Web Audio API 合成（無外部音檔／CDN），`masterGain → AnalyserNode → destination`，gain = 音量×0.22；`getState()` 回傳 ctxState/running/masterGain/level。
   - **實測（本機與公開站）**：`ctxState="running"`、`running=true`、`masterGain=0.154`、`level≈0.0043`（Analyser 實測波形能量 >0.0001，證明真的有聲音輸出）；音量滑桿 70%→80% 時 gain 同步 0.154→0.176；桌面與手機皆通過（`evidence/stage13-bgm-runtime.txt`）。

## 3. 角色與模型（依使用者指定，不用 Qwen）
- **工廠監督者（付費）**：`openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，strong）— smoke `SMOKE_OK 6*7=42`（`evidence/stage13-factory-smoke.json`，會話 `ses_d37f34819ffeSpNyMKtjdUjDPE`，cost US$0.0014780298）。
- **專案監督者（付費）**：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）。
- **工人（僅指定三個免費模型之一）**：UI 修正由 **`opencode/iceman-free`** 執行，會話 `ses_d37efe185ffehHH1bzpyobzIJG`，cost **0**；修改 `ui-stage1/src/app/page.tsx`、`globals.css`、`src/lib/bgm.ts`，tsc exit 0、build exit 0（`evidence/stage13-worker-ui.json`、`stage13-worker-model.txt`）。
- 工人 smoke 三模型全通過：`opencode/iceman-free` PASS cost0（`ses_d37f33c3bffecW1Yd9WhAMwbYg`）、`opencode/hy4-flash-free` PASS cost0（`ses_d37f32b2effezVPBo5XbfKHih0`）、`openrouter/z-ai/glm-5.3:free` PASS cost0（`ses_d37f31435ffeoByCmeg0inwhQX`）。無付費工人、無名單外模型。

## 4. 評分與退回紀錄（完整）
| 階段 | 評分者／會話 | 分數 | 結果與說明 | 證據 |
|---|---|---|---|---|
| 規格閘門第 1 次 | 工廠監督者 DeepSeek V4.1 `ses_d37f23d8cffe7fGiAOVaMbFIQ7` | FAIL（扣分：台詞全文與舊文案差異未釐清、安全距離 12px、短高度聊天區可讀性、監督者不得兼任工人等） | 退回 → 修訂 SDD：台詞以使用者最新訊息為唯一正本、bottom≤H−12、chat-reply clamp 可讀、嚴禁監督者代寫、截圖清單窮舉、工人煙霧判準 | `evidence/stage13-spec-score-deepseek.json` |
| 規格閘門第 2 次 | 工廠監督者 DeepSeek V4.1 `ses_d37f0da25ffe0eRfVDPu14Q8vk` | **95 PASS**（目標38/40 品質19/20 驗證19/20 合規19/20） | 通過，可派工 | `evidence/stage13-spec-score-deepseek-v2.json` |
| 驗收閘門（獨立） | 工廠監督者 DeepSeek V4.1 `ses_d37e80bbbffelU7SW7fQplecW7` | **92 PASS**（目標39/40 品質18/20 驗證19/20 合規16/20） | 四項全達標、本機＋公開站 229/229、bgm runtime 實測有波形；扣分已於交付前補齊（worker model、全部交付證據與文件） | `evidence/stage13-acceptance-score-deepseek.json` |
| 交付閘門（獨立） | 工廠監督者 DeepSeek V4.1 `ses_d37e44be3ffef2FG29379ovBAa` | **95 PASS**（目標39/40 品質18/20 驗證19/20 合規19/20） | 四項全達標、本機＋公開站 229/229、bgm runtime 有波形、交付證據齊備；是否可交付＝是 | `evidence/stage13-delivery-score-deepseek.json` |

- 退回紀錄：規格第 1 次 FAIL → SDD 補齊並明確定義台詞最新正本後第 2 次 95 PASS；無介面退回重做；未使用 Qwen。

## 5. 程式檢查與測試結果
- `scripts/stage13-ui-audit.mjs`：本機 **229/229 PASS**（`evidence/stage13-ui-audit.json`）；公開部署站 **229/229 PASS**（`evidence/stage13-deploy-audit.json`）；包含 intro 全文逐字＋等待 3.5 秒、bgm 實際 running/gain/level 量測、八視窗 Logo/膠囊/提示條/卡片、四種手機視窗底部對話框安全間距、商店/場景/聊天/設定回歸、console/HTTP/外部請求 0。
- `evidence/stage13-bgm-runtime.txt`：桌面/手機/音量調整實測 `ctxState=running`、`masterGain=0.154~0.176`、`level≈0.001~0.005`。
- `npx tsc --noEmit`（root、ui-stage1）exit 0（`evidence/stage13-typecheck.txt`）；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0（`evidence/stage13-build-local.txt`）。
- 部署：GitHub Actions run `52806937803` success（commit `efd0419`）；公開預覽 HTTP 200、資源 200（`evidence/stage13-deploy-check.txt`）。
- 正式站未覆蓋：root 特徵 24953/1/7/11/7 前後一致、差分僅 build id/chunk、不含 ui-stage1（`evidence/stage13-official-unchanged.txt`）；`git diff 5b1fdda..HEAD -- src public package.json next.config.mjs` 為空。
- 開工前四項硬閘門 PASS（`evidence/stage13-preflight.txt`）；`full_factory_gate.py` PASS（`evidence/stage13-full-gate.txt`）；入口總閘門 11/11 PASS（`evidence/stage13-run-all-gates.txt`）；手機通知已實送（`evidence/stage13-notify.txt`）；免費先用完再付費 PASS（`evidence/stage13-free-before-paid.txt`）；完成旗標 `evidence/stage13-ui-preview.flag`。

## 6. 預設值清單
- 使用 `100dvh` 動態視窗高度＋`env(safe-area-inset-bottom)` 處理 Edge/Chrome 行動工具列與瀏海安全區；不支援 dvh 時回退 `100vh`。
- 台詞全文依使用者第十三階段訊息為唯一正本（與舊版 SDD-STAGE4 不同）；intro 首次顯示、等待使用者按鈕；重看短劇重用同浮層。
- 音樂以 Web Audio 合成（正弦波／三角波柔和和弦＋低音，master gain 0.22×音量），無外部音檔；聲音按鈕第一次點即播放（修正舊版第一下變靜音）。
- 320×568 聊天回覆區使用 `clamp(90px, calc(100dvh - 560px), 190px)` 保證可讀且不遮擋；卡片/頁籤/對話框加上 safe-area 位移保持間距。
- 稽核環境 Chrome headless 加 `--autoplay-policy=no-user-gesture-required` 客觀量測 AudioContext/Analyser；實機 Edge/Chrome 皆 Chromium 引擎但未實機聽感（列風險限制）。

## 7. 各階段用量（花費逐項，USD）
| 項目 | 模型／角色 | 會話 ID | 花費（USD） | 證據 |
|---|---|---|---|---|
| 工廠監督者 smoke | `openrouter/deepseek/deepseek-v4.1-flash`（付費監督者） | `ses_d37f34819ffeSpNyMKtjdUjDPE` | 0.0014780298 | `evidence/stage13-factory-smoke.json` |
| 規格閘門第 1 次 | 同上 | `ses_d37f23d8cffe7fGiAOVaMbFIQ7` | 0.0136264128 | `evidence/stage13-spec-score-deepseek.json` |
| 規格閘門第 2 次（95 PASS） | 同上 | `ses_d37f0da25ffe0eRfVDPu14Q8vk` | 0.01602853554 | `evidence/stage13-spec-score-deepseek-v2.json` |
| 驗收評分（92 PASS） | 同上 | `ses_d37e80bbbffelU7SW7fQplecW7` | 0.033344841 | `evidence/stage13-acceptance-score-deepseek.json` |
| 交付評分（95 PASS） | 同上 | `ses_d37e44be3ffef2FG29379ovBAa` | 0.0090102744 | `evidence/stage13-delivery-score-deepseek.json` |
| 工人 smoke iceman-free | `opencode/iceman-free`（免費） | `ses_d37f33c3bffecW1Yd9WhAMwbYg` | 0 | `evidence/stage13-smoke-opencode_iceman-free.json` |
| 工人 smoke hy4-flash-free | `opencode/hy4-flash-free`（免費） | `ses_d37f32b2effezVPBo5XbfKHih0` | 0 | `evidence/stage13-smoke-opencode_hy4-flash-free.json` |
| 工人 smoke glm-5.3:free | `openrouter/z-ai/glm-5.3:free`（免費） | `ses_d37f31435ffeoByCmeg0inwhQX` | 0 | `evidence/stage13-smoke-openrouter_z-ai_glm-5.3_free.json` |
| 工人 UI 實作 | `opencode/iceman-free`（免費） | `ses_d37efe185ffehHH1bzpyobzIJG` | 0 | `evidence/stage13-worker-ui.json` |
| 專案監督者本階段段 | `openrouter/deepseek/deepseek-v4.1-flash-1214`（付費監督者） | `ses_d38a8c18dffe8jQZ60DXPbZ8xR` | 見 `evidence/stage13-cost-query.txt`（查詢時間點，持續累加） | 唯讀 SQLite `evidence/stage13-cost-query.txt` |

- 明細與小計見 `evidence/stage13-cost-evidence.txt`；工人全部 cost 0、無付費工人、無名單外模型；**未使用 Qwen**。

## 8. 未完成或風險限制
- 無實機 iOS／Android Safari／Edge 獨立二進位：以 Chrome headless Chromium CDP 多視窗模擬＋公開站實拍；Edge 與 Chrome 同為 Chromium 引擎，CSS `100dvh`＋`env(safe-area-inset-bottom)` 已納入，仍列實機聽感／觸控未驗之限制。
- 背景音樂為 Web Audio 合成（非真實 lo-fi 音檔），以 Analyser level 與 AudioContext running 客觀量測有波形輸出，未經人耳聽感驗收。
- 320px 寬度輸入框 placeholder 視覺上較長（輸入框完整、送出/麥克風/對話框皆完整無裁切），列為觀感微調項。
- 開場／商店／場景／聊天／設定為本地示範狀態（localStorage），無真實 API／扣款／語音；底層素材沿用既有，不自行生圖。
- 公開連結知道連結的人都能看，請勿輸入機密或個資。
