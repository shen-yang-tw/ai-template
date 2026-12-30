# SDD-STAGE3 — 酷酷窩遊戲平台原型「第三階段修正」規格說明書

> 撰寫者：專案監督者（`openrouter/deepseek/deepseek-v4.1-flash-1214`）；承接第一、二階段已完成並上線之原型。本階段依使用者 12 項修正要求逐項落地，**每項都要有可重跑的自動測試、手機可開連結或截圖證據**；所有未達成項目必須在報告明確標示，不得含糊（尤其第 11 項嘴型與模組化）。

## 1. 需求與目標（逐項對應）
1. **小精靈對話真接通、能分辨聊天與任務**：底部同一對話框對小精靈說話時，先做意圖分類（`src/lib/intent.ts`）。「你是誰」「早安」「謝謝」「陪我聊聊」等一般聊天／身份問題→小精靈直接回答（不建立任務、不出現成品、不觸發任務選項卡）；已連結 OpenRouter 時一般聊天真的呼叫模型（以 CDP mock 實測），失敗才退回本機台詞；「你是誰」回答固定自我介紹。交代工作（「幫我整理…」「提醒我…」）才走原本任務流程（飛到正面複述→選項卡→工作→成品上架）。無法判斷時以白話選項卡問「想聊天還是交辦任務？」（`clarify` 時可用）。
2. **Demo 後小精靈自動隱藏、單一對話框＋呼叫小精靈按鈕**：短劇介紹結束（或跳過）後小精靈淡出隱藏；畫面最下方只留**唯一一個**訊息輸入框（`data-testid="input"`）與旁邊的「呼叫小精靈」按鈕（`data-testid="call-sprite-btn"`）。按呼叫後小精靈才飛到畫面中央放大、面對使用者說話（bubble）；使用者送訊息或呼叫時若小精靈隱藏會自動現身回應；**回覆／任務完成後 4 秒無新互動自動隱藏、呼叫後 8 秒無訊息自動隱藏**（可用 `?spriteHide=毫秒` 測試鉤縮短以加快驗證，正式預設 4000／8000ms）。**移除原本人物聊天面板與第二個輸入框**（`chat-input` 不再存在）；與人物／動物溝通全部用底部同一個對話框，透過「目前對話對象」切換（dock 上方顯示對象 chip：小精靈／小晨／小晴／小橘貓／旺財，可按 ✕ 切回小精靈）。
3. **小精靈平時偶爾出現、不擋主角**：預設隱藏；每 22–40 秒（`?ambient=N` 僅供測試縮短為 N 秒）才隨機短暫飛過場景上方／邊側 2.8 秒，做俏皮飛行與小小互動（不擋畫面中央、不停在主角正前方），結束立刻隱藏。小精靈素材正面朝前，不做水平翻轉（`data-facing="front"`，CSS 無 `scaleX(-1)`）。
4. **所有人物與動物互動皆有回應**：
   - 人物（一男一女）：點擊後**起身、轉正面對使用者**（CSS 3D 微轉＋上移放大＋緩動，`data-state="responding"`，2.5 秒後回到自然站姿）＋對話泡泡；底部對話框切為該人物（輸入後由人物回應：已連結 AI 用角色人格呼叫模型並標示「AI 回覆」，否則用符合時段／親密度／名字／關係的台詞）；人物卡片只有動作按鈕（看狀態／換衣服／一起做事，三者皆有 e2e 斷言可開可關且會生效），**沒有第二個輸入框**（e2e 斷言卡片內 `input,textarea` 數量為 0）。
   - 貓、狗：點擊有**動物叫聲**（Web Audio 程式合成喵／汪；由點擊手勢自動建立短促音效，不啟動背景音樂；觸發時 stage 設 `data-audio-event` 與遞增 `data-audio-event-seq`，`audio-event-log` 留最近 10 筆事件＋時間，e2e 以此驗證；使用者若未開背景音仍有短音效，若瀏覽器拒絕音訊則文字回應仍成立並記錄於音訊事件）＋文字泡泡；底部對話框切到貓／狗後輸入文字，回覆「動物叫聲描述＋文字」（如「喵～（蹭蹭你的手）你在叫我嗎？」）；不要求說人話。
   - 池塘魚與水中動物：庭院池塘有錦鯉 2 尾＋小烏龜（SVG/CSS 動畫）；「投小石子」按鈕（或點池塘）→ 水波紋、魚群受驚快速游開／小烏龜縮頭反應＋濺水聲＋文字（`data-testid="pond"`、`data-fish-reaction` 狀態與 `pond-message`）；「餵魚」→ 魚群聚集吃飼料＋開心泡泡。魚類反應必須在 DOM 與畫面可見（測試斷言狀態與截圖）。
   - 植物：點擊室內或庭院植物／菜圃 → 顯示**生長狀況卡片**（`data-testid="plant-card"`）：種類、目前階段（種子／發芽／花苞／開花）、已種天數、生長進度條、下次變化天數、最後澆水時間與「澆水」按鈕（澆水只顯示水滴與更新時間，不造假加速；成長依真實時間）。
