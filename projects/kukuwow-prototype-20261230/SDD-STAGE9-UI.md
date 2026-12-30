# SDD-STAGE9-UI — 酷酷窩第一階段：最上層 UI（公開獨立路徑預覽，不覆蓋正式站）

> 撰寫者：專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（本會話 `ses_d38f5f5e7ffeRfoIFZdCyoKBK0`）；依據使用者指令：第一階段只做最上層 UI（右上角六按鈕、任務卡、成品架卡、場景頁籤、對話框、商店／設定／我會什麼／工程師底部面板），照 `reference/layout-desktop2.png` 與 `reference/layout-mobile2.png` 版型圖，桌機手機一致，工程師圖示 `</>`、設定齒輪；公開預覽部署在不同路徑、不覆蓋正式網站、不給本機網址；工人只能用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`，付費只給兩位監督者，花費逐項附證據；附公開預覽連結與截圖比對版型圖。隱私等級 **T1 一般／公開**（無個資、無帳號、無後端、無外部追蹤）。

## 1. 範圍（只做最上層 UI）
- **只實作最上層 UI 圖層**：品牌章、右上六按鈕、任務卡、成品架卡、場景頁籤、底部對話框、四個底部面板（商店／設定／我會什麼／工程師）。底層房間場景只使用既有 `public/assets/room.webp` 作為靜態背景、「酷酷窩」藍色小精靈使用既有 `public/assets/sprite.webp` 疊放；**不實作**深層場景切換、真聊天 API、商店扣款、角色 Spine、寵物 AI、語音辨識等後端／遊戲機制。
- **既有正式站 app 原始碼不得變更**：`projects/kukuwow-prototype-20261230/src/`、`public/`、`package.json`、`next.config.mjs` 維持 `5b1fdda` 版本（`git diff 5b1fdda..HEAD -- projects/kukuwow-prototype-20261230/src projects/kukuwow-prototype-20261230/public projects/kukuwow-prototype-20261230/package.json projects/kukuwow-prototype-20261230/next.config.mjs` 必須為空）。正式站 `https://shen-yang-tw.github.io/ai-template/` 內容不得被新 UI 覆蓋。
- 新 UI 以獨立子應用放在 `projects/kukuwow-prototype-20261230/ui-stage1/`（Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind CSS 3.4.1、`output: 'export'`），自行擁有 `package.json`、`tsconfig.json`、`next.config.mjs`、`tailwind.config.ts`、`postcss.config.js`、`src/`、`public/`、`scripts/postbuild.mjs`。
- 素材：`ui-stage1/public/assets/room.webp`、`sprite.webp` 由既有專案素材複製（T1，無外部下載）；商店縮圖可由 `room.webp` 裁切或使用既有本地素材，全部離線本地檔，不得引用外部 CDN／字型／圖片。

## 2. 版型圖依據與視覺規格
- 版型圖：`reference/layout-desktop2.png`（桌面 16:9）、`reference/layout-mobile2.png`（手機直向）；面板參考：`reference/media-generation-*.webp`（商店／設定／我會什麼／工程師底部面板）。
- 色彩：暖奶油底色（`#fff6e8` / `#fffaf1`，透明度 0.92）、深棕文字（`#5b3417` / `#6b4a2b`）、橘色重點（`#e8842c` / `#f0943a`）、淡金邊框（`#e8cfa8`）、面板底色（`#fff9f0`）；圓角膠囊（24px 以上）、柔和陰影，不使用外部字型，使用系統繁中字型堆疊（`"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`）。
- 背景：桌面以 `room.webp` cover 滿版（16:9 不變形）；手機直向以 `room.webp` cover 裁切並置中偏左（保留沙發人物、窗戶與貓），底部加暖色漸層提升文字可讀性。
- 小精靈：`sprite.webp` 疊在背景上方中央偏右（桌面約畫面中央 50%／上方 24%，寬約 15–18vw；手機中央偏右、寬約 30–34vw），上方兩個白色對話氣泡：大氣泡「換你說一句話，我在聽。」、下方小氣泡「正在聽你說」。

## 3. 必要 UI 元素與精確文字（data-testid 供稽核）
1. **品牌章** `[data-testid="brand-pill"]`：左上白色半透明膠囊，橘色閃星圖示＋「酷酷窩」粗體＋「動畫小樣原型」小字（手機可縮小但文字仍存在）。
2. **右上六按鈕**（圓形奶油底、圖示在上文字在下，桌機 6 顆一排；手機縮小仍為 6 顆一排，觸控區 ≥44px；順序固定）：
   - `sound-btn`：喇叭圖示＋「開啟聲音」（點擊切換靜音狀態，圖示／aria-pressed 同步）。
   - `replay-btn`：重播循環圖示＋「重看短劇」（點擊觸發簡短重播提示／動畫回饋）。
   - `help-btn`：問號圓圈圖示＋「幫助」（點擊開啟「我會什麼」面板）。
   - `shop-btn`：購物袋圖示＋「商店」（點擊開啟「商店」面板）。
   - `engineer-btn`：圖示必須是可見的 `</>` 符號（不是齒輪、不是扳手）＋「工程師」（點擊開啟「工程師模式」面板）。
   - `settings-btn`：圖示必須是齒輪（gear，`data-icon="gear"`）＋「設定」（點擊開啟「設定」面板）。
   - 按鈕總數必須恰為 6，不得重複「設定」。
