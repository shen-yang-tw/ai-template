# 酷酷窩第十四階段｜ui-stage1 三項關鍵修正（公開獨立路徑預覽，不覆蓋正式站）

> 使用者指令：①左上角網站名稱改成「小精靈頭像＋酷酷窩」；②右上角 6 個按鈕點擊後的卡片與下方膠囊對話框**同時完整顯示，不能顧此失彼**；③背景音樂一直沒有聲音一定要有改。工人只能用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`，不准用付費工人，付費只給兩位監督者，花費逐項附證據；監督者工廠 DeepSeek V4.1、專案 deepseek-v4.1-flash-1214（不用 Qwen）；公開預覽不同路徑、不覆蓋正式站、不給本機網址。

## 1. 公開預覽與截圖
- **公開預覽（不同路徑，不覆蓋正式站）**：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**
- 公開預覽伺服器已開啟（GitHub Pages，Actions run `52827054747` success）；本階段交付**不提供任何本機／區網網址**。
- 正式站（未更動、未覆蓋）：https://shen-yang-tw.github.io/ai-template/
- ⚠️ 公開連結**知道連結的人都能看**，請勿輸入機密或個資。
- **截圖**（公開部署站實拍）：
  - 品牌頭像＋酷酷窩：`screenshots/stage14-deploy-brand-avatar-desktop.png`、`stage14-deploy-brand-avatar-mobile.png`
  - 六按鈕卡片＋底部對話框同時顯示：`stage14-deploy-panel-{help,shop,engineer,settings}-{desktop,mobile}.png`、`stage14-deploy-replay-{desktop,mobile}.png`
  - 手機多尺寸：`stage14-deploy-mobile-390x844.png`、`stage14-deploy-mobile-360x640.png`、`stage14-deploy-mobile-320x568.png`
  - 開場全文：`stage14-deploy-intro-{desktop,mobile}.png`、`stage14-deploy-intro-360x640.png`
  - 版型圖並排比較：`stage14-deploy-compare-desktop.png`、`stage14-deploy-compare-mobile.png`
  - 預設：`stage14-deploy-desktop.png`、`stage14-deploy-mobile.png`

## 2. 本階段三項修正（實測證明）
1. **左上角網站名稱＝小精靈頭像＋酷酷窩**：
   - `brand-pill` 移除可見橘色星形「✦」，改為圓形小精靈頭像（沿用既有 `assets/sprite.webp`，檔案 sha256 `48fc5610…bc1759` 未變、參考圖 01 的藍色圓形 Q 精靈、非人形）＋「酷酷窩」；原「動畫小樣原型」以 sr-only 保留 DOM。
   - 桌機／手機頭像皆載入（naturalWidth>0）、可見、圓形邊框，與小精靈、氣泡、右上按鈕零交集。
2. **右上 6 按鈕卡片＋下方膠囊對話框同時完整顯示**：
   - `.chat-bar` z-index 70 高於 `panel-overlay`(40) 與 `intro-overlay`(60)；面板與開場卡片預留底部空間（`panel-overlay` 桌機 padding-bottom 112px、手機 100px；`panel-sheet` max-height `calc(100dvh - 130px/116px - safe-area)`；`intro-overlay` padding-bottom 104px、`intro-card` max-height `calc(100dvh - 132px - safe-area)`）。
   - **桌機 1440×900 與手機 390×844 逐一測試六按鈕**：sound（提示條回饋＋對話框完整）、replay（intro 卡片＋對話框零重疊、gap≥8、對話框在 overlay 上）、help／shop／engineer／settings（面板＋對話框皆完整在視窗、零重疊、gap≥8、`elementFromPoint` 命中 chat-bar、關閉鈕與麥克風/輸入框/送出鈕全在內、面板可捲動）。
   - 320×568 與 360×640 再驗 settings／shop 面板與 replay 卡片，同樣零重疊完整顯示；開著 help 面板時 chat 輸入送出成功且面板不被迫關閉。
3. **背景音樂一直沒有聲音一定要有改（首次互動即出聲）**：
   - 修正根本原因：不用先找聲音按鈕——**首次任何 pointer 手勢**（例如按「看完了，開始吧」、點聊天框）就在 `onPointerDownCapture` 同步建立/恢復 AudioContext 並立即播放和弦；使用者若曾按聲音鈕靜音，之後不會自動重開，按聲音鈕可恢復。
   - `bgm.ts` master gain = 音量×0.35（70% → 0.245，比前版大聲）；4 和弦音 130.81/164.81/196/261.63Hz＋低音 65.4Hz（sine/triangle，peak 0.6–0.9）每 1.4 秒循環；`AnalyserNode` 量測 RMS；`stop()` 改為 gain 歸零避免「關→開」async suspend/resume 競態（修正後開回 30ms 內 ctxState=running）。
   - **實測（本機與公開站，`evidence/stage14-bgm-runtime.txt`）**：
     - 首次真實 pointer 點「看完了，開始吧」後 30ms 內 `ctxState="running"`；500ms 後自動開啟（按鈕變「關閉聲音」、`data-music=on`、狀態「背景音樂播放中」）、`masterGain=0.245`、`level≈0.118`（>0.002 數十倍）。
     - 第二次獨立佐證：`OfflineAudioContext` 以同參數渲染 1 秒，`offlineRms=0.0915`（>0.01）。
     - 聲音按鈕關閉/再開啟、音量 80%（gain 0.28）／40%（gain 0.14±0.01）／70%（gain 0.245±0.015）、重新整理後點聊天框（不打開 intro 也能）30ms 內 running 且 500ms 後 `level≈0.034`；手機首次互動同樣自動播放 `level≈0.052`。

## 3. 角色與模型（依使用者指定，不用 Qwen）
- **工廠監督者（付費）**：`openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，strong）— smoke `SMOKE_OK 6*7=42`（`evidence/stage14-factory-smoke.json`，會話 `ses_d378b8f61ffegyP6dMb5Ye2hA0`，cost US$0.00222546）。
- **專案監督者（付費）**：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）。
- **工人（僅指定三個免費模型之一）**：UI 修正由 **`opencode/iceman-free`** 執行，會話 `ses_d37891df1ffevuPjPTPHXgUHZK`，cost **0**；修改 `page.tsx`、`globals.css`、`bgm.ts`，tsc exit 0、build exit 0（`evidence/stage14-worker-ui.json`、`stage14-worker-model.txt`）。專案監督者整合修正 `bgm.ts` stop/start 競態（不改模型、不生圖）。
- 工人 smoke 三模型全通過：`opencode/iceman-free` PASS cost0（`ses_d378871cffeS441AzJM4S52pA`）、`opencode/hy4-flash-free` PASS cost0（`ses_d378b7209ffexcXAa5IzogjgC4`）、`openrouter/z-ai/glm-5.3:free` PASS cost0（`ses_d378b5badffeD063w6IzXYqwDg`）。無付費工人、無名單外模型。

