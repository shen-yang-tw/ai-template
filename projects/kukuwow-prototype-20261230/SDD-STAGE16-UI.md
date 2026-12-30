# SDD-STAGE16-UI — 酷酷窩 ui-stage1 六項修正（assets 頭部圖替換、刪除/購買確認、語言真切換、聊天產生任務、免費療癒曲庫音樂；公開獨立路徑預覽，不覆蓋正式站）

> 撰寫者：專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，本會話 `ses_d38a8c18dffe8jQZ60DXPbZ8xR`）。
> 依據使用者指令（2026-12-31 第十六階段）：工人只能使用 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；不准用付費工人，付費只給兩位監督者，花費逐項附證據。監督者：工廠 DeepSeek V4.1（`openrouter/deepseek/deepseek-v4.1-flash`）、專案 `deepseek-v4.1-flash-1214`（`openrouter/deepseek/deepseek-v4.1-flash-1214`），不用 Qwen。預覽部署公開連結用不同路徑（`https://shen-yang-tw.github.io/ai-template/ui-stage1/`），不准覆蓋正式站（`https://shen-yang-tw.github.io/ai-template/`），不准再給本機網址。
> 修：①左上角小精靈與開場上方小精靈改用 `assets/` 頭部圖片指定格；②刪除/購買先確認；③語言真的切換；④聊天產生任務；⑤背景音樂改用免費療癒曲庫不合成。附公開預覽。
> 隱私等級 T1；基準 commit `cb558d8`（第十五階段交付）。

## 1. 需求與精確規格

### 1.1 assets 頭部圖片替換（指定格）
- 素材來源：使用者提供 `assets/media-generation-use-elf-in-first-image-exactly-0-c7e4d333-6866-4fd7-9c83-b2c580c7f9e9.webp`（頭部表情圖 4 欄×3 列）。
- 專案監督者已用程式從該圖裁切（非 AI 生成、不改畫風）：
  - **第一排左上角第一個** → `ui-stage1/public/assets/elves/elf-head-brand.webp`（304×304 RGBA，透明底，sha256 `dfeccbef6d3951694536db50fb08a1bafb3d687b51e07e8a5baf1c7a0acaef16`）。
  - **第二排右方最後一個** → `ui-stage1/public/assets/elves/elf-head-intro.webp`（313×343 RGBA，透明底，sha256 `de0c42eba7ac037dc94f246f9196daef46b00ba8d375f83fd4c6dc88ce76885a`）。
- 左上角 `[data-testid="brand-avatar"]` 的 `src` 必須改為 `${BASE}/assets/elves/elf-head-brand.webp`；`.brand-avatar` 無圓框（`border:none; background:transparent; border-radius:0; overflow:hidden;`），`img` `object-fit:contain` 完整顯示頭部（含帽子與臉，無身體）；尺寸最大化沿用：桌機 52px、381–767 26px、≤380 30px、≤340 24px；品牌章與按鈕間距 ≥4px、與小精靈/氣泡零交集。
- 開場上方 `[data-testid="intro-head-img"]` 的 `src` 必須改為 `${BASE}/assets/elves/elf-head-intro.webp`；`.intro-head` 無圓框透明底，尺寸：桌機 120×132px、≤767 92×100px、≤380 78×86px、≤340 64×70px；`img` `object-fit:contain` 完整顯示（winking 頭部，無身體）。頭與 `.intro-card` 用 `.intro-stack` 垂直居中（中心誤差 ≤12px）、卡片文字齊左、指定台詞全文逐字、無「正在重看短劇」字串、等 3.5 秒不自動關（沿用第十五階段）。
- 稽核：brand/intro 的 img src 與 asset sha256 相符、naturalWidth>0、可見、無圓框（radius 0px、border width 0、背景透明）；頭部圖與原 sprite.webp 不同（確認已替換）；截圖 `stage16-brand-head-{desktop,mobile}.png`、`stage16-intro-{desktop,mobile,intro-360x640}.png`；原素材赤哈希 `488cee3a3fae4060e867ef05fef722e7b57ebe5eac55112052d5648fc58465a5` 未修改。