5. **夜間不壓暗主場景**：移除全螢幕深色 overlay；`data-period='night'` 只用**窗戶區域冷色暮光＋窗框外星光**與**室內檯燈／串燈暖光暈（局部 radial glow）**表現夜晚；主場景、人物、寵物、按鈕保持原來亮度與可互動性。自動測試比較 `?clock=14` 與 `?clock=23` 截圖平均亮度差異 ≤ 12%，且 `.period-overlay`／`.style-overlay` 不含全螢幕深色背景（computed background 透明），並附兩張截圖。
6. **背景音效切背景自動停**：`AudioEngine` 新增 `pause()`／`resume()` 與狀態查詢；`document.visibilitychange`（`hidden`→暫停、可見且使用者原本開啟→恢復）＋`pagehide`/`pageshow` 皆處理；主畫面 `data-testid="audio-state"` 顯示 `off/paused/playing`；測試用 visibility override + 事件觸發與 AudioContext.state 實測暫停／恢復（並如實備註 headless 非實機切換）。**新增背景音效自動播起需先經使用者點「開啟聲音」**（維持瀏覽器政策）。
7. **開場人物一男一女**：預設客廳同時有一男（小晨，`character-male`）一女（小晴，`character-female`）兩個角色圖層，正面可見；不以單一男性場景當開場。
8. **五個場景＋庭院**：可切換 **客廳、臥室、廚房、浴室、庭院** 五場景（各自獨立背景圖與熱點）；庭院包含：
   - **花圃菜圃**：3 個種植槽，可播種（玫瑰／向日葵／薰衣草／番茄／香草，選項卡）、澆水；成長階段依 `Date.now() - plantedAt` 真實天數（<1 天種子、1–2.99 天發芽、3–4.99 天花苞、≥5 天開花），重新打開仍同步；`?gardenDay=N` 只供測試／截圖覆寫顯示，不改寫真實資料；播種後重載／隔日再開自動長大；附種子／發芽／開花實拍截圖。
   - **池塘**：養錦鯉與小烏龜，投石／餵魚有反應（見第 4 項）。
   - **涼亭喝茶**：點涼亭／「喝茶」按鈕有茶具熱氣動畫、文字回應與親密度 +1（`data-testid="pavilion"`）。
   - **節日活動跟隨真實時間**：`src/lib/festival.ts` 以瀏覽器內建 `Intl` 農曆換算（含 fallback 表）判斷：中秋節（農曆 8/15）→ 庭院烤肉、春節（1/1）→ 團圓紅包、元宵（1/15）→ 湯圓燈謎、端午（5/5）→ 包粽子、七夕（7/7）→ 祈願、聖誕（12/25）→ 聖誕交換禮物、元旦（1/1）→ 新年許願；庭院顯示節日旗幟與活動按鈕，點擊有對應文字／動畫（`data-testid="festival-banner"`、`festival-activity-btn`、`festival-message`）；`?date=YYYY-MM-DD` 僅供測試鎖定日期。單元測試覆蓋 7 節日與平日；e2e 以中秋（2026-09-25）與聖誕（2026-12-25）實測截圖。
