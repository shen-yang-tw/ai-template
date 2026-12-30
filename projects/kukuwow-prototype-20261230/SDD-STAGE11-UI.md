# SDD-STAGE11-UI — 酷酷窩 ui-stage1 七項互動修正（公開獨立路徑預覽，不覆蓋正式站）

> 撰寫者：專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）。
> 依據使用者指令（2026-12-30 第十一階段）：工人只能使用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；不准用付費工人，付費只給兩位監督者，花費逐項附證據。**監督者：工廠 DeepSeek V4.1（`openrouter/deepseek/deepseek-v4.1-flash`）、專案 `deepseek-v4.1-flash-1214`（`openrouter/deepseek/deepseek-v4.1-flash-1214`），不用 Qwen。** 預覽部署公開連結用不同路徑（`https://shen-yang-tw.github.io/ai-template/ui-stage1/`），不准覆蓋正式站（`https://shen-yang-tw.github.io/ai-template/`），不准再給本機網址。修 `ui-stage1`：①商店分類過濾與購買回饋、②場景切換真的換、③聊天保留歷史、④膠囊留間距、⑤Logo 小精靈不重疊、⑥提示條不蓋卡片、⑦設定列可點。附公開預覽與截圖。
> 隱私等級：**T1 一般／公開**（無個資、無帳號、無後端、無外部追蹤）。基準 commit：`e5acd22`（第十階段交付）。本階段只修改 `projects/kukuwow-prototype-20261230/ui-stage1/` 與稽核／證據文件；正式站 app 原始碼不得變更。

## 1. 需求與目標
- 在不變更正式站 app（`src/`、`public/`、`package.json`、`next.config.mjs` 維持 `5b1fdda`）、不新增生成圖片（可沿用專案既有 `public/assets/stage3/{living,bedroom,kitchen,bathroom,courtyard}.webp` 作為場景切換素材，由專案監督者整合複製，工人只寫程式）、維持第九／十階段既有功能不退化下，完成下列七項：
1. **商店分類過濾與購買回饋**：
   - 點商店分類膠囊（全部／家具／裝飾／燈具／寵物／特效）必須真正過濾商品卡：全部＝6 張；家具＝波斯地毯（1）；裝飾＝龜背芋盆栽／南瓜抱枕／風景掛畫（3）；燈具＝暖黃吊燈（1）；寵物＝貓咪窩墊（1）；特效＝0 張並顯示空狀態文字「此分類暫無商品」。
   - 點擊商品「購買」鈕必須有可見回饋：`[data-testid="shop-feedback"]`（aria-live）顯示例如「已購買『南瓜抱枕』！已放入小窩」；星星幣餘額由 1,280 扣掉商品價格並以 `toLocaleString('zh-TW')` 即時更新（顯示於 `[data-testid="shop-balance-value"]`，含千分位；測試購買南瓜抱枕 180 後必須顯示「1,100」以驗證千分位）；已購買商品按鈕改顯示「已購買」並停用該商品重複扣款；餘額不足時顯示「星星幣不足」訊息。
2. **場景切換真的換**：
   - 開啟場景選單點選 臥室／廚房／浴室／庭院（客廳為預設 `room.webp`）必須真正更換背景圖（`[data-testid="scene-bg"]` 的 `backgroundImage` 改為對應 `/assets/scenes/{bedroom,kitchen,bathroom,courtyard}.webp`，並設定 `data-scene` 為目前場景名）；場景頁籤文字／aria-label 同步顯示目前場景（例如臥室：`臥室、準備睡覺、聊聊天`、aria-label 含「臥室」；廚房／浴室／庭院同理）；選單 active 狀態同步；切回客廳恢復 `room.webp`。**預設客廳頁籤文字必須保留第十階段文案「傍晚、準備晚餐、聊聊天」與「在一起第1天」於 DOM**（`tab-day` 於手機可以視覺隱藏但仍在 DOM），確保第十階段 `required_texts` 在初始畫面全數通過；切換場景後才以該場景專屬文案取代主文字，且 `tab-day` 仍保留「在一起第1天」。圖片只使用既有專案素材（由專案監督者複製 4 張：bedroom／kitchen／bathroom／courtyard；客廳沿用 `room.webp`，不複製未用的 living.webp），不得外部下載或生成。