### 1.2 刪除／購買先確認
- 新增確認對話框 `[data-testid="confirm-dialog"]`（role=dialog aria-modal=true，z-index 80 高於 intro/panel/chat-bar，背景遮罩可點取消）：含標題、訊息、取消 `[data-testid="confirm-cancel"]` 與確認 `[data-testid="confirm-ok"]`。
- **購買**：點擊商品「購買」不再立即扣款，先開確認框顯示商品名與價格（例：「確定要購買『南瓜抱枕』（180 星星幣）嗎？」）；按取消→餘額不變、無購買回饋、按鈕仍「購買」；按確認→才扣款（1,280→1,100）、顯示已購買回饋、按鈕變「已購買」並 disabled；已購買/餘額不足商品不開確認框或直接回饋不足。
- **刪除資料**：點擊設定「刪除資料」列不再立即清除，先開確認框（「確定要刪除所有紀錄嗎？此操作無法復原。」）；按取消→聊天歷史與 localStorage 不變、面板仍開；按確認→清空訊息（`.chat-msg` 0）、localStorage 歷史為空、回饋含「已清除」。
- 確認框開啟時 chat-bar 與面板仍完整可見（延續第十四階段）；按 Esc 或點遮罩取消。
- 稽核：購買取消/確認、重複確認 disabled、餘額不足；刪除取消/確認；對話框標題/訊息/按鈕可見、無水平溢出、不遮擋 chat-bar。

### 1.3 語言真的切換
- 設定列「語言」點擊切換 **繁體中文 ↔ English** 兩語言（即時套用全 UI，不再只改右側文字）；同步 `<html lang>`（zh-Hant ↔ en）、localStorage `kw_stage1_lang_v1`（重整後保留）；明細：右上六按鈕文字（開啟聲音/關閉聲音→Sound On/Sound Off、重看短劇→Replay、幫助→Help、商店→Shop、工程師→Engineer、設定→Settings）、品牌副標（DOM 可譯）、任務卡/成品架卡標題與文案（Today's Tasks／Shelf 等）、場景頁籤文案、對話框 placeholder 與送出 aria-label、聊天助理回覆前綴、四個面板標題/副標/主要欄位按鈕、商店分類與商品名稱（English 名稱）、設定列標籤、幫助六列標題/說明、工程師模式主要標題/模型狀態/按鈕、底部回覆提示；至少所有主要可見 UI 文案切換後為英文且不含原中文主要標籤（品牌名「酷酷窩」可保留或改 Kukuwow 統一）。
- 稽核：設定面板點 `setting-language` → 右側變 English、`<html lang="en">`、右上按鈕文字含 Shop/Engineer/Settings、任務卡標題含 Today、開啟商店面板標題含 Shop、聊天 placeholder 為英文；localStorage 記錄 `en`；重新整理後仍 English；再點一次回繁體中文/<html lang="zh-Hant">/按鈕回「商店」等中文；面板無水平溢出、無 console error。

### 1.4 聊天產生任務
- 送出聊天訊息（sendChat）時，除了聊天歷史外，必須**建立一筆任務**：`tasks` state（localStorage `kw_stage1_tasks_v1`，重整保留），任務項目含 `{id, title: 使用者輸入文字, status: '待處理'}`；任務角標 `[data-testid="task-badge"]` 顯示數量（初始 0，送出 1 筆→1、2 筆→2）；任務卡本文改顯示目前任務摘要（例：「1 個任務等待處理」）；點任務卡開啟面板 `panel-task` 顯示任務清單（每筆標題＋狀態「待處理」），無任務時維持「還沒有任務，說一句話交給我」。
- 稽核：初始 badge=0 且任務面板文字含「還沒有任務」；送出「整理昨天的檔案」→ badge=1、任務面板含「整理昨天的檔案」與「待處理」、任務卡本文含「1 個任務」；再送「第二句話」→ badge=2、面板含兩筆；重整後 badge=2 與清單仍在；刪除資料確認後清空任務（badge 0）；面板仍可開關。

