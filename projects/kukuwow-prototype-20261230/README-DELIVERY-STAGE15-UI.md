# 酷酷窩第十五階段｜ui-stage1 四項體驗修正（公開獨立路徑預覽，不覆蓋正式站）

> 使用者指令：①左上角網站名稱的小精靈**不要圓框、只能有頭部、放到最大**；②開場台詞卡片**文字齊左**、**刪除「正在重看短劇…」**、**上方要有小精靈頭不要身體**、**頭與卡片整體垂直居中**；③**舒壓療癒背景音樂取代原音效並預設開啟聲音**。工人沿用三指定免費模型；監督者工廠 DeepSeek V4.1、專案 deepseek-v4.1-flash-1214；公開預覽不同路徑不覆蓋正式站、不給本機網址。

## 1. 公開預覽與截圖
- **公開預覽（不同路徑，不覆蓋正式站）**：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**
- 公開預覽伺服器已開啟（GitHub Pages，Actions run `52833837779` success）；本交付**不提供任何本機／區網網址**。
- 正式站（未更動、未覆蓋）：https://shen-yang-tw.github.io/ai-template/
- ⚠️ 公開連結**知道連結的人都能看**，請勿輸入機密或個資。
- **截圖**（公開部署站實拍）：
  - 品牌小精靈頭部：`screenshots/stage15-deploy-brand-head-desktop.png`、`stage15-deploy-brand-head-mobile.png`
  - 開場頭像＋齊左卡片＋垂直居中：`stage15-deploy-intro-desktop.png`、`stage15-deploy-intro-mobile.png`、`stage15-deploy-intro-360x640.png`
  - 重看（無「正在重看短劇…」）：`stage15-deploy-replay-desktop.png`、`stage15-deploy-replay-mobile.png`
  - 面板＋對話框同時顯示：`stage15-deploy-panel-{help,shop,engineer,settings}-{desktop,mobile}.png`
  - 手機多尺寸：`stage15-deploy-mobile-390x844.png`、`stage15-deploy-mobile-360x640.png`、`stage15-deploy-mobile-320x568.png`
  - 版型比較：`stage15-deploy-compare-desktop.png`、`stage15-deploy-compare-mobile.png`

## 2. 四項修正與實測
1. **左上角小精靈無圓框、只顯示頭部、最大化**：
   - `.brand-avatar` 改 `border:none; background:transparent; border-radius:0; overflow:hidden;`；以 CSS 210.53%／left -52.63%／top -13.16% 裁切 `sprite.webp` 頭部區域（帽子＋臉，無身體／腰帶）；沿用既有素材 sha256 `48fc5610…bc1759` 不變。
   - 尺寸最大化：桌機 52px、390px 26px、360px 30px、320px 24px；各視窗品牌章右緣與第一顆按鈕距離 ≥4px（320px 已調 brand-pill left 2px/padding 2px）、Logo 與小精靈/氣泡/按鈕零交集。
2. **開場卡片齊左、刪除重看文字、上方小精靈頭、整體垂直居中**：
   - `.intro-stack` 包住上方 `.intro-head`（頭部裁切、無圓框、桌機 104px／手機 84px／360px 72px／320px 60px）與下方 `.intro-card`；整體在 overlay 可用區（扣除底部 104px 對話框安全區）垂直中心誤差 ≤12px。
   - 台詞全文逐字沿用第十三階段唯一正本；`.intro-card` 與 `.intro-elf-line` `text-align:left`（標題居中、按鈕居中）。
   - **page.tsx 已完全移除「正在重看短劇」字串**；重看短劇按鈕只開啟同一浮層（相同指定台詞全文、按鈕「看完了」），等 1.2 秒不自動關、不清聊天歷史；body 內無「正在重看短劇」。
3. **舒壓療癒背景音樂＋預設開啟聲音**：
   - `bgm.ts` 改為 C 大調五聲音階慢板（旋律 261.63/329.63/392/440Hz 柔和長音 attack 0.28s、每 1.8 秒樂句、每 4 拍溫暖 pad 130.81/196/261.63、lowpass 1600Hz Q0.7、master gain 音量×0.35）；取代第十四階段舊 1.4 秒和弦音效。
   - **預設開啟聲音**：初始按鈕文字「關閉聲音」、`aria-pressed=true`、`data-music="on"`、狀態「背景音樂已開啟（等待首次互動）」；首次任何 pointer 手勢（含按「看完了，開始吧」或點聊天框）即自動播放；聲音按鈕可關／開，關閉後其他手勢不會自動重開。
   - 實測（`evidence/stage15-bgm-runtime.txt`，本機＋公開站）：首次手勢 30ms 內 `ctxState="running"`；500ms 後 `masterGain=0.245`、`level≈0.097`；`OfflineAudioContext` 同參數 `offlineRms=0.0539`（>0.01）；音量 40% gain≈0.14、70% 0.245、80% 0.28；手機首次點擊 `level≈0.047`；重整後點聊天框自動播放 `level≈0.051`。