3. **聊天保留歷史**：
   - 送出訊息改為**累加**（不覆蓋先前對話）：`messages` 以 functional update 追加 `{role:'user'}` 與 `{role:'assistant'}`；連續送出兩句後畫面上必須同時存在 4 則 `.chat-msg`（2 使用者＋2 助理），內容都保留；聊天歷史寫入 `localStorage`（key `kw_stage1_chat_history_v1`，T1 本機示範資料），重新整理後仍保留；重看短劇不得清空聊天歷史。
   - **SSR／hydration 規則**：`messages` 初始 state 固定 `[]`，以 `useEffect` 於掛載後才讀取 `localStorage` 還原（JSON.parse 失敗時靜默退回空陣列）；另以 `hydrated` 狀態與獨立 `useEffect` 在還原完成後才寫回 `localStorage`，避免首屏不一致與 hydration 警告；全程不得產生 console error。
4. **膠囊留間距**：
   - 右上六按鈕、商店分類膠囊、場景選單膠囊等圓角膠囊列之間保留可見間距且彼此不重疊：手機（390×844）相鄰間距 ≥4px、桌機（1440×900）相鄰間距 ≥8px；手機品牌章縮小避免與按鈕重疊（品牌右緣 ≤ 第一顆按鈕左緣）；商店分類手機間距 ≥6px、桌機 ≥8px。所有膠囊不溢出視窗。
5. **Logo 小精靈不重疊**：
   - 左上品牌章（`brand-pill`，含 Logo 星形與「酷酷窩」）與小精靈（`sprite`）及其對話氣泡（`bubble-main`／`bubble-sub`）的 bounding box 在桌機與手機都不得重疊（交集面積 0），且品牌章不得與右上按鈕重疊。
6. **提示條不蓋卡片**：
   - 新增全域提示條 `[data-testid="hint-bar"]`（aria-live，單行膠囊、z-index 30，顯示重看短劇、場景切換、設定操作等短暫回饋；不取代聊天歷史）。**精確落點與尺寸**：桌機 `position:absolute; top:104px; left:50%; transform:translateX(-50%); height:38px; width:min(420px, calc(100vw - 700px));`（1440×900 時 x≈510–930、y=104–142，避開左上品牌章、右上六按鈕、右側任務卡 y≥135 且 x≥1140）；手機（≤767px）`top:68px; left:12px; right:12px; width:auto; transform:none; min-height:34px; max-height:44px;`（避開品牌章／按鈕 y≤60、小精靈氣泡 y≥143、任務卡 y≥371）。文字以 3.2 秒 timer 自動清除（`setTimeout` 3200ms，下一次操作覆蓋）。不得與品牌章、右上六按鈕、任務卡、成品架卡、場景頁籤、對話框、小精靈主／副氣泡 bounding box 有任何交集（桌機與手機皆 0）。
   - 聊天訊息區 `.chat-reply` 限高可捲動（`max-height:190px; overflow-y:auto`；桌機置中不碰卡片；手機 `left:96px; right:12px; width:auto; transform:none; bottom:150px`，避開左側成品架卡 x≤92 與上方任務卡），在最多 6 則訊息時仍不得與任務卡、成品架卡、場景頁籤、對話框重疊。