### 1.5 背景音樂改用免費療癒曲庫（不合成）
- **停止 Web Audio 合成**：`ui-stage1/src/lib/bgm.ts` 不再建立 Oscillator/AudioContext 合成；改由 HTML5 `<audio data-testid="bgm-audio" src={`${BASE}/assets/audio/relaxing-calm-loop.mp3`} loop preload="auto" />` 播放既有免費療癒曲庫音檔（專案監督者已下載存於 `ui-stage1/public/assets/audio/relaxing-calm-loop.mp3`，307KB MP3，sha256 `1d7e386c079d4add6b3b1592054846e4977035f26844466e409467c6dc7bdbde`；曲目 Relaxing／Calm Loop，作者 wipics，CC0 1.0 Public Domain，來源 https://opengameart.org/content/calm-loop，證據 `evidence/stage16-music-license.txt`）。`bgm.ts` 可移除或改為型別／播放器 helper，不得再含 `createOscillator`／`setInterval(tick` 合成。
- **預設開啟聲音＋首次手勢播放**：維持第十五階段狀態：`soundOn` 初始 true、`musicOn` 初始 false；初始按鈕文字「關閉聲音」、`aria-pressed=true`、`data-music="on"`、bgm-status「背景音樂已開啟（等待首次互動）」；首次任意 pointer 手勢（非 sound-btn）呼叫 `audio.play()`（同步在手勢內）並 `setMusicOn(true)`；播放後 `bgm-status`「背景音樂播放中」、按鈕「關閉聲音」；sound-btn 點擊：on→`audio.pause(); setSoundOn(false); musicOn=false; userMuted=true; showHint('背景音樂已關閉')`，off→`audio.play(); setSoundOn(true); setMusicOn(true); userMuted=false; showHint('背景音樂已開啟')`；音量滑桿同步 `audio.volume = volume/100`；`audio.loop=true; audio.preload='auto'`；try/catch 靜默無 console error。
- 除錯狀態 `window.__kwBgmDebug = () => ({ soundOn, musicOn, userMuted, paused, currentTime, duration, readyState, volume, src })`（以 audioRef 讀取，audio 未建立時 paused=true/currentTime=0/readyState=0/volume=0.7/src=''）。
- **必須通過實測（Chrome headless + `--autoplay-policy=no-user-gesture-required` + CDP 真實 pointer 點擊）**：
  1. 首次載入 intro 未互動：soundOn=true、musicOn=false、按鈕「關閉聲音」、data-music on、bgm-status 已開啟、debug paused=true、currentTime=0、src 含 assets/audio/relaxing-calm-loop.mp3；`audio.duration>5`、`readyState>=2`（preload 成功）。
  2. 真實點 intro「看完了，開始吧」後：500ms 內 `paused=false`、`musicOn=true`、按鈕「關閉聲音」、data-music on、bgm-status「背景音樂播放中」、`currentTime>0.1` 且持續增加（再等 400ms 差值 >0.2s，證明真的在播放音檔）；音量 70% 時 `audio.volume≈0.70`。
  3. 真實點 sound-btn 一次：`audio.paused=true`、按鈕「開啟聲音」、aria-pressed=false、data-music off、bgm-status 已關閉、hint「背景音樂已關閉」；再點一次：`paused=false`、按鈕「關閉聲音」、aria-pressed=true、data-music on、`currentTime` 再次遞增、hint「背景音樂已開啟」。
  4. 音量 40%：`audio.volume≈0.40`；80%：≈0.80；重整頁面後（intro 已看過）初始 paused=true/按鈕關閉聲音/data-music on；真實點聊天框→開始播放 `currentTime` 遞增。
  5. 手機 390×844 首次點 intro-done 同樣播放並 `currentTime` 遞增；console error=0、externalRequests=0；靜態檢查頁面含 `<audio` 與音檔路徑、`bgm.ts` 不再含 `createOscillator`/`AudioContext` 合成、媒體檔案 sha256 相符、`evidence/stage16-music-license.txt` 存在。
  6. 音檔授權證據：`evidence/stage16-music-license.txt` 列曲名/作者/來源/CC0/下載日期/sha256；報告標註 CC0 免費療癒曲庫（非合成）。

### 1.6 回歸與保留
- 保留第十五階段：品牌頭像無圓框、intro 上方頭像＋卡片齊左＋垂直居中＋台詞全文逐字＋等 3.5 秒＋無「正在重看短劇」；第十四階段：六按鈕卡片＋對話框同時完整顯示零重疊、底部對話框四種手機視窗安全間距、Logo 不重疊、提示條不遮擋、卡片不被切、工程師終端機 icon、商店分類/場景切換/聊天歷史/設定列鍵盤/四面板（語言與確認流程依本階段新規格調整）；正式站 app 不改。

## 2. 修改範圍與技術
- 工人修改：`ui-stage1/src/app/page.tsx`、`globals.css`、`src/lib/bgm.ts`（可移除合成內容）；工人不得改／新增圖片音檔。專案監督者已準備素材：`ui-stage1/public/assets/elves/elf-head-{brand,intro}.webp`、`ui-stage1/public/assets/audio/relaxing-calm-loop.mp3`、`evidence/stage16-music-license.txt`，並新增 `scripts/stage16-ui-audit.mjs`、`scripts/stage16-make-compare.py`、證據與文件。
- 不得變更正式站 app、`reference/`、`projects/kukuwow/`；無外部請求（音檔本地同源）。技術棧 Next.js 16.5.3 + React 19.3.1 + TypeScript 5.5.4 + Tailwind 3.4.1。