4. **保留回歸**：第十四階段六按鈕卡片＋對話框同時顯示（z-index 70、零重疊 gap≥8）、開場等 3.5 秒、底部對話框四種手機視窗安全間距、Logo 八視窗、提示條不遮擋、卡片不被切、工程師終端機 icon、商店/場景/聊天/設定/四面板；全部通過。

## 3. 角色與模型（不用 Qwen）
- **工廠監督者**：`openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，strong）— smoke `SMOKE_OK 6*7=42`（`evidence/stage15-factory-smoke.json`，會話 `ses_d37660b59ffe2VA6Er093pKCdb`，cost US$0.001028272）。
- **專案監督者**：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）。
- **工人**：UI 修正由 **`opencode/iceman-free`** 執行（會話 `ses_d37645d9bffePg1fqxE5OoMKZw`，cost **0**；`evidence/stage15-worker-ui.json`、`stage15-worker-model.txt`）；三模型 smoke 全 PASS cost0（iceman `ses_d376600d4ffeiLIwrfQVp1H7kv`、hy4 `ses_d3765f06effesabf62xASo86iM`、glm-5.3:free `ses_d3765cd37ffeJze3ONhu567L7e`）；專案監督者整合微調 320px 品牌間距（不改模型、不生圖）；無付費工人。

## 4. 評分與退回紀錄（完整）
| 階段 | 評分者／會話 | 分數 | 結果與說明 | 證據 |
|---|---|---|---|---|
| 規格閘門 | 工廠監督者 DeepSeek V4.1 `ses_d37654a89ffe3ps5hMk7jw9PdN` | **96 PASS**（目標39/40 品質19/20 驗證18/20 合規20/20） | 通過，可派工 | `evidence/stage15-spec-score-deepseek.json` |
| 驗收閘門第 1 次 | 工廠監督者 DeepSeek V4.1 `ses_d3758deb8ffetqF5SZP3Wi71gR` | 87 FAIL | 四項功能到位，但缺交付文件／證據（official-unchanged、worker-model、cost、notify、full/run gates、README/HANDOVER/TDD）→ 全部補齊後重評 | `evidence/stage15-acceptance-score-deepseek.json` |
| 驗收閘門第 2 次 | 工廠監督者 DeepSeek V4.1 `ses_d37552615ffelvHIfy1LDtsbOf` | **90 PASS**（目標39/40 品質18/20 驗證17/20 合規16/20） | 補齊文件／證據後獨立重評，四項全達標 | `evidence/stage15-acceptance-score-deepseek-v2.json` |
| 交付閘門（獨立） | 工廠監督者 DeepSeek V4.1 `ses_d375419e9ffeZnNC71UUYDsalS` | **94 PASS**（目標39/40 品質18/20 驗證18/20 合規19/20） | 四項全達標、公開站 271/271、bgm 預設開啟與雙佐證波形；是否可交付＝是 | `evidence/stage15-delivery-score-deepseek.json` |

- 退回紀錄：驗收第 1 次 87 FAIL 因交付證據尚未產生（功能項皆通過）→ 補齊全部文件／證據後重評；未使用 Qwen。

## 5. 程式檢查與測試結果
- `scripts/stage15-ui-audit.mjs`：本機 **271/271 PASS**（`evidence/stage15-ui-audit.json`）；公開站 **271/271 PASS**（`evidence/stage15-deploy-audit.json`）；涵蓋品牌頭部無圓框裁切與最大化、intro 頭部＋卡片齊左＋垂直居中＋無重看文字＋等 3.5 秒、bgm 預設開啟（soundOn=true/running=false 初始→首次手勢自動播放 30ms running、gain/level、OfflineAudioContext、音量 40/70/80、重整後聊天框手勢、手機）、第十四階段全部回歸。
- `evidence/stage15-bgm-runtime.txt`：公開站首次 intro-done 自動播放 level 0.0966、offlineRms 0.0539、masterGain 0.245、ctxState running。
- `npx tsc --noEmit`（root、ui-stage1）exit 0（`evidence/stage15-typecheck.txt`）；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0（`evidence/stage15-build-local.txt`）。
- 部署：GitHub Actions run `52833837779` success（commit `f3539f5`）；公開預覽 HTTP 200（`evidence/stage15-deploy-check.txt`）。
- 正式站未覆蓋：root HTTP bytes 25745 前後相同、特徵一致、差分僅 build id/chunk、不含 ui-stage1（`evidence/stage15-official-unchanged.txt`）。
- 開工前四項硬閘門 PASS（`evidence/stage15-preflight.txt`）；`full_factory_gate.py` PASS（`evidence/stage15-full-gate.txt`）；入口總閘門 11/11 PASS（`evidence/stage15-run-all-gates.txt`）；手機通知已實送（`evidence/stage15-notify.txt`）；免費先用完再付費 PASS（`evidence/stage15-free-before-paid.txt`）；完成旗標 `evidence/stage15-ui-preview.flag`。

## 6. 預設值清單
- 頭部裁切採固定 CSS 比例（原 sprite.webp 400×400 之 x=100..290、y=25..215）；brand 與 intro head 共用同一裁切比例；不新增素材。
- 品牌頭像尺寸依斷點最大化：桌機 52、手機 26、≤380 30、≤340 24px；intro head：桌機 104、手機 84、≤380 72、≤340 60px。
- 音樂改五聲音階療癒慢板＋lowpass 1600Hz，預設聲音開啟（soundOn=true）；首次手勢即播；音量 70% 時 master gain 0.245。
- 320×568 與小螢幕沿用 safe-area／100dvh／面板＋對話框 z-index 流程；本機稽核伺服器 nohup 僅內部截圖（PID `/tmp/opencode/stage15-local.pid`、日誌 `/tmp/opencode/stage15-local.log`）。

## 7. 花費逐項（USD）
| 項目 | 模型／角色 | 會話 ID | 花費（USD） | 證據 |
|---|---|---|---|---|
| 工廠監督者 smoke | `openrouter/deepseek/deepseek-v4.1-flash`（付費監督者） | `ses_d37660b59ffe2VA6Er093pKCdb` | 0.001028272 | `evidence/stage15-factory-smoke.json` |
| 規格閘門（96 PASS） | 同上 | `ses_d37654a89ffe3ps5hMk7jw9PdN` | 0.0064982952 | `evidence/stage15-spec-score-deepseek.json` |
| 驗收第 1 次（87 FAIL） | 同上 | `ses_d3758deb8ffetqF5SZP3Wi71gR` | 0.042147594 | `evidence/stage15-acceptance-score-deepseek.json` |
| 驗收第 2 次（90 PASS） | 同上 | `ses_d37552615ffelvHIfy1LDtsbOf` | 0.026124972 | `evidence/stage15-acceptance-score-deepseek-v2.json` |
| 交付評分（94 PASS） | 同上 | `ses_d375419e9ffeZnNC71UUYDsalS` | 0.0085863328 | `evidence/stage15-delivery-score-deepseek.json` |
| 工人 smoke iceman-free | `opencode/iceman-free`（免費） | `ses_d376600d4ffeiLIwrfQVp1H7kv` | 0 | `evidence/stage15-smoke-opencode_iceman-free.json` |
| 工人 smoke hy4-flash-free | `opencode/hy4-flash-free`（免費） | `ses_d3765f06effesabf62xASo86iM` | 0 | `evidence/stage15-smoke-opencode_hy4-flash-free.json` |
| 工人 smoke glm-5.3:free | `openrouter/z-ai/glm-5.3:free`（免費） | `ses_d3765cd37ffeJze3ONhu567L7e` | 0 | `evidence/stage15-smoke-openrouter_z-ai_glm-5.3_free.json` |
| 工人 UI 實作 | `opencode/iceman-free`（免費） | `ses_d37645d9bffePg1fqxE5OoMKZw` | 0 | `evidence/stage15-worker-ui.json` |
| 專案監督者本階段段 | `openrouter/deepseek/deepseek-v4.1-flash-1214`（付費監督者） | `ses_d38a8c18dffe8jQZ60DXPbZ8xR` | 見 `evidence/stage15-cost-query.txt`（查詢時間點，持續累加） | 唯讀 SQLite `evidence/stage15-cost-query.txt` |

- 明細與小計見 `evidence/stage15-cost-evidence.txt`；工人全部 cost 0、無付費工人、無名單外模型、未使用 Qwen。

## 8. 未完成或風險限制
- 無實機手機／Edge 獨立二進位／人耳聽感：以 Chrome headless Chromium CDP＋Analyser RMS＋OfflineAudioContext 客觀驗證；頭部裁切以 CSS 比例與截圖目視確認非像素級辨識。
- 頭部裁切 CSS 在品牌與 intro 與多斷點重複硬寫；療癒音樂由參數與波形能量驗證，未做頻譜/聽感評分。
- 開場／商店／場景／聊天／設定為本地示範狀態（localStorage），無真實 API／扣款／語音；素材沿用既有，不自行生圖。
- 公開連結知道連結的人都能看，請勿輸入機密或個資。