9. **場景左右滑動與 360 度旋轉觀看（非真 3D）**：
   - 場景切換列（頂部/底部橫向可滑動）左右切換 5 場景與左右箭頭按鈕（`data-testid="scene-rail"`、`scene-prev`、`scene-next`、各 `scene-btn-*`），手機可拖動；`data-scene` 同步。
   - 場景背景以 4 片鏡像接續寬景（normal／mirror／normal／mirror）做**無縫 360° 水平旋轉**：在背景拖曳（pointer/touch）角度 0–360° 連續循環，`data-view-angle` 與 transform 同步更新、使用 `translate3d` GPU 合成；桌面與手機皆可拖曳；不遮擋互動圖層。不宣稱真 3D，全景接縫以鏡像連續處理，轉到 180° 為鏡像視角（文件明列此為非真 3D 近似）。
   - 手機流暢度：拖曳中只更新 transform；場景圖壓縮 ≤ 300KB／張；與既有 FPS 量測一併量測（≥50fps）。
10. **語言自動偵測實測**：不改偵測邏輯（首次依 `navigator.language`：zh 開頭→繁中，其餘→英文；記住使用者口語切換）。新增 `scripts/lang-e2e.mjs`：以 Chrome `--lang=zh-TW` 與 `--lang=en-US` 各自全新設定檔開啟頁面（清除 localStorage），截圖 `screenshots/lang-zh-390x844.png`、`screenshots/lang-en-390x844.png`，並斷言 `navigator.language`、輸入框 placeholder、場景名稱、按鈕文字確為對應語言，輸出 `evidence/lang-check.txt`；在地化與部署站各測一次。不用「只寫了程式」當證據。
11. **如實回報嘴型與模組化**：
   - **嘴型：本階段未實作嘴唇同步**（人物與小精靈都是單張去背圖，不會動嘴）；說話回饋是「小精靈飛到中央放大＋點頭／彈跳＋對話泡泡」、「人物起身轉正面＋放大＋對話泡泡」、「貓狗叫聲＋文字」。`evidence/mouth-modularization-audit.txt` 以檔案／DOM/CSS 檢查證明無嘴型動畫圖層與程式，報告明確寫「不會動，未做到」。
   - **模組化：部分模組化**。純邏輯已拆為 `src/lib/`（life、dlp、openrouter、storage、audio、i18n、intent、festival、garden、pets、characters、scenes），場景互動 UI 另拆 `src/components/GameWorld.tsx`、Service Worker 註冊 `ServiceWorkerRegister.tsx`；但主要控制器 `KukuwowHome.tsx` 仍集中任務／控制卡／模型卡／個人化／AI 帳號／對話框狀態（大型元件），**尚未完整拆成場景／角色／任務各自獨立元件**，報告如實揭露並列後續。
12. **報告與 CI/CD**：更新 `README-DELIVERY.md`（12 項逐條證據、完整模型版本清單、獨立評分、手機可開連結、公開連結提醒）、`HANDOVER-STATE.md`、`TDD.md`；推送 main 由 `.github/workflows/deploy-pages.yml` 自動建置更新 GitHub Pages 並線上實測。

## 2. 模組化設計與檔案邊界
| 模組 | 檔案 | 職責 | 介面 |
| --- | --- | --- | --- |
| 意圖分類 | `src/lib/intent.ts` | 分辨聊天／工作任務 | `classifyIntent(text): 'chat' \| 'task'`、`isIdentityQuestion(text)`、`isClarifyWorthy(text)` |
| 節日 | `src/lib/festival.ts` | 農曆／公曆節日判斷與活動 | `getLunarMonthDay(date)`、`getFestival(date)` |
| 庭院種植 | `src/lib/garden.ts` | 播種、真實時間生長階段、澆水、測試鉤 | `SEED_KINDS`、`getPlantStage(elapsedDays)`、`effectiveElapsedDays(...)`、`getGardenOverride(search)` |
| 角色／寵物回應 | `src/lib/characters.ts`、`src/lib/pets.ts` | 時段與親密度台詞、寵物文字＋叫聲種類 | `characterLine(...)`、`petReply(pet,text,lang)`、`petSoundKind(pet)` |
| 場景資料 | `src/lib/scenes.ts` | 5 場景背景與熱點座標、名稱 key | `SCENES`、`SCENE_IDS` |
| 場景互動 UI | `src/components/GameWorld.tsx` | 360 旋轉背景、人物／寵物／植物／池塘／涼亭／節日渲染與拖曳事件 | props：scene、period、festival、garden plots、characters、pets、activeTarget、callbacks |
| 主控制器 | `src/components/KukuwowHome.tsx` | 任務、控制卡、模型卡、AI 帳號、個人化、對話路由、音效可視性、PWA、隱私 | 保留既有 state／流程並整合 GameWorld |
| 音效 | `src/lib/audio.ts` | 新增 pause/resume/state、meow/bark/splash/tea 合成音效 | `enable/disable/pause/resume/isPlaying/meow/bark/splash` |
| 素材 | `assets-src/stage3/*` → `public/assets/stage3/*.webp` | 5 場景背景、男女角色、貓狗去背圖 | `scripts/prepare_assets.py` 壓縮與 chroma-key（純綠去背、清邊、最大主體） |