3. **任務卡** `[data-testid="task-card"]`：桌面在右上下方、與版型相同的奶油圓角卡：標題「今日任務」（剪貼板圖示）、右上橘色圓形角標 `[data-testid="task-badge"]` 顯示「0」、內容「還沒有任務，說一句話交給我」、右下「整理全部 ›」。手機依版型圖收合為右側圖示卡（剪貼板圖示＋角標 0，`aria-label="今日任務"`，保留標題文字於 DOM 供無障礙／稽核）；點擊開啟任務底部面板（顯示「今日任務」「還沒有任務，說一句話交給我」與關閉鈕）。
4. **成品架卡** `[data-testid="shelf-card"]`：桌面左下奶油圓角卡：禮物圖示＋標題「成品架」＋角標「0」＋說明「完成的作品放在這裡」＋右下「點選成品 ›」。手機收合為左下禮物圖示卡（角標 0、`aria-label="成品架"`）；點擊開啟成品架底部面板（顯示「成品架」「完成的作品放在這裡」與關閉鈕）。
5. **場景頁籤** `[data-testid="scene-tabs"]`：底部輸入列上方的奶油膠囊，含夕陽小圖示＋「傍晚、準備晚餐、聊聊天 在一起第1天 ›」（手機顯示「傍晚、準備晚餐、聊聊天 ›」，仍保留「在一起第1天」文字於 DOM 或 `aria-label`）；點擊切換／展開場景籤列（客廳／臥室／廚房／浴室／庭院，預設「客廳」），預設外觀與版型一致。
6. **對話框** `[data-testid="chat-input"]` ＋ `[data-testid="send-btn"]`：底部置中寬膠囊（桌面寬約 50–55%、手機全寬），左側麥克風小圓圖示、輸入框 placeholder「說一句話，例如：幫我整理昨天的檔案」、右側橘色圓形送出鈕（白色箭頭）；可輸入文字送出，送出後顯示使用者訊息與在地示範回覆氣泡／提示（不呼叫任何 API），並清空輸入框。
7. **四個底部面板**（點擊對應按鈕開啟；背景遮罩＋底部滑出圓角面板；右上 X 關閉鈕或「關閉」按鈕；點遮罩或 Esc 可關閉；手機由底部全寬滑出，桌面置中寬度 ≤960px；面板可滾動且不造成頁面水平溢出）：
   - **商店** `[data-testid="panel-shop"]`：標題「商店」、副標「用星星幣把小窩佈置得更溫馨」、分類頁籤「全部／家具／裝飾／燈具／寵物／特效」、六張商品卡：「暖黃吊燈 300」「龜背芋盆栽 200」「南瓜抱枕 180」「風景掛畫 250」「貓咪窩墊 350」「波斯地毯 400」，各含在地縮圖、貝殼幣圖示與「購買」按鈕；底部餘額「1,280」＋「＋」與提示「星星幣不足？去完成今日任務獲得吧」。
   - **設定** `[data-testid="panel-settings"]`：標題「設定」、副標「調整遊玩體驗與帳號相關設定」、藍色「AI 帳號連結／連結帳號，同步你的對話與收藏紀錄／未連結 ›」、「語言／介面顯示語言／繁體中文」、「音量／調整音樂與音效大小」滑桿顯示 70%、「通知／開啟以接收任務與晚餐提醒」開關（開啟）、「備份匯出／將資料匯出為檔案備份」、「刪除資料／清除所有紀錄，無法復原」、底部「關閉」鈕、頁尾「酷酷窩 v1.0.2」。
   - **我會什麼** `[data-testid="panel-help"]`：標題「我會什麼」、副標「我是你的小幫手，試著這樣跟我說話吧～」、六列卡片（左側彩色圓圖示、標題、說明、右側例句）：
     1.「聽你說話」／「說出你想做的事，我會認真聽著」／例句「說一句話，例如：幫我整理昨天的檔案」；
     2.「整理內容」／「幫你整理檔案、筆記與想法」／「幫我整理昨天的檔案」；
     3.「提醒與任務」／「記住時間，幫你完成今日任務」／「明天下午三點提醒我看書」；
     4.「幫你找資料」／「查詢資訊、找找靈感與做法」／「今晚吃什麼好？幫我想一下」；
     5.「陪你聊天」／「想聊聊、想放鬆，我都在這裡」／「陪我聊聊天，說說今天的事」；
     6.「照顧小窩」／「一起把「酷酷窩」變得更溫暖」／「客廳可以換個新氛圍嗎？」。
   - **工程師模式** `[data-testid="panel-engineer"]`：標題「工程師模式」、副標「模型調度・指令除錯」、標題列圖示亦使用 `</>`；四張模型卡：`GPT-4o`（剩餘額度 82%、藍色進度條、`可派發`）、`Claude Sonnet`（剩餘額度 65%、橘色進度條、`閒置`）、`Gemini 2.5 Pro`（剩餘額度 40%、紫色進度條、`調用中`）、`本地小模型`（剩餘額度 100%、綠色進度條、`備用`）；「派發狀態」卡：「已連線・優先 GPT-4o」「延遲 320ms・佇列 0・自動切換 已開啟」「預估成本 NT$ 0.012 / 次」「本次已用 1,240 tokens」；指令輸入列 placeholder「輸入指令，例如：整理昨天的檔案」＋橘色送出鈕；兩個開關「允許工具調用」「自動重試」（皆開啟）；「執行日誌」「今天 14:32」與四行日誌（[14:32:01] 系統就緒，等待指令／[14:32:05] 收到指令：整理昨天的檔案／[14:32:06] 已派發至 GPT-4o，開始處理中…／[14:32:08] 完成・用時 1.8s・消耗 320 tokens）。
