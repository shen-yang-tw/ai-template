# SDD-STAGE17-UI — 酷酷窩 ui-stage1 五項修正＋背景音樂候選三首試聽暫停點（公開獨立路徑預覽）

> 專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`；工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，不用 Qwen）；工人僅 `opencode/iceman-free`、`opencode/hy4-flash-free`、`openrouter/z-ai/glm-5.3:free`，無付費工人；公開預覽不同路徑不覆蓋正式站、不給本機網址。基準 `ab28f06`。
> **使用者明確檢查點**：背景音樂候選三首挑選後**先停下等使用者試聽確認才繼續替換**；本階段不替換 App 內音樂。

## 1. 修正規格
1. **頭部圖換成 assets/01.png、02.png**：`01.png`（330×363 RGBA，sha256 `fdba97c1…`）複製為 `ui-stage1/public/assets/elves/head-01.png` 供 `brand-avatar`；`02.png`（352×385 RGBA，sha256 `a0bc44af…`）複製為 `head-02.png` 供 `intro-head-img`；原檔 sha256 不變。品牌頭像無圓框、object-fit contain、尺寸沿用（桌機 52、手機 26、≤380 30、≤340 24px）；intro head 尺寸沿用 120×132／92×100／78×86／64×70px，頭＋卡片垂直居中 ≤12px、文字齊左、等 3.5 秒、無「正在重看短劇」。
2. **購買不保存**：購買流程仍先確認框、確認後本地扣款/已購買回饋；但**不得寫入 localStorage／sessionStorage**，重新整理後餘額回 1,280、按鈕回「購買」、無已購買紀錄（`purchased` 僅元件狀態、reload 清空）；localStorage 不得新增任何購買/餘額 key。
3. **聊天不要亂生任務**：只有具行動意圖的訊息才建任務（關鍵詞：幫我/請/提醒/整理/查/找/下載/寫/傳/安排/煮/買/預約/剪/修/搬/記/任務，或英文 organize/remind/find/search/write/download/schedule/buy/book/fix）；純招呼/閒聊（你好/哈囉/嗨/陪我聊/聊天/謝謝/晚安/早安/hello/hi/chat/thanks）不建任務；相同標題不重複建任務；一般招呼仍正常回覆聊天。任務 badge/面板/持久化（`kw_stage1_tasks_v1`）與刪除清空保留。
4. **訊息不遮擋**：`.chat-reply` 桌機 `bottom:172px; max-height:min(190px,calc(100dvh - 450px)); width:min(720px,calc(100vw - 620px));`；手機 `left:104px; right:12px; width:auto; bottom:calc(162px + env(safe-area-inset-bottom,0px)); max-height:clamp(80px, calc(100dvh - 580px), 170px); overflow-y:auto; gap:6px;`（避免遮擋成品架卡/場景頁籤/對話框/任務卡）；`.hint-bar` 維持既有不遮擋；稽核在 320×568、390×844、1440×900 送 1、4、8 則訊息（含多行長文）確認 `.chat-reply` 與 task/shelf/scene/chat/brand/top-buttons/bubble 交集皆 0、在視窗內、可捲動且不超出。
5. **背景音樂候選三首＋暫停點＋預設音量 40**：
   - 已由監督者從免費曲庫（Wikimedia Commons，Kevin MacLeod，CC BY 3.0）挑選三首**慢速鋼琴、無鼓、療癒、非合成**候選：Meditation Impromptu 01／02／03（`evidence/stage17-music-candidates.txt`、`stage17-music-candidates-sha256.txt`）；試聽頁公開於 `https://shen-yang-tw.github.io/ai-template/ui-stage1/audition/`（檔存 `ui-stage1/public/audition/`，含三首 `<audio controls>`、作者/授權）；**App 內 `relaxing-calm-loop.mp3` 與 audio src 暫不替換**，待使用者回覆選擇後下一階段才替換。
   - **預設音量 40**：`volume` 初始 state 改 40（音量列顯示 40%），`audio.volume` 初始/同步為 0.4，debug `volume` 0.4；其餘音樂行為（soundOn=true 預設開啟、首次手勢播放、sound 關/開、currentTime 遞增）保留。
   - 稽核：audition 頁三首音檔 HTTP 200、`<audio controls>` 3 個、頁面含作者/CC BY 3.0；App 內音檔仍為 relaxing-calm-loop.mp3（未替換）且預設 volume=0.4（UI 顯示 40%、audio.volume≈0.40）。

## 2. 驗收與交付
- 工人只改 `ui-stage1/src/app/page.tsx`、`globals.css`（`bgm.ts` 不改）；tsc/build exit0；稽核腳本 `scripts/stage17-ui-audit.mjs` 本機與公開站 PASS（`evidence/stage17-ui-audit.json`、`stage17-deploy-audit.json`），涵蓋六項＋第十四～十六階段回歸（intro 台詞全文等 3.5 秒、面板+對話框、確認框取消/確認、語言切換、任務建立規則/持久化、音樂播放 currentTime 遞增、多視窗）。
- 截圖：`stage17-brand-head-{desktop,mobile}.png`、`stage17-intro-{desktop,mobile}.png`、`stage17-audition-{desktop,mobile}.png`、`stage17-chat-messages-{320x568,390x844,desktop}.png`、`stage17-confirm-buy-desktop.png`、`stage17-settings-volume40-desktop.png`、`stage17-compare-{desktop,mobile}.png`；公開站重拍 `stage17-deploy-*.png`。
- 正式站未覆蓋（bytes 長度前後相等、特徵一致、不含 ui-stage1；`stage17-official-unchanged.txt`）；`full_factory_gate` PASS、`run_all_gates` 11/11 PASS、手機通知、獨立評分 DeepSeek V4.1 驗收/交付 ≥90 PASS。
- 已知限制：音樂替換依使用者指示暫停等待試聽確認；無實機手機/人耳；audition 曲目 CC BY 3.0 需標註作者與授權；本地示範狀態無真實 API。公開連結勿放機密個資。