## 3. 使用介面與視覺
- 延續水彩動漫混合風；新場景依參考圖 06 與既有房間圖生成，16:9、完整室內視角非等距剖面。
- 角色與寵物去背 PNG/WebP 圖層（純綠底生成→chroma-key→邊緣柔化），人物正面站姿；庭院加 SVG 錦鯉與小烏龜（風格色調一致、低成本動畫）。
- 底部 dock：麥克風按鈕、唯一訊息輸入框、「呼叫小精靈」按鈕（錄音圖示旁一顆明顯按鈕，含手機 44px 觸控）與送出按鈕；dock 上方顯示目前對話對象 chip（可切回小精靈）。
- 場景列：5 個場景按鈕置於頂部列下方（橫向可滑），左右箭頭在場景列兩側；庭院節日旗幟置於場景右上角；種植槽、池塘、涼亭有明確熱點標籤與按鈕。
- 夜幕：窗戶區域加暮色／星光細節、室內燈具加暖光暈；不加全螢幕深色遮罩；所有按鈕與文字保持高對比。

## 4. 隱私與安全
- 維持 T1；無平台後端；OpenRouter 直連僅在使用者主動連結後；金鑰只存本機 origin localStorage、不入匯出／日誌／DOM；DLP Fail-Closed 不變。
- 新增音效（meow/bark/splash/tea）全部 Web Audio 程式合成，無外部音檔；不新增外部網域。
- 新模組可信輸入：使用者文字以 React 文字節點顯示（無 innerHTML）；新測試 fixture 同樣避免真金鑰樣式字面；CSP 維持雙軌（connect-src 僅 self 與 openrouter.ai）。
- 新增 localStorage：`kw_scene_v1`（目前場景）、`kw_garden_v1`（種植槽）；對話對象 `activeTarget` 只存記憶體、重新載入預設回小精靈（不持久化），沿用既有 `kw_*` 鍵；匯出/刪除涵蓋新鍵（`kw_` 前綴自動清）。

## 5. 效能預算與量測
- 5 場景圖每張 ≤300KB（WebP 1600×900 壓縮）；角色圖 ≤120KB、寵物圖 ≤80KB；初始只載入目前場景背景，其餘按需載入（scene 切換後快取）。
- 既有門檻維持：4G 等效首屏（冷啟動、繞過 SW 快取）≤3000ms、FPS ≥50、respond ≤4000ms、單次 DOM 檢查無裁切／溢出／遮擋；新增 360 拖曳只改 transform（`translate3d` + `will-change`），並在手機視窗量測拖曳時 FPS ≥45（一般飛行段維持 ≥50）。
- 新 e2e 含效能量測，輸出 `evidence/perf.json`、`evidence/stage3-flow-test.txt`。