7. **設定列可點**：
   - 設定面板六列設定卡（`setting-account`、`setting-language`、`setting-volume`、`setting-notify`、`setting-backup`、`setting-delete`）全部可點擊（`role="button"`、`tabIndex=0`，`onKeyDown` 對 Enter 與 Space 呼叫 `preventDefault()` 並執行與點擊相同動作）並有可見回饋（`[data-testid="settings-feedback"]` aria-live 或狀態值變更）：
     - AI 帳號連結：切換未連結→已連結（右側文字與狀態更新，回饋顯示已連結）。
     - 語言：點擊循環切換 繁體中文→English→日本語→繁體中文（右側值更新，回饋顯示目前語言）。
     - 音量：點擊列循環音量 +10（0–100 環繞），滑桿仍可拖曳，百分比即時更新。
     - 通知：點擊列切換開關（aria-pressed 同步），回饋顯示已開啟／已關閉。
     - 備份匯出：點擊顯示回饋「已匯出備份檔」。
     - 刪除資料：點擊清除本機聊天歷史（localStorage）並顯示回饋「已清除所有紀錄」。
   - 點擊列不可關閉面板；面板所有既有必要文案仍在。

## 2. 修改範圍與技術
- 修改檔案：`ui-stage1/src/app/page.tsx`、`ui-stage1/src/app/globals.css`（工人執行）；由專案監督者複製既有專案素材 `public/assets/stage3/{living,bedroom,kitchen,bathroom,courtyard}.webp` 至 `ui-stage1/public/assets/scenes/`（不生成新圖、不改原素材），並新增 / 更新 `scripts/stage11-ui-audit.mjs`、`scripts/stage11-make-compare.py`、證據與文件。
- 不得變更：正式站 app `src/`、`public/`、`package.json`、`next.config.mjs`；`ui-stage1` 既有 `room.webp`、`sprite.webp`、`shop/*.webp`；`reference/`；`projects/kukuwow/`。無外部 CDN／字型／追蹤器。
- 技術棧維持 Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind CSS 3.4.1、靜態輸出、`NEXT_PUBLIC_BASE_PATH` 子路徑支援。

## 3. 驗收標準（可程式化）
- `scripts/stage11-ui-audit.mjs` 本機與公開部署站各跑一次，全部 PASS，`evidence/stage11-ui-audit.json`、`evidence/stage11-deploy-audit.json` `pass=true`：
  1. 保留第十階段 84 項檢查全數 PASS（其中商店初始「全部」仍含六商品與「1,280」；四面板內容、六按鈕、87 等既有文案、無水平溢出、無外部請求、無 console/HTTP error）。
  2. 商店：分類過濾各分類張數與品名正確（全部6／家具1／裝飾3／燈具1／寵物1／特效0＋空狀態文字「此分類暫無商品」）；購買南瓜抱枕（180）後 `shop-feedback` 含「已購買」「南瓜抱枕」、`shop-balance-value` 由「1,280」變「1,100」（驗證千分位）、按鈕變「已購買」且 disabled；再點同商品不重複扣款（餘額仍 1,100）；合成測試（買高價／連續買到不足）餘額不足訊息含「星星幣不足」。
  3. 場景：初始 required_texts 仍含「傍晚、準備晚餐、聊聊天」「在一起第1天」；預設 scene-bg backgroundImage 含 room.webp、`data-scene="客廳"`；點 scene-tabs→scene-tab-臥室後 backgroundImage 含 scenes/bedroom.webp、data-scene=臥室、scene-tabs aria-label/文字含臥室；依序切換 廚房／浴室／庭院 對應 kitchen／bathroom／courtyard 圖檔皆載入成功（HTTP 200、無 console error）；切回客廳恢復 room.webp、data-scene=客廳。
  4. 聊天歷史：送出「第一句話」與「第二句話」後 `.chat-msg` 數量 = 4、文字同時含兩句與兩則助理回覆；localStorage key 存在且含歷史；重看短劇後歷史仍保留；重新整理頁面後 `.chat-msg` 仍 = 4（歷史持久化）且 console error = 0（驗證 useEffect hydration 無警告／錯誤）。
  5. 膠囊間距：桌機六按鈕相鄰 gap ≥8px、手機 ≥4px、彼此無重疊；商店分類相鄰 gap 桌機 ≥8px、手機 ≥6px；場景選單按鈕無重疊；品牌章右緣 ≤ 第一顆按鈕左緣。
  6. Logo/小精靈：桌機與手機 `overlaps(brand, sprite)==false`、`overlaps(brand, bubble-main)==false`、`overlaps(brand, bubble-sub)==false`。
  7. 提示條：點重看短劇後 `hint-bar` 可見、文字含「正在重看短劇」、與 brand／top-buttons／task／shelf／scene／chat／bubble-main／bubble-sub 交集皆 0；及時重看短劇不回寫／不覆蓋 `.chat-msg` 歷史；觸發場景切換與設定操作時 hint-bar／settings-feedback 也可見；聊天送出 6 則訊息後 `.chat-reply` 與 task／shelf／scene／chat 交集皆 0、可捲動（scrollHeight ≥ clientHeight 或 max-height 生效）且無 console error。
  8. 設定列可點：六列皆有 `role=button`、`tabIndex=0`；逐列滑鼠點擊後狀態／回饋正確（account 文字已連結、language 值改變、volume 值改變、notify aria-pressed 翻轉、backup 回饋含已匯出、delete 回饋含已清除且 localStorage 聊天歷史被清除）；另以鍵盤事件（focus 後 dispatch Enter 與 Space keydown）實測至少 language 與 backup 兩列可觸發同樣動作；面板未關閉、無水平溢出、無 console/HTTP error。