## 4. 評分與退回紀錄（完整）
| 階段 | 評分者／會話 | 分數 | 結果與說明 | 證據 |
|---|---|---|---|---|
| 規格閘門第 1 次 | 工廠監督者 DeepSeek V4.1 `ses_d378abfa3ffeTV1Qlx4MUn3kCM` | 92 FAIL | 扣分：版型退件門檻、頭像語意、基準 commit、BGM 門檻等 → 補進 SDD | `evidence/stage14-spec-score-deepseek.json` |
| 規格閘門第 2 次 | 工廠監督者 DeepSeek V4.1 `ses_d3789e10ffferjLleB5cTFW0sW` | 90 FAIL | §3.3 BGM 門檻殘留舊寬鬆值、缺 offlineRms、缺 sprite sha256 值 → 統一門檻並補值 | `evidence/stage14-spec-score-deepseek-v2.json` |
| 規格閘門第 3 次 | 工廠監督者 DeepSeek V4.1 `ses_d378983b1ffeelE7EZHcu66Te2` | **96 PASS**（目標39/40 品質19/20 驗證19/20 合規19/20） | 通過，可派工 | `evidence/stage14-spec-score-deepseek-v3.json` |
| 驗收閘門（獨立） | 工廠監督者 DeepSeek V4.1 `ses_d377de239ffeeIXL9ijpdc5FmS` | **92 PASS**（目標39/40 品質19/20 驗證19/20 合規15/20） | 三項全達標、本機＋公開站 261/261；扣除文件與交付證據待補已於交付前補齊（worker model、文件、成本、通知、閘門） | `evidence/stage14-acceptance-score-deepseek.json` |
| 交付閘門（獨立） | 工廠監督者 DeepSeek V4.1 `ses_d377a4756ffejIU1fwQvCTeyIK` | **95 PASS**（目標39/40 品質18/20 驗證19/20 合規19/20） | 三項全達標、本機＋公開站 261/261、bgm 雙佐證有波形、交付證據齊備；是否可交付＝是 | `evidence/stage14-delivery-score-deepseek.json` |