8. **桌機／手機一致**：桌機 1440×900 與手機 390×844 都必須完整呈現上述元素且可互動；手機依 `layout-desktop2.png` 右下「MOBILE RULE」：卡片收合為圖示保留角標數字、按鈕縮小、輸入列全寬、場景頁籤置於輸入列之上；不得水平溢出、不得裁切、不得互相遮擋主要操作。
9. **可及性**：按鈕／輸入具 `aria-label` 或可見文字；面板開啟時聚焦、Esc 關閉；圖片含 `alt`；`<html lang="zh-Hant">`；不出現中國用語（用戶、數據、視頻、軟件、項目、默認）。
10. **安全／隱私**：無外部 script／CDN／字型／追蹤器；無金鑰／API；所有資料僅前端狀態（不收集、不上傳）。

## 4. 公開預覽部署（不同路徑、不覆蓋正式站）
- 公開預覽網址：**`https://shen-yang-tw.github.io/ai-template/ui-stage1/`**（正式站 `https://shen-yang-tw.github.io/ai-template/` 的不同子路徑）。
- `.github/workflows/deploy-pages.yml` 改為兩段建置後組裝單一 Pages artifact：
  1. 既有正式站：以現有 `projects/kukuwow-prototype-20261230`（Stage6 app，原始碼未變更）`NEXT_PUBLIC_BASE_PATH=/ai-template npm run build`，產出 `out/` 作為網站根目錄；
  2. 新 UI 預覽：於 `projects/kukuwow-prototype-20261230/ui-stage1` 建置 `NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build`，將 `ui-stage1/out/` 複製到正式站 `out/ui-stage1/`；上傳整包 artifact 部署。
- 部署後驗收：
  - 預覽 `https://shen-yang-tw.github.io/ai-template/ui-stage1/` HTTP 200，資源（room.webp／sprite.webp／JS／CSS）HTTP 200、console error 0；
  - 正式站 `https://shen-yang-tw.github.io/ai-template/` HTTP 200，且 root `index.html` 的 Stage6 特徵未被覆蓋（`shop-btn`/`panorama`/`.top-btn`=6 等仍在，與部署前一致；root `out/index.html` sha256 與部署前相同或僅無關差異，實施時記錄於證據）；
  - **交付只提供公開預覽連結**，不得以 `http://127.0.0.1` 或 `http://192.168.x.x` 作為預覽連結；本機伺服器僅供閘門／截圖內部使用、不寫入交付連結。
- 公開提醒：知道連結的人都能看，請勿輸入機密或個資。

## 5. 工人政策與花費（逐項證據）
- **工人白名單僅三個指定免費模型**：`opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；**不得使用付費工人或名單外模型**。付費只允許兩位監督者（工廠監督者 `openrouter/qwen/qwen3.8-flash` 規格／驗收／交付獨立評分；專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214` 規格、整合、部署與稽核）。
- 派工前先做三模型煙霧測試（只回 `SMOKE_OK 6*7=42`，逾時 35 秒；結果與 sessionID、cost 存 `evidence/stage9-smoke-*.json`）；實際 UI 實作派給白名單內實測可用免費工人（優先 `opencode/iceman-free`，失敗依序切換 `opencode/hy4-flash-free`、`openrouter/z-ai/glm-5.3:free`），派工紀錄 `evidence/stage9-worker-ui.json`（模型、會話 ID、cost、產出檔案與 tsc/build 結果）。
- 花費證據 `evidence/stage9-cost-evidence.txt`：逐項列 Qwen 規格評分／驗收／交付會話 ID 與 step_finish cost、專案監督者本階段唯讀 SQLite 查詢成本、免費工人 cost（應為 0）；不得編造。

