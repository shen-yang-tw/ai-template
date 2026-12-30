# 酷酷窩第十六階段｜ui-stage1 六項修正（公開獨立路徑預覽，不覆蓋正式站）

> 公開預覽：**https://shen-yang-tw.github.io/ai-template/ui-stage1/**（不同路徑，不覆蓋正式站 https://shen-yang-tw.github.io/ai-template/ ，不提供本機網址；公開連結知道連結的人都能看，請勿輸入機密或個資）

## 1. 修正內容
1. **assets 指定頭部圖**：品牌小精靈 `src=assets/elves/elf-head-brand.webp`（來源 `assets/media-generation-...c7e4d333...webp` 頭部表情表第一排左上角第一個，304×304 RGBA，sha256 dfeccbef…）；開場上方 `src=assets/elves/elf-head-intro.webp`（第二排右方最後一個，313×343 RGBA，sha256 de0c42eb…）；無圓框透明底、object-fit contain；原素材 sha256 488cee3a… 未修改。品牌尺寸桌機 52px／手機 26／≤380 30／≤340 24px；intro head 120×132／92×100／78×86／64×70px，頭＋卡片垂直居中 ≤12px、文字齊左、台詞全文逐字、無「正在重看短劇」、等 3.5 秒。
2. **刪除／購買先確認**：購買與刪除資料先開 `confirm-dialog`（標題/訊息/取消/確定）；取消不改餘額 1,280 與聊天/任務；確認才扣款 1,280→1,100、顯示已購買 disabled、刪除清空聊天與任務並回饋已清除；確認框卡片與 chat-bar 零重疊、皆完整在視窗。
3. **語言真的切換**：繁體中文↔English 立即套用全 UI（按鈕 Shop/Engineer/Settings、Today's Tasks、Settings 面板、placeholder 英文等）、`<html lang=en>`、localStorage `kw_stage1_lang_v1` 重整保留、再點回繁體中文。
4. **聊天產生任務**：送出聊天建立任務（badge 0→1→2、任務卡顯示 N 個任務等待處理、任務面板列表標題＋待處理、localStorage `kw_stage1_tasks_v1` 重整保留；刪除確認後清空回 badge 0）。
5. **背景音樂改免費療癒曲庫（不合成）**：使用 CC0 曲目 Relaxing／Calm Loop（作者 wipics，來源 https://opengameart.org/content/calm-loop ，307KB MP3，sha256 1d7e386c…，`evidence/stage16-music-license.txt`）；`bgm.ts` 不再有 AudioContext/Oscillator/setInterval 合成，改 HTMLAudioElement 播放；預設開啟聲音，首次 pointer 手勢播放（實測 paused=false、currentTime 0.45→0.89 遞增、duration 19.31、readyState 4、volume 0.7；sound 關/開、音量 40/70/80、重整後點聊天框自動播放、手機皆通過）。
6. **回歸**：品牌/膠囊/提示條/卡片不被切/工程師終端機 icon/面板+對話框同時完整顯示/底部安全間距等全部通過。

## 2. 公開預覽與截圖
- 公開預覽伺服器已開啟（GitHub Pages run `52848055063` success，commit `d4b1022`，HTTP 200）。
- 截圖（公開站 `screenshots/stage16-deploy-*.png`，本機 `screenshots/stage16-*.png`）：`brand-head-{desktop,mobile}`、`intro-{desktop,mobile}`、`replay-{desktop,mobile}`、`confirm-buy-{desktop,mobile}`、`confirm-delete-desktop`、`language-en-desktop`、`task-created-{desktop,mobile}`、`compare-{desktop,mobile}`、`mobile-{390x844,360x640,320x568}`。