- 截圖：`screenshots/stage11-{desktop,mobile}.png`、`stage11-{shop,settings,help,engineer}-{desktop,mobile}.png`、操作後截圖（`stage11-shop-filter-{desktop,mobile}.png`、`stage11-shop-bought-desktop.png`、`stage11-scene-bedroom-desktop.png`、`stage11-chat-history-{desktop,mobile}.png`、`stage11-settings-clicked-mobile.png`）、並排比較 `stage11-compare-{desktop,mobile}.png`；公開站重拍 `stage11-deploy-*.png`。
- `npx tsc --noEmit`（root 與 ui-stage1）exit 0；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0；`ui-stage1/out/index.html` 存在。
- 正式站未覆蓋：部署後 https://shen-yang-tw.github.io/ai-template/ HTTP 200、root HTML 特徵（長度、shop-btn=1/panorama=7/top-btn=11/酷酷窩=7）與部署前一致、不含 ui-stage1、正規化 build id 後內容相同；`git diff 5b1fdda..HEAD -- src public package.json next.config.mjs` 為空；`evidence/stage11-official-unchanged.txt`。
- 獨立評分：工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（DeepSeek V4.1，**不用 Qwen**）規格 ≥95 PASS、驗收 ≥90 PASS、交付 ≥90 PASS；證據 `evidence/stage11-*-score-deepseek.json`，花費逐項列於 `evidence/stage11-cost-evidence.txt`。
- 免費先用完再付費：工人僅三個指定免費模型（`evidence/stage11-worker-chain.json`、`evidence/stage11-free-before-paid.txt` PASS）；無付費工人；付費只給兩位監督者（工廠 DeepSeek V4.1、專案 DeepSeek 1214）。