## 3. 驗收標準（可程式化）
- `scripts/stage16-ui-audit.mjs` 本機與公開站各跑全部 PASS（`evidence/stage16-ui-audit.json`、`stage16-deploy-audit.json` pass=true）：
  1. **頭部圖**：brand-avatar src 含 `assets/elves/elf-head-brand.webp`、intro-head-img src 含 `assets/elves/elf-head-intro.webp`；asset sha256 相符；自然寬高 >0、可見、無圓框（radius 0px、border 0、bg transparent）；原素材 sha256 未變；來源與 intro 頭與卡片垂直居中誤差 ≤12px、文字 left、無「正在重看短劇」、等 3.5 秒。
  2. **確認對話框**：商店購買取消（餘額 1,280 不變、回饋無、按鈕仍購買）→ 確認（1,100、已購買 disabled、回饋含已購買／南瓜抱枕）；同商品不再觸發確認；餘額不足回饋；刪除取消（localStorage 聊天歷史維持、訊息不變）→ 確認（訊息 0、歷史空、回饋已清除）；confirm-dialog 與 chat-bar 零重疊且皆完整在視窗。
  3. **語言切換**：設定語言點擊→English、`<html lang=en>`、按鈕 Shop/Engineer/Settings、任務卡 Today、商店面板 Shop、聊天 placeholder 英文、localStorage lang=en、重整保留；再點回繁體中文/zh-Hant/商店；切換後面板無水平溢出。
  4. **聊天產生任務**：初始 badge 0；送一筆→badge 1、任務卡含「1 個任務」、任務面板含該標題與「待處理」；送第二筆→badge 2、面板含兩筆；重整後 badge 2 清單保留；刪除確認→badge 0、清單／面板回到「還沒有任務」。
  5. **曲庫音樂**：初始預設開啟（soundOn true/按鈕關閉聲音/data-music on/paused true/currentTime 0/audio src 含 relaxing-calm-loop.mp3/duration>5/readyState>=2）；首次真實 pointer 點 intro-done 後 500ms 內 paused=false、musicOn=true、status 播放中、currentTime>0.1 且 400ms 後增加 >0.2；sound 關（paused true、按鈕開啟聲音、data-music off、hint 已關閉）／開（paused false、按鈕關閉聲音、currentTime 再增、hint 已開啟）；音量 40/80% audio.volume≈0.40/0.80；重整後初始 paused true/按鈕關閉聲音 → 真實點聊天框後播放 currentTime 增；手機 390×844 同測；console/HTTP/外部請求 0；靜態檢查頁面含 `<audio`、音檔路徑與 sha256、`bgm.ts` 不含 `createOscillator`/`AudioContext` 合成、license 證據存在；寫入 `evidence/stage16-bgm-runtime.txt`（含 currentTime/duration/volume/paused 多次量測）。
  6. **回歸**：第十四／十五階段全部（intro 全文逐字等 3.5 秒、面板+對話框同時完整零重疊、底部對話框安全間距 320×568/360×640/390×844/412×915、Logo 八視窗零交集、提示條不遮擋、卡片不被切、工程師終端機 icon、商店場景聊天設定/四面板、console/HTTP/外部請求 0、版型量化門檻 compare 圖與位置範圍、Visual<16/20 退回）。
- 截圖：`stage16-{desktop,mobile,intro-desktop,intro-mobile,intro-360x640,brand-head-desktop,brand-head-mobile,replay-desktop,replay-mobile,confirm-buy-{desktop,mobile},confirm-delete-{desktop,mobile},language-en-{desktop,mobile},task-created-{desktop,mobile},panel-{help,shop,engineer,settings}-{desktop,mobile},mobile-{390x844,360x640,320x568},compare-{desktop,mobile}}.png`；公開站重拍 `stage16-deploy-*.png`。
- `npx tsc --noEmit`（root、ui-stage1）exit 0；`NEXT_PUBLIC_BASE_PATH=/ai-template/ui-stage1 npm run build` exit 0。
- 正式站未覆蓋：root HTTP 200、HTTP bytes 長度與部署前相等（前階段 25745 bytes，以部署前後相等為準）、特徵 shop-btn=1/panorama=7/top-btn=11/酷酷窩≥7 前後一致、不含 ui-stage1、差分正規化 build id/chunk 後相同；正式站 app 凍結 5b1fdda（fix(stage6)）`git diff 5b1fdda..HEAD -- src public package.json next.config.mjs` 為空；回滾基準 `cb558d8`；`evidence/stage16-official-unchanged.txt`。
- 獨立評分：工廠監督者 `openrouter/deepseek/deepseek-v4.1-flash`（不用 Qwen）規格 ≥95 PASS、驗收 ≥90 PASS、交付 ≥90 PASS；證據 `evidence/stage16-*-score-deepseek.json`。
- **開工前四項硬閘門**：`preflight_registry_check.py`／`supervisor_selection_check.py`／`supervisor_strength_check.py`／`supervisor_preference_check.py` 全 PASS 存 `evidence/stage16-preflight.txt`；`full_factory_gate.py` PASS、`run_all_gates.py` 11/11 PASS；registry 含 `USER_SUPERVISOR_OVERRIDE_NO_QWEN=1`。
- 免費先用完再付費：工人僅三指定免費模型（`evidence/stage16-worker-chain.json` fallbackModels 恰 3 個免費、無付費候選；`stage16-free-before-paid.txt` PASS 且 paid in chain=[]）；無付費工人；付費只給兩位監督者；嚴禁監督者兼任工人；三免費皆不可用時停止派工回報，不得用付費／名單外模型。工人煙霧判準：40 秒內回覆含 `SMOKE_OK 6*7=42`、cost 0、原始 JSON 留存。