## 6. 驗收標準（逐項證據，缺一退回）
1. **意圖**：e2e（免 AI）輸入「你是誰」→ 小精靈直接回答自我介紹、未新增任務、成品架 0 件、未出現選項卡；輸入「幫我整理昨天的檔案」→ 正常任務流程完成成品 +1；單元測試 `intent.test.ts` 覆蓋 20+ 句。已連結＋CDP mock OpenRouter 時輸入一般聊天（例如「今天有點累」）→ 真的呼叫 `/chat/completions`、回覆顯示 AI 文字與「AI 回覆」標示、不產生成品。
2. **小精靈隱藏與單一輸入**：語音輸入（mic 按鈕）result 同樣送進 `handleSubmitText` 做同一套 intent 分流；小精靈回覆／任務完成後 4 秒無新互動自動隱藏、呼叫後 8 秒無訊息自動隱藏（`?spriteHide=毫秒` 供測試；e2e 以 `?spriteHide=600` 實測「出現→回答→隱藏」；預設 4000／8000ms）。demo 結束／跳過後 `sprite[data-visible="false"]`、畫面只有 1 個訊息 `<input data-testid="input">`、`chat-input` 不存在、`call-sprite-btn` 存在於 dock；按呼叫 → 小精靈飛到中央 `data-visible="true"`、`data-phase="respond"`、bubble 邀請；底部送出訊息→小精靈回答；與人物／寵物互動時仍只有同一輸入框（`document.querySelectorAll('input,textarea').length` 於主畫面層級僅 1 個，modal 開啟時才多設定欄位，並以 `data-testid="input"` 唯一性與 DOM 快照佐證）。
3. **偶爾出現**：`?ambient=2` 下等 2.5 秒內出現一次 `data-ambient="true"`、3 秒內消失回到 `data-visible="false"`；位置不進入中央 30% 安全框（rect 斷言）；`data-facing="front"`；無 `scaleX(-1)` computed style；截圖 ambient 狀態。
4. **互動**：人物點擊→`data-state="responding"`＋transform 改變＋bubble＋底部對象切換；人物卡片 `input,textarea` 數為 0，且看狀態／換衣服／一起做事三顆按鈕皆有 e2e 點擊結果；貓點擊→`data-audio-event="meow"`（sound-on/off 皆觸發短音效）＋文字；狗→`bark`；底部輸入對貓說話→回覆含喵字樣；植物點擊→`plant-card` 顯示階段／天數；池塘投石→`data-fish-reaction="startled"`＋波紋＋訊息；餵魚→魚群聚集；涼亭喝茶→泡泡訊息與親密度增加。
5. **夜間**：`?clock=23` 截圖與 `?clock=14` 截圖平均亮度差 ≤12%（Python/JS 實算寫入 `evidence/night-brightness.txt`）；`.period-overlay` computed background 透明（無深色全螢幕）；DOM 檢查夜晚時人物、dock、植物按鈕皆可見可點。
6. **音效自動停**：開啟聲音→`audio-state="playing"`；dispatch `visibilitychange`（hidden）＋`pagehide` 都→`paused`、AudioContext.state 非 running；恢復可見／pageshow→`playing`；`data-testid="audio-state"` 證據；headless 限制註明。
7. **一男一女**：預設客廳 `character-male` 與 `character-female` 同時存在且 rect 在視窗內可點；截圖 `desktop-living-two-characters.png`／手機版。
8. **五場景與庭院**：依序切換客廳／臥室／廚房／浴室／庭院，`data-scene` 與背景圖 200／loaded；庭院播種（選一種種子卡）→`kw_garden_v1` 有資料；`?gardenDay=0` 種子、`?gardenDay=2` 發芽、`?gardenDay=6` 開花（重新載入後階段變化）＋澆水更新；植物卡顯示階段；魚、烏龜存在且有反應；涼亭喝茶；中秋 `?date=2026-09-25` 顯示「中秋節」＋烤肉活動可點且有訊息；聖誕 `?date=2026-12-25` 顯示聖誕活動；平日 `?date=2026-12-30` 無節日旗幟；截圖 5 場景＋節日活動＋花園階段。
9. **滑動與 360°**：場景列左右切換 5 場景；pointer/touch 拖曳背景→`data-view-angle` 由 0 變成非 0（且能跨 180°／續轉），`.scene-rotator` transform 改變；角度可回到 360°（正規化 0°）循環；手機拖曳 FPS ≥45；截圖 `desktop-courtyard-rotated.png`／手機 `mobile-390x844-rotated.png`；`scripts/seam-check.py` 以 headless 截圖實測角度 0°/90°/180°/270°/359°：無空白黑邊（邊緣平均亮度 > 門檻）、359° 與 0° 畫面相似度 ≥95%（像素差小，證明循環接續無縫）。
10. **語言實測**：`scripts/lang-e2e.mjs` 以 `--lang=zh-TW` 與 `--lang=en-US` 全新設定檔開頁，`navigator.language`、placeholder、場景按鈕、呼叫小精靈按鈕文字符合；截圖 `lang-zh-390x844.png`、`lang-en-390x844.png`；`evidence/lang-check.txt` 含比較表。
11. **嘴型與模組化**：`evidence/mouth-modularization-audit.txt`（檔案清單、DOM 無嘴型圖層、CSS 無 mouth/lip 動畫、每角色僅 1 張圖、KukuwowHome 行數與 lib 模組列表）；報告明列「不會動嘴／部分模組化」。
12. **報告／CI-CD**：README-DELIVERY 更新含 12 項證據索引、完整模型版本（工廠監督者 Qwen、專案監督者 DeepSeek、各工人 `opencode/deepseek-v4.1-flash-free` 會話）、獨立評分結果、手機可開連結；推送 main 自動部署成功且 `curl`/headless 實測部署站新功能；`full_factory_gate.py`、`hardgate_check.py`、`run_all_gates.py` 全 PASS；手機通知實送。