## 4. 測試與稽核計畫
- 先跑 typecheck（root、ui-stage1）、build；本機預覽伺服器（僅內部稽核用，不寫入交付連結）跑 `node scripts/stage11-ui-audit.mjs`（1440×900 與 390×844 Chrome headless CDP）。
- 目視截圖確認七項修正；與 reference 版型圖並排比對；公開站重跑稽核與重拍截圖。
- 弱掃與閘門：`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS、`npm audit` 0 high/critical、手機通知已送、完成旗標 `evidence/stage11-ui-preview.flag`。
- 每階段 commit 並 push main 觸發 GitHub Pages 自動部署；保留基準 `e5acd22` 可 `git revert` 回滾。
- 本機預覽伺服器以 `nohup ... &` 背景常駐（記錄 PID 與日誌 `/tmp/opencode/stage11-local.log`，供本機稽核／截圖內部使用），`server_keepalive_check.py --port 8940` PASS；**交付只給公開 GitHub Pages 連結，不列本機網址**。

## 5. 部署（公開獨立路徑、不覆蓋正式站、不給本機網址）
- 公開預覽：**`https://shen-yang-tw.github.io/ai-template/ui-stage1/`**（與正式站 root 不同路徑）。
- 正式站：`https://shen-yang-tw.github.io/ai-template/` 不得被覆蓋。
- 交付只提供公開預覽連結，不得以 `http://127.0.0.1` 或 `http://192.168.x.x` 作為交付連結；公開提醒：知道連結的人都能看，請勿輸入機密或個資。

## 6. 工人、監督者與花費
- **監督者（使用者指定，不用 Qwen）**：工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（strong）；專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，本會話）。兩位皆付費監督者、不同模型；已更新 `factory/supervisor-registry.md`（`USER_SUPERVISOR_OVERRIDE_NO_QWEN=1`）與相關檢查程式支援使用者明確覆蓋。
- **工人白名單僅三個指定免費模型**：`opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；不得用付費工人或名單外模型。派工前先做三模型煙霧測試（只回 `SMOKE_OK 6*7=42`，逾時 35–40 秒；原始 JSON、sessionID、cost 存 `evidence/stage11-smoke-*.json`）；實際 UI 修改派給白名單內實測可用免費工人（優先 `opencode/iceman-free`，失敗依序備援），派工紀錄 `evidence/stage11-worker-ui.json`。
- 工人備援規則：三個指定免費模型依序實測；若某模型 429／逾時，保存原始錯誤 JSON 後切下一個；若三個免費工人皆不可用，依 AGENTS 三次升級由專案監督者（付費監督者，不是工人）接手整合或稍後重派，**嚴禁改用付費工人或名單外模型**。
- 花費證據 `evidence/stage11-cost-evidence.txt`：逐項列 DeepSeek V4.1 工廠監督規格／驗收／交付評分會話 ID 與 step_finish cost、專案監督者本階段唯讀 SQLite 查詢成本、免費工人 cost（應為 0）；不得編造。工廠監督者 smoke 實測 `SMOKE_OK 6*7=42`（`evidence/stage11-factory-smoke.json`，會話 `ses_d387c0d95ffelg5yggnVFrhAXR`，cost 0.001027012）。
- 監督者名單以 `factory/supervisor-registry.md` 目前指派為準：工廠 DeepSeek V4.1 `openrouter/deepseek/deepseek-v4.1-flash`、專案 `openrouter/deepseek/deepseek-v4.1-flash-1214`（不用 Qwen）；工人白名單另見本專案 `evidence/stage11-worker-chain.json`（`opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`），與 registry 一般工人欄位無關，本專案依使用者指定白名單執行。

## 7. 交付物與回滾
- 公開預覽連結＋公開提醒；截圖（預設、四面板、操作後、版型圖並排比較、公開站版）。
- `README-DELIVERY-STAGE11-UI.md` 一頁報告、`HANDOVER-STATE.md` 第十一階段紀錄、`TDD.md` 第十一階段章節、`evidence/` 全套證據（preflight、factory smoke、smoke、worker、spec/acceptance/delivery 評分、成本、稽核、部署、正式站未覆蓋、全廠／總閘門、手機通知）。
- 回滾：開工前備份 `/tmp/opencode/backup-stage11/src`；基準 commit `e5acd22`；本階段 commit 可 `git revert`。
- 已知限制：只做最上層 UI 互動修正，四面板與商店／場景／聊天皆本地示範狀態（localStorage），無真實 API／扣款／語音；無實機手機（Chrome headless 390×844＋公開站實拍）。