- 退回紀錄：規格第 1 次 92 FAIL、第 2 次 90 FAIL → 逐項補齊後第 3 次 96 PASS；無介面退回重做；未使用 Qwen。

## 5. 程式檢查與測試結果
- `scripts/stage14-ui-audit.mjs`：本機 **261/261 PASS**（`evidence/stage14-ui-audit.json`）；公開部署站 **261/261 PASS**（`evidence/stage14-deploy-audit.json`）；包含品牌頭像＋sha256、六按鈕卡片＋對話框同時完整顯示（桌機/手機/320×568/360×640）、bgm 首次手勢自動播放（30ms running、500ms gain/level、OfflineAudioContext 第二佐證、音量 40/70/80、重整後點聊天框）、以及第十三階段全部回歸。
- `evidence/stage14-bgm-runtime.txt`：intro-done 首次互動 level 0.118、offlineRms 0.0915、手機 level 0.052、重整後點聊天框 level 0.034；全部 `ctxState=running`、`masterGain=0.245`。
- `npx tsc --noEmit`（root、ui-stage1）exit 0（`evidence/stage14-typecheck.txt`）；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0（`evidence/stage14-build-local.txt`）。
- 部署：GitHub Actions run `52827054747` success（commit `fe8c7a6`）；公開預覽 HTTP 200、資源 200（`evidence/stage14-deploy-check.txt`）。
- 正式站未覆蓋：root HTTP bytes 25745 前後相同、特徵 shop-btn=1/panorama=7/top-btn=11/酷酷窩=7 一致、差分僅 build id/chunk 識別字串、不含 ui-stage1（`evidence/stage14-official-unchanged.txt`）；`git diff 5b1fdda..HEAD -- src public package.json next.config.mjs` 為空。
- 開工前四項硬閘門 PASS（`evidence/stage14-preflight.txt`）；`full_factory_gate.py` PASS（`evidence/stage14-full-gate.txt`）；入口總閘門 11/11 PASS（`evidence/stage14-run-all-gates.txt`）；手機通知已實送（`evidence/stage14-notify.txt`）；免費先用完再付費 PASS（`evidence/stage14-free-before-paid.txt`，paid in chain=[]）；完成旗標 `evidence/stage14-ui-preview.flag`。

## 6. 預設值清單
- 頭像沿用既有 `sprite.webp`（參考圖 01 的藍色圓形 Q 精靈），不新增或替換素材。
- 面板／開場卡片底部預留 100–112px 空間＋chat-bar z-index 70，讓對話框在所有卡片開啟時都完整可見可操作。
- 背景音樂改為首次任意 pointer 手勢自動播放（不用先找聲音按鈕）；使用者按聲音鈕靜音後尊重靜音，再按可恢復；gain = 音量×0.35；stop 以 gain 歸零取代 suspend 避免競態。
- 稽核啟動參數加入 `--autoplay-policy=no-user-gesture-required` 並用 CDP 真實 mouse/pointer 事件；另以 OfflineAudioContext 做第二獨立波形能量驗證。
- 本機稽核伺服器 nohup 常駐僅內部稽核截圖（PID `/tmp/opencode/stage14-local.pid`、日誌 `/tmp/opencode/stage14-local.log`），交付只列公開連結。