## 3. 角色與模型（不用 Qwen）
- 工廠監督者：`openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，strong，付費；smoke `evidence/stage16-factory-smoke.json` 會話 `ses_d3719d9a3ffeDqyNLU0GSlZUWq`，cost US$0.0010432464）。
- 專案監督者：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）。
- 工人（三指定免費模型）：主工人 `opencode/iceman-free` 會話 `ses_d37184deeffedVJAJGnvv29a7q` cost 0（完成 page.tsx/bgm.ts 大部分，540s 逾時）；備援工人 `opencode/hy4-flash-free` 會話 `ses_d370fa3f5ffeJElofy6MLuD7Li` cost 0（完成 bgm.ts 型別修正與 globals.css 確認框/任務樣式/頭部圖樣式，tsc/build exit0）；smoke 三模型全 PASS cost0（iceman `ses_d3719ce38ffeKvIenkvULKCS1i`、hy4 `ses_d3719b945ffeEX4eML7elFdiz3`、glm-5.3:free `ses_d3719a6b5ffe0SQSNFVt66UMgg`）；無付費工人、無名單外模型。素材由監督者提供（頭部裁切自使用者 assets、CC0 音樂下載）。

## 4. 評分與退回紀錄

所有評分皆為工廠監督者 DeepSeek V4.1 獨立評分（非執行工人）。
| 階段 | 評分者 | 分數 | 說明 | 證據 |
|---|---|---|---|---|
| 規格閘門 | 工廠監督者 DeepSeek V4.1 `ses_d3718dc1bffeyEYaPkdEI7Jf2B` | **97 PASS**（目標39/40 品質19/20 驗證19/20 合規20/20） | 可派工 | `evidence/stage16-spec-score-deepseek.json` |
| 驗收閘門 | 工廠監督者 DeepSeek V4.1 `ses_d370677bfffecYV2y5fVcMjlaG` | **96 PASS**（目標39/40 品質19/20 驗證19/20 合規19/20） | 獨立驗收通過 | `evidence/stage16-acceptance-score-deepseek.json` |
| 交付閘門 | 工廠監督者 DeepSeek V4.1 `ses_d37052694ffe6bpTyUmZTFpuEO` | **95 PASS**（目標39/40 品質19/20 驗證18/20 合規19/20） | 獨立交付評分通過 | `evidence/stage16-delivery-score-deepseek.json` |
- 退回紀錄：工人 iceman 逾時（540s）→ 依白名單切換備援工人 hy4-flash-free 完成 CSS/型別；無介面退回重做；未使用 Qwen。

## 5. 程式檢查與測試結果
- `scripts/stage16-ui-audit.mjs` 本機 **70/70 PASS**（`evidence/stage16-ui-audit.json`）、公開站 **70/70 PASS**（`evidence/stage16-deploy-audit.json`）；涵蓋頭部圖 sha256/無圓框/高度、intro 垂直居中/齊左/等 3.5 秒/無重看文字、確認框取消/確認/餘額/聊天任務、語言真切換/重整保留、聊天任務 badge/面板/持久化/刪除清空、CC0 音樂載入/duration/readyState/paused=false/currentTime 遞增/聲音開關/重整後手勢播放、多視窗回歸；console/HTTP/外部請求 0。
- `evidence/stage16-bgm-runtime.txt`：公開站 paused=false、currentTime 0.44→0.89 遞增、duration 19.31、readyState 4、volume 0.7。
- `npx tsc --noEmit`（root、ui-stage1）exit0（`evidence/stage16-typecheck.txt`）；build exit0（`evidence/stage16-build-local.txt`）。
- 部署：GitHub Pages run `52848055063` success（`evidence/stage16-deploy-check.txt`）；正式站未覆蓋（`evidence/stage16-official-unchanged.txt`，root bytes 25745 前後相同、不含 ui-stage1）。
- 閘門：preflight 四項 PASS（`evidence/stage16-preflight.txt`）、`full_factory_gate.py` PASS（`evidence/stage16-full-gate.txt`）、入口總閘門 11/11 PASS（`evidence/stage16-run-all-gates.txt`）、手機通知已送（`evidence/stage16-notify.txt`，id=oPgjjBuud1Sh）、免費先用完再付費 PASS（`evidence/stage16-free-before-paid.txt`）、完成旗標 `evidence/stage16-ui-preview.flag`。

## 6. 預設值與限制
- 頭部圖自使用者 assets 頭部表情表以 PIL 裁切並白底去背（非 AI 生成）；品牌 row1col1、intro row2col4。
- 語言切換為繁中↔English 兩語言全 UI（主要文案字典）；intro 台詞保持使用者指定原文不翻譯。
- 音樂採 CC0 免費曲庫 Relaxing/Calm Loop（wipics, OpenGameArt，已附證據），不再 Web Audio 合成。
- 無實機手機／人耳聽感／Edge 獨立二進位：以 Chrome headless CDP 真實 pointer 事件＋audio.currentTime/paused/volume 客觀驗證；商店/場景/聊天/設定為 localStorage 本地示範，無真實 API；公開連結勿放機密個資。

## 7. 花費逐項（USD）
| 項目 | 會話 ID | 花費 | 證據 |
|---|---|---|---|
| 工廠 smoke | ses_d3719d9a3ffeDqyNLU0GSlZUWq | 0.0010432464 | stage16-factory-smoke.json |
| 規格閘門 | ses_d3718dc1bffeyEYaPkdEI7Jf2B | 0.001193652 | stage16-spec-score-deepseek.json |
| 驗收／交付評分 | 見對應 JSON | 見 stage16-cost-evidence.txt | stage16-acceptance/delivery-score-deepseek*.json |
| 工人 iceman（逾時）/ hy4（備援）/ 三模型 smoke | 見 stage16-worker-model.txt | 0 | stage16-worker-ui.json、stage16-worker-css.json、stage16-smoke-*.json |
| 專案監督者第十六階段段 | ses_d38a8c18dffe8jQZ60DXPbZ8xR | 見 evidence/stage16-cost-query.txt | SQLite 唯讀查詢 |

- 明細見 `evidence/stage16-cost-evidence.txt`；工人全部 cost 0；無付費工人、無名單外模型；未使用 Qwen。