## 7. 測試策略與工具
- 單元測試（`node --test scripts/unit/*.test.ts`）新增 `intent.test.ts`、`festival.test.ts`、`garden.test.ts`、`pets.test.ts`（既有 life/dlp 維持）。
- e2e 擴充 `scripts/e2e.mjs`（或新增 `scripts/e2e-stage3.mjs` 並保留既有回歸；建議整合單一入口確保 80+ 項全 PASS）：涵蓋以上 1–9、12 的自動斷言與截圖（桌機 1440×900、手機 390×844）。
- 語言 `scripts/lang-e2e.mjs`；夜景亮度 `scripts/brightness-check.py`；嘴型／模組化 `scripts/mouth-modularization-audit.mjs`（或 shell）輸出證據。
- 獨立評分：工廠監督者 `openrouter/qwen/qwen3.8-flash` 規格 ≥95、驗收 ≥93（L2）、交付 ≥93；未達標依退回分類修正複評。
- 重試上限：SDD 修正最多 2 次；測試修正最多 3 輪；未達標由專案監督者親自修正並由工廠監督者複核。

## 8. 部署與封裝
- 沿用 GitHub Pages（`https://shen-yang-tw.github.io/ai-template/`）與 `.github/workflows/deploy-pages.yml`；推送 main 自動 `npm ci` → `tsc --noEmit` → `npm run build`（`NEXT_PUBLIC_BASE_PATH=/ai-template`）→ 上傳 `out/`。
- 本機預覽沿用 `setsid nohup python3 projects/kukuwow-prototype-20261230/scripts/serve.py 8931 0.0.0.0`（PID 記錄於交付報告）；新素材放 `public/assets/stage3/` 自動進部署包；Service Worker 版本更新以快取新場景圖。
- 所有新素材壓縮至預算內；不新增外部網域；CSP 維持 `connect-src 'self' https://openrouter.ai`。

## 9. 預設值與差異（直接採用、不詢問）
- 新增 5 場景背景以 AI 圖像生成（延續參考圖 06 水彩動漫風）；人物男女各一份正面站立去背圖；點擊「起身面向」以 2D 動畫（上移＋微轉正面＋放大）呈現，**不是真 3D 動畫骨架**；嘴巴不會動（第 11 項如實回報）。
- 360° 旋轉以鏡像接續寬景平移近似（非真 3D 全景球），180° 為鏡像視角；場景左右滑動以場景列／箭頭切換。
- 花圃成長依裝置真實日期天數；`?gardenDay=N`、`?date=YYYY-MM-DD`、`?clock=HH`、`?day=N`、`?ambient=N` 僅供測試與截圖，不影響正常使用者資料；正常操作下資料存本機 localStorage。
- 寵物文字回覆以本機台詞（貓／狗叫聲描述）為主；已連結 AI 時人物聊天走真實 OpenRouter，寵物仍以本機動物語言回覆（避免浪費額度且符合「不必說人話」）。
- 節日活動範圍：中秋烤肉、春節團圓紅包、元宵湯圓、端午粽子、七夕祈願、聖誕交換禮物、元旦許願；未列其他節日視為平日。
- 背景音效維持預設關閉需點擊開啟；頁面隱藏自動暫停、恢復續播；小精靈 ambient 間隔預設 22–40 秒。
- 全部新文案繁中＋英文；台灣用語；隱私 T1；免費優先模型。