## 7. 各階段用量（花費逐項，USD）
| 項目 | 模型／角色 | 會話 ID | 花費（USD） | 證據 |
|---|---|---|---|---|
| 工廠監督者 smoke | `openrouter/deepseek/deepseek-v4.1-flash`（付費監督者） | `ses_d378b8f61ffegyP6dMb5Ye2hA0` | 0.00222546 | `evidence/stage14-factory-smoke.json` |
| 規格閘門第 1 次 | 同上 | `ses_d378abfa3ffeTV1Qlx4MUn3kCM` | 0.016577196 | `evidence/stage14-spec-score-deepseek.json` |
| 規格閘門第 2 次 | 同上 | `ses_d3789e10ffferjLleB5cTFW0sW` | 0.003146605 | `evidence/stage14-spec-score-deepseek-v2.json` |
| 規格閘門第 3 次（96 PASS） | 同上 | `ses_d378983b1ffeelE7EZHcu66Te2` | 0.00308391 | `evidence/stage14-spec-score-deepseek-v3.json` |
| 驗收評分（92 PASS） | 同上 | `ses_d377de239ffeeIXL9ijpdc5FmS` | 0.045076972 | `evidence/stage14-acceptance-score-deepseek.json` |
| 交付評分（95 PASS） | 同上 | `ses_d377a4756ffejIU1fwQvCTeyIK` | 0.0121353744 | `evidence/stage14-delivery-score-deepseek.json` |
| 工人 smoke iceman-free | `opencode/iceman-free`（免費） | `ses_d378871cffeS441AzJM4S52pA` | 0 | `evidence/stage14-smoke-opencode_iceman-free.json` |
| 工人 smoke hy4-flash-free | `opencode/hy4-flash-free`（免費） | `ses_d378b7209ffexcXAa5IzogjgC4` | 0 | `evidence/stage14-smoke-opencode_hy4-flash-free.json` |
| 工人 smoke glm-5.3:free | `openrouter/z-ai/glm-5.3:free`（免費） | `ses_d378b5badffeD063w6IzXYqwDg` | 0 | `evidence/stage14-smoke-openrouter_z-ai_glm-5.3_free.json` |
| 工人 UI 實作 | `opencode/iceman-free`（免費） | `ses_d37891df1ffevuPjPTPHXgUHZK` | 0 | `evidence/stage14-worker-ui.json` |
| 專案監督者本階段段 | `openrouter/deepseek/deepseek-v4.1-flash-1214`（付費監督者） | `ses_d38a8c18dffe8jQZ60DXPbZ8xR` | 見 `evidence/stage14-cost-query.txt`（查詢時間點，持續累加） | 唯讀 SQLite `evidence/stage14-cost-query.txt` |

- 明細與小計見 `evidence/stage14-cost-evidence.txt`；工人全部 cost 0、無付費工人、無名單外模型；**未使用 Qwen**。

## 8. 未完成或風險限制
- 無實機手機／Edge 獨立二進位／人耳聽感：以 Chrome headless Chromium CDP 多視窗＋CDP 真實 pointer 事件＋Analyser RMS＋OfflineAudioContext 波形能量客觀驗證；Edge 與 Chrome 同為 Chromium 引擎，仍列實機聽感未驗限制。
- 手機 390px 頭像為 20×20px（≤380px 22px、≤340px 18px），符合 ≥16px 門檻但視覺偏精簡；320×568 提示條與頭像區較擁擠（不重疊）。
- 開場／商店／場景／聊天／設定為本地示範狀態（localStorage），無真實 API／扣款／語音；底層素材沿用既有，不自行生圖。
- 公開連結知道連結的人都能看，請勿輸入機密或個資。