## 6. 驗收與稽核腳本（可程式化）
- `scripts/stage9-ui-audit.mjs`（Chrome headless CDP，1440×900 桌面、390×844 手機；可用 `UI_BASE` 指向本機或公開預覽 URL）：
  - 預設畫面截圖：`screenshots/stage9-desktop.png`、`stage9-mobile.png`；
  - 四面板開啟截圖（桌機＋手機）：`stage9-{shop,settings,help,engineer}-{desktop,mobile}.png`；
  - 版型圖對照：將 `reference/layout-desktop2.png` 內層 app 區域裁切並與 `stage9-desktop.png` 並排輸出 `screenshots/stage9-compare-desktop.png`；`reference/layout-mobile2.png` 內層 app 區域與 `stage9-mobile.png` 並排輸出 `screenshots/stage9-compare-mobile.png`；
  - DOM／版面檢查（全部必須 PASS，寫入 `evidence/stage9-ui-audit.json` `pass=true`）：
    1. `button.top-round` 數量 = 6，文字依序含 開啟聲音／重看短劇／幫助／商店／工程師／設定；
    2. 工程師按鈕內文字含 `</>`；設定按鈕內有 `[data-icon="gear"]` 齒輪 SVG；
    3. 品牌、任務卡、成品架卡、場景頁籤、對話框、輸入框、送出鈕皆存在且可見；
    4. 任務角標 = 0、成品架角標 = 0；任務文案「還沒有任務，說一句話交給我」、成品架文案「完成的作品放在這裡」、輸入 placeholder「說一句話，例如：幫我整理昨天的檔案」、場景文字含「傍晚」「準備晚餐」「聊聊天」、氣泡含「換你說一句話，我在聽。」與「正在聽你說」；
    5. 四個面板可開啟且含各自必要標題與文案（商店六商品與 1,280／設定 70% 與 v1.0.2／我會什麼六列／工程師四模型與 NT$ 0.012）；按 X 或關閉可關閉；
    6. 桌機與手機 `document.documentElement.scrollWidth <= innerWidth + 1`（無水平溢出）；六按鈕與四個面板主要控制項 bounding box 在視窗內（無裁切）；手機任務卡／成品架卡為收合圖示卡（寬度 ≤72px，仍顯示角標 0）；
    7. 桌機版面相對位置：品牌左上（top<6%、left<4%）；六按鈕 top<12% 且 right 側；任務卡 right 側 top 8–35%；成品架 left<8% 且 bottom<12%；場景頁籤與輸入列水平置中（中心誤差 ≤5%），輸入列 bottom<6% 且寬度 42–60%；手機：輸入列寬度 ≥88% 且 bottom<5%；場景頁籤在輸入列上方；
    8. 六按鈕／四個面板互動前後 console error = 0、HTTP error = 0、無外部網路請求（只允許同源）。
  - 另跑 `npx tsc --noEmit`、`npm run build`、`full_factory_gate.py`、`run_all_gates.py` 與獨立 Qwen 評分（≥90 PASS）。
- 公開部署後以 `UI_BASE=https://shen-yang-tw.github.io/ai-template/ui-stage1/` 重跑 `stage9-ui-audit.mjs`（截圖存 `stage9-deploy-*.png`、證據 `evidence/stage9-deploy-audit.json`），並確認正式站 root 未變更（`evidence/stage9-official-unchanged.txt`）。

## 7. 交付物
- 公開預覽連結 `https://shen-yang-tw.github.io/ai-template/ui-stage1/`＋公開提醒。
- 截圖比對版型圖：`screenshots/stage9-compare-desktop.png`、`stage9-compare-mobile.png`（並列出 `stage9-desktop.png`、`stage9-mobile.png`、四面板截圖）。
- `README-DELIVERY-STAGE9-UI.md` 一頁報告、`HANDOVER-STATE.md` 第九階段紀錄、`TDD.md` 第九階段章節、`evidence/` 全套證據（preflight、smoke、worker、spec/acceptance/delivery 評分、成本、audit、deploy、official-unchanged、gates、notify）。
- 已知限制誠實列表（只做最上層 UI：底層場景／角色為靜態既有素材、面板內容為本地示範資料、無真實 API／扣款／語音）。

## 8. 時程與完成定義
- 完成定義：上述第 6 節全部 PASS、公開預覽連結可開且截圖比對版型圖完成、正式站未被覆蓋、工人白名單與花費證據完整、手機通知已送出、入口總閘門 11/11 PASS。