## 4. 測試與稽核計畫
- 先 typecheck、build；本機 nohup 伺服器（僅內部稽核截圖用，PID／日誌 `/tmp/opencode/stage16-local.pid`、`/tmp/opencode/stage16-local.log`，不列入交付連結）；跑 `node scripts/stage16-ui-audit.mjs`；目視截圖；公開站重跑並重拍；弱掃／閘門同前；每階段 commit＋push main。

## 5. 部署（公開獨立路徑、不覆蓋正式站、不給本機網址）
- 公開預覽：**`https://shen-yang-tw.github.io/ai-template/ui-stage1/`**；正式站 `https://shen-yang-tw.github.io/ai-template/` 不得被覆蓋。
- 交付只提供公開預覽連結，不得以 `http://127.0.0.1` 或 `http://192.168.x.x` 作為交付連結；公開提醒：知道連結的人都能看，請勿輸入機密或個資。

## 6. 監督者、工人與花費
- 監督者（使用者指定，不用 Qwen）：工廠 `openrouter/deepseek/deepseek-v4.1-flash`（strong，付費；smoke `evidence/stage16-factory-smoke.json` 會話 `ses_d3719d9a3ffeDqyNLU0GSlZUWq`，cost US$0.0010432464）；專案 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費，本會話）。
- 工人白名單僅 `opencode/iceman-free`、`openrouter/z-ai/glm-5.3:free`、`opencode/hy4-flash-free`；三模型 smoke 皆存 `evidence/stage16-smoke-*.json`（iceman PASS cost0 `ses_d3719ce38ffeKvIenkvULKCS1i`、hy4 PASS cost0 `ses_d3719b945ffeEX4eML7elFdiz3`、glm-5.3:free PASS cost0 `ses_d3719a6b5ffe0SQSNFVt66UMgg`）；實際 UI 由白名單免費工人執行（`evidence/stage16-worker-ui.json`、`stage16-worker-model.txt`）；無付費工人。
- 花費證據 `evidence/stage16-cost-evidence.txt`：逐項列 DeepSeek V4.1 工廠監督 smoke／規格／驗收／交付 step_finish cost 與會話 ID、專案監督者本階段唯讀 SQLite 查詢成本、工人 smoke／實作 cost（0）；不得編造。

## 7. 交付物與回滾
- 公開預覽連結＋公開提醒；截圖（head assets、確認框、語言英文、聊天任務、intro、面板、手機、比較、公開站）。
- `README-DELIVERY-STAGE16-UI.md`、`HANDOVER-STATE.md` 第十六階段、`TDD.md` 第十六階段、`evidence/` 全套證據（preflight、factory smoke、smoke、worker、spec/acceptance/delivery 評分、成本、稽核、bgm runtime、music license、部署、正式站未覆蓋、全廠／總閘門、手機通知、旗標）。
- 回滾：開工前備份 `/tmp/opencode/backup-stage16/src`；基準 commit `cb558d8`；本階段 commit 可 `git revert`。
- 已知限制：背景音樂為 CC0 免費曲庫 MP3（非合成），以 Chrome headless 真實 pointer 點擊＋audio.currentTime/paused/volume 實測，無實機人耳／Edge 獨立二進位；語言切換為繁中↔英文兩語言全 UI；開場／商店／場景／聊天／設定為本地示範狀態（localStorage），無真實 API／扣款／語音；無實機手機（CDP 多視窗模擬＋公開站實拍）。
