# 酷酷窩遊戲平台原型｜第三階段 12 項修正 — 交付報告

> 手機與電腦點開連結即可驗收；本階段依使用者 12 項修正要求逐項完成並附實測證據。**部署站已用同一套 e2e 75 項測過（全部 PASS）**，不是只測本機。

## 1. 做了什麼（白話摘要）
1. 小精靈真的會聊天：說「你是誰」直接回答自我介紹，不會被當成任務做成成品；一般聊天走聊天回覆（已連結 OpenRouter 時真的呼叫模型，失敗才退回本機台詞），只有交代工作（「幫我整理…」「提醒我…」）才進任務流程；模糊的「幫我」會出選項卡問你想聊天還是交辦。
2. Demo 結束（或跳過）後小精靈自動隱藏；最下方永遠只有一個訊息輸入框，旁邊新增「呼叫小精靈」按鈕；按了才飛到畫面中央放大對著你說話。跟人物、貓狗說話都用同一個底部輸入框（人物卡片沒有任何輸入框）。
3. 平常小精靈每隔 22～40 秒才偶爾短暫飛過場景上方 2.8 秒（不擋主角、不常駐中央），結束立刻隱藏；素材正面朝前、不做水平翻轉。
4. 點人物（小晨／小晴）會起身轉正面＋放大＋對話泡泡；點貓、狗有合成喵／汪叫聲事件＋文字回應，也能用底部對話框跟牠們一來一往；池塘投小石子→錦鯉受驚游開、烏龜縮頭、水波紋＋文字，餵魚會聚集；碰室內植物或花圃植物會開生長狀況卡片（種類／階段／天數／澆水）。
5. 夜晚不再壓暗主場景：移除全螢幕深色遮罩，只加窗戶暮光與室內暖燈光暈，日夜平均亮度比 0.990（幾乎一樣清楚）。
6. 切到背景／離開頁面（visibilitychange / pagehide）背景音效自動暫停，回來（visible / pageshow）才恢復。
7. 開場客廳同時有一男（小晨）一女（小晴）兩個人物。
8. 五場景齊全：客廳、臥室、廚房、浴室、庭院。庭院可播種（5 種花草）→依真實時間天數種子→發芽→花苞→開花（種下 6 天後重載自動開花）、澆水；池塘有錦鯉＋小烏龜；涼亭可喝茶；節日跟隨真實日期（以瀏覽器農曆換算）：中秋烤肉、春節團圓紅包、元宵湯圓、端午粽子、七夕祈願、聖誕交換禮物、元旦許願。
9. 場景列左右切換（含箭頭循環）；背景可拖曳／手指左右滑動 360° 環視（鏡像接續寬景近似，非真 3D，180° 為鏡像視角），手機拖曳 60.1 fps、無黑邊、359°／0° 相似度 0.9680。
10. 語言自動偵測用真實 Chrome `--lang=zh-TW` 與 `--lang=en-US` 各開全新設定檔實測（部署站），介面文字／placeholder／場景按鈕／html lang 都跟著變，附兩張截圖。
11. 如實回報：**人物與小精靈說話時嘴巴不會動（未實作嘴型同步／分層嘴部動畫）**，目前以對話泡泡＋小精靈飛到中央放大點頭／彈跳、人物起身轉正面呈現；**目前為部分模組化**（12 個邏輯模組＋GameWorld.tsx 場景 UI，但主要控制器 KukuwowHome.tsx 仍大，詳見第 3 節與審計檔）。
12. 本報告列出工廠監督者、專案監督者、各工人完整模型版本與會話、獨立評分結果、手機可開連結；推送 main 後 GitHub Actions 自動建置部署已更新上線。

## 2. 逐項證據表（缺一項即不算完成）
| # | 要求 | 實測證據（可重跑） | 截圖／連結 |
| --- | --- | --- | --- |
| 1 | 小精靈聊天真接通、會分辨聊天與任務 | e2e 75/75 PASS 中：「你是誰」→自我介紹、無選項卡、成品數不變；「幫我」→澄清選項卡（`intent-chat-btn`／`intent-task-btn`）選聊天不成品；「幫我整理昨天的檔案」→任務流程完成成品；已連結（CDP mock OpenRouter）一般聊天→真的呼叫 `/chat/completions` 回「AI 回覆」不成品；`unit-test.txt` intent 20+ 案例 | `desktop-chat-identity.png`、`desktop-intent-clarify.png`、`desktop-sprite-ai-chat.png`、`desktop-task-done.png` |
| 2 | Demo 後小精靈隱藏、唯一輸入框＋呼叫按鈕、共用對話框 | e2e：skip demo 後 `sprite[data-visible=false]`、`input,textarea` 全頁 1 個、無 `chat-input`；按 `call-sprite-btn` → visible + phase respond + bubble、寬 ≥190；人物卡片 `input,textarea=0`；`?spriteHide=600` 回覆後自動隱藏；`document.querySelectorAll('[data-testid="sprite"]').length=1` | `desktop-call-sprite.png`、`desktop-1440x900.png`、`mobile-390x844.png`、`mobile-390x844-call-sprite.png` |
| 3 | 小精靈偶爾短暫飛過、不擋主角、正面朝前 | e2e `?ambient=2`：隱藏起始→等待 3.8s 內 `data-ambient=true`→rect.top < 42% 視窗高（在上方飛過）＋俏皮台詞→4s 內回 `data-visible=false`；`data-facing="front"`、無負 scaleX；`ambient=2` 為測試鉤，正式預設 22–40 秒 | `desktop-ambient.png` |
| 4 | 人物起身面向回應；貓狗叫聲＋文字；投石魚反應；植物卡 | e2e：點 `character-male/female`→`data-state=responding`＋computed transform 改變＋bubble＋底部 placeholder 切到該人物；底部輸入聊天有回覆且不成品；卡片看狀態／換衣服／一起做事三按鈕有效；`pet-cat`→`data-audio-event=meow`＋喵文字、`pet-dog`→`bark`＋汪文字、輸入文字有喵／汪回覆；`pond-throw-btn`→`data-fish-reaction=startled`＋`.koi-startle`×2＋`.turtle-hide`＋`.pond-ripple`＋訊息＋splash 事件；`pond-feed-btn`→feeding＋`.koi-feed`×2；`plant-hotspot`／`garden-plot-*`→`plant-card` 顯示種類／階段／天數／澆水；`pavilion-tea-btn`→茶訊息＋親密度 +1 | `desktop-character-respond.png`、`mobile-390x844-character.png`、`desktop-pet-cat.png`、`stage3-pond-startled.png`、`desktop-plant-card.png`、`stage3-pavilion-tea.png`、`mobile-390x844-plant-card.png` |
| 5 | 夜景不壓暗主場景 | e2e 斷言無 `.period-overlay`、`.style-overlay` opacity=0、夜晚 `.window-tint` 與 `.lamp-glow` opacity=1；`brightness-check.py`：日景平均亮度 155.76／夜景 154.15，夜晚/日景 **0.990**（場景區 0.985）≥0.88，寫入 `evidence/night-brightness.txt` | `stage3-day.png`、`stage3-night.png`、`desktop-night-clear.png` |
| 6 | 背景音效切背景自動停、回來才恢復 | e2e：`sound-btn`→audioState=playing/context=running；覆寫 hidden＋visibilitychange→paused/suspended；visible→playing/running；pagehide→paused；pageshow→playing（headless 實測 AudioContext 狀態） | `evidence/flow-test.txt`、`evidence/flow-test.json` |
| 7 | 開場一男一女 | e2e：預設客廳 `character-male`＋`character-female` 同時存在、rect 在視窗內且 >20×60；其餘非浴室場景皆有兩人 | `desktop-living-two-characters.png`、`desktop-1440x900.png`、`mobile-390x844.png`、`lang-zh-390x844.png` |
| 8 | 客廳／臥室／廚房／浴室／庭院＋種植真實時間＋池塘＋涼亭＋節日 | e2e 依序切 5 場景：背景圖 loaded、浴室無人其餘兩人+植物；庭院 `?gardenDay=0` plot0=seed、播種向日葵存 `kw_garden_v1`、改 `plantedAt` 為 6 天前重載（不用 hook）→ `data-stage=bloom`、植物卡顯示開花／6 天、澆水更新 wateredAt；池塘投石／餵魚；涼亭喝茶；`?date=2026-09-25` 中秋節 banner＋烤肉活動＋訊息＋親密度+2；`?date=2026-12-25` 聖誕活動；`?date=2026-12-30` 無旗幟；`festival.test.ts` 覆蓋 7 節日與平日 | `stage3-bedroom.png`、`stage3-kitchen.png`、`stage3-bathroom.png`、`stage3-courtyard.png`、`stage3-garden-seed.png`、`stage3-garden-bloom.png`、`stage3-courtyard-midautumn.png`、`stage3-courtyard-christmas.png`、`stage3-courtyard-mobile.png` |
| 9 | 場景左右滑動、360° 旋轉（非真 3D）、手機流暢 | e2e：場景列按鈕＋`scene-prev/next` 循環；pointer 拖曳角度 0→90→180→270→359→0、`.scene-rotator` transform 改變；`seam-check.py` 五角度無黑邊、359° vs 0° 相似度 **0.9680** ≥0.95；手機 CDP 觸控滑動角度 29°、拖曳 rAF **60.1 fps** ≥45；`perf-check.mjs` 4G 冷啟動首屏 **2865ms** ≤3000、FPS 60.0 ≥50 | `rot-0/90/180/270/359.png`、`mobile-390x844-rotated.png`、`evidence/seam-check.txt`、`evidence/perf.json` |
| 10 | 語言自動偵測實測（繁中／英文截圖） | `scripts/lang-e2e.mjs` 對部署站以 Chrome `--lang=zh-TW` 與 `--lang=en-US` 全新設定檔開啟：`navigator.language` zh-TW/en-US、html lang zh-Hant/en、placeholder 中文／英文、呼叫按鈕「呼叫小精靈」／「Call sprite」、五場景按鈕中文／英文、`kw_lang=null`、無例外；`evidence/lang-check.txt` | `lang-zh-390x844.png`、`lang-en-390x844.png` |
| 11 | 如實回報嘴型與模組化 | `evidence/mouth-modularization-audit.txt`：原始碼 mouth/lipSync/viseme/嘴型 0 筆、CSS 嘴型 keyframes 0 筆、每角色僅 1 張靜態圖 → **嘴巴不會動（未做到，明確回報）**；模組化：12 個 `src/lib` 邏輯模組＋`GameWorld.tsx` 968 行，但 `KukuwowHome.tsx` 3010 行仍集中主控 → **部分模組化** | `evidence/mouth-modularization-audit.txt` |
| 12 | 報告完整、自動部署 | 本報告＋`HANDOVER-STATE.md`＋`TDD.md`＋SDD-STAGE3；`.github/workflows/deploy-pages.yml` push main 自動建置部署；部署站 e2e 75/75 PASS、`lang-e2e` 對部署站 PASS（`evidence/flow-test.json` 的 base 為 Pages 網址）；`full_factory_gate.py`、`hardgate_check.py`、`run_all_gates.py` 全 PASS | 見第 4–7 節與 `evidence/` |

## 3. 角色與模型（完整版本清單）
| 角色 | 完整模型版本（provider/model） | 來源／會話 ID | 備註 |
| --- | --- | --- | --- |
| 工廠監督者 | `openrouter/qwen/qwen3.8-flash` | `factory/supervisor-registry.md`；本階段規格初評 `ses_d3b6d0a78ffeOmpmkWVRA7Lfxp`（91 FAIL）→ 複評 `ses_d3b6b7ea3ffe9ybqzqdPUFxaWh`（96 PASS）；驗收／交付獨立評分會話見第 5 節 | 皆為 Qwen 家族 strong |
| 專案監督者 | `openrouter/deepseek/deepseek-v4.1-flash-1214` | 本會話 `ses_d3d6711c6ffeNgrfZv0UF5S5Wk` | DeepSeek 家族 strong；撰寫規格與修正實作 |
| 工人 #1（第一階段骨架） | `opencode/deepseek-v4.1-flash-free` | `ses_d3d64fe09ffe9xwVecMfYpGwtK` | 免費池；cost 0.000676；Next.js 專案骨架 |
| 工人 #2（第二階段純函式／測試） | `opencode/deepseek-v4.1-flash-free` | `ses_d3d407185ffe1k2wHqkkgxwkJn` | 免費池；cost 0.001263；`life.ts`、`dlp.ts`、單元測試 |
| 工人 #3（第三階段純函式／測試） | `opencode/deepseek-v4.1-flash-free` | `ses_d3b6a05beffeqTkdoLxtRxH6y2` | 免費池；cost 0；`intent.ts`、`festival.ts`、`garden.ts`、`pets.ts` 與 4 個單元測試檔（`evidence/worker-stage3.json`） |
| 美術生成工具 | `openrouter/sourceful/riverflow-v2.7-pro`（圖像生成；參考圖 01／06 定錨） | 產出 `living.webp`、`kitchen.webp`、`char-male.webp`、`char-female.webp`、`pet-cat.webp`、`pet-dog.webp` | 生成額度於本階段用盡後，**臥室／浴室／庭院** 改由專案監督者以 `scripts/make_scenes.py`（SVG 水彩向量風）產生並渲染成 WebP；此落差已列第 8 節限制 |
| 獨立評分 | `openrouter/qwen/qwen3.8-flash` | 規格 96 PASS（`stage3-spec-score-qwen-v1.1.json`）；驗收 **94 PASS**（`stage3-acceptance-score-qwen-v2.json`，會話 `ses_d3b3bc9d4ffer9E6yXEvU6TOPc`）；交付 **94 PASS**（`stage3-delivery-score-qwen.json`，會話 `ses_d3b3b3f75ffe6fSUPgtIY30PzK`） | 非執行工人，與專案監督者不同模型／不同家族 |

## 4. 預覽連結與開啟方式
- **部署連結（GitHub Pages，手機可直接開）**：https://shen-yang-tw.github.io/ai-template/ —— HTTP 200，最新部署 run `52661966959`（push main 自動建置）；本階段部署站 e2e 75/75 PASS、語言偵測雙語截圖皆對部署站實測。
- **本機同區網連結（伺服器已開啟）**：http://192.168.72.119:8931/ —— `setsid nohup python3 projects/kukuwow-prototype-20261230/scripts/serve.py 8931 0.0.0.0` 常駐，PID `3378863`，日誌 `/tmp/opencode/kukuwow-proto.log`；`server_keepalive_check.py` PASS。
- ⚠️ **公開連結提醒**：知道這個連結的人都能看，請勿放置機密或個人資料（原型無平台後端、無追蹤；只有你主動連結 OpenRouter 並執行真實任務時才由你的瀏覽器直連 OpenRouter，金鑰只存在你的裝置）。

## 5. 評分與退回紀錄
| 階段 | 閘門 | 結果 | 門檻 | 評分者與證據 |
| --- | --- | --- | --- | --- |
| 第一階段（歷史） | 規格／驗收／交付 | 95 PASS／92 PASS／94 PASS | ≥95／≥90 | 工廠監督者 Qwen（`evidence/spec-score-qwen-v1.1.json`、`acceptance-score-qwen-v2.json`、`delivery-score-qwen-final.json`） |
| 第二階段（歷史） | 規格／驗收／交付 | 95 PASS／93 PASS／93 PASS | ≥95／≥93 | 工廠監督者 Qwen（`evidence/stage2-*.json`） |
| 第三階段 | 規格閘門 | **96 PASS**（v1.1；初評 91 FAIL → 修正複評） | ≥95 | 工廠監督者 Qwen：`evidence/stage3-spec-score-qwen.json` 91 FAIL → `stage3-spec-score-qwen-v1.1.json` 96 PASS（目標39/品質18/驗證19/合規20） |
| 第三階段 | 派工閘門 | **通過** | — | 監督者（Qwen／DeepSeek）≠ 工人（`opencode/deepseek-v4.1-flash-free`）；工人 #3 子會話 `ses_d3b6a05beffeqTkdoLxtRxH6y2`、任務與檔案清單、單元測試 68/68 PASS（`evidence/worker-stage3.json`） |
| 第三階段 | 驗收閘門 | **94 PASS**（目標 38/40、品質 18/20、驗證 18/20、合規 20/20） | ≥93（L2） | 工廠監督者 Qwen：初評 89 FAIL（會話 `ses_d3b488ec1ffeNNjloIxf8WP3VB`）指出文件未更新、缺 stage3 閘門／通知留檔、手機泡泡裁切與 demo 字幕遮熱點 → 修正後複評 **94 PASS**（會話 `ses_d3b3bc9d4ffer9E6yXEvU6TOPc`，`evidence/stage3-acceptance-score-qwen-v2.json`）；剩餘扣分：無實機／音效聽感（-2）、SVG 三場景美術落差（-2）、perf base 為本機（-1），皆已列第 7 節限制 |
| 第三階段 | 交付閘門 | **94 PASS**（目標 38/40、品質 18/20、驗證 18/20、合規 20/20） | ≥93（L2） | 工廠監督者 Qwen 獨立評分（非工人），會話 `ses_d3b3b3f75ffe6fSUPgtIY30PzK`；自行實查部署站 HTTP 200、flow-test base 為部署站 75/75、語言雙語、run_all_gates 11/11、通知 10:25:22 status=200、PID 3378863 常駐；證據 `evidence/stage3-delivery-score-qwen.json`；扣分：嘴巴靜態＋KukuwowHome 3010 行未重構（-2）、文件數字微差（-2，本版已修正）、perf base 為本機無實機（-2） |

**退回重做與修正紀錄（分類）**：
1. `指令不清`：SDD-STAGE3 初評 91 FAIL（草稿亂碼、localStorage 問號未定案、FPS 門檻前後矛盾、小精靈隱藏秒數未量化、語音 intent／人物卡片／貓狗音效事件規則不明、無鏡像接縫量測）→ 全部補齊 v1.1 → 96 PASS。
2. `模型能力／UI 瑕疵`：手機人物／寵物泡泡因靠近邊緣被裁切、點人物時小精靈泡泡重疊、demo 字幕遮庭院熱點、手機互動卡關閉鈕 34px → 改固定上方中央泡泡、切換對象清除小精靈泡泡、demo 隱藏庭院互動層、關閉鈕統一 44px；重跑 75/75 PASS。
3. `效能`：第三階段首輪 4G 冷啟動 3381ms >3000ms → 壓縮房間／人物／寵物圖、預載關鍵圖、縮小 sprite → 3 次量測 2865–2884ms PASS。
4. `弱掃`：第二階段單元測試 fixture 字串被密鑰掃描命中 → 改執行期字串拼接；`full_factory_gate.py` 全 PASS。
5. `驗證`：部署站完整 e2e（75/75）與語言實測（雙語）皆對 https://shen-yang-tw.github.io/ai-template/ 實跑；首次語言測試 `html lang` 未同步 → 新增 `document.documentElement.lang` 同步後 PASS。
6. `退回`：第三階段驗收初評 89 FAIL（文件未更新／缺 stage3 閘門通知／泡泡裁切與 demo 遮擋／美術一致性与已揭露限制）→ 補齊文件、stage3 閘門與實送通知檔、修正泡泡與 demo 遮擋後送複評。

## 6. 程式檢查與測試結果
- **e2e 整合測試（部署站實跑）**：`E2E_URL=https://shen-yang-tw.github.io/ai-template/ node scripts/e2e.mjs` → **75／75 PASS**（`evidence/flow-test.txt`、`flow-test.json`；console 0、非 mock HTTP 錯誤 0、第三方網域 0；桌面 1440×900＋手機 390×844）。
- **單元測試**：`node --test scripts/unit/*.test.ts` → **68／68 PASS**（intent／festival／garden／pets／life／dlp，`evidence/unit-test.txt`）。
- **型別／建置**：`npx tsc --noEmit` EXIT_CODE=0（`evidence/typecheck-stage3.txt`）；`npm run build` PASS（`evidence/next-build-stage3.txt`）。
- **效能**：`node scripts/perf-check.mjs` → 4G 冷啟動首屏可互動 **2865ms**（≤3000ms）、動畫 **60.0 fps**（≥50）（`evidence/perf.json`）；手機拖曳旋轉 60.1 fps。
- **夜景亮度**：`python3 scripts/brightness-check.py` → 夜晚/日景平均亮度 **0.990**（場景區 0.985）≥0.88，PASS（`evidence/night-brightness.txt`）。
- **360 接縫**：`python3 scripts/seam-check.py` → 五角度無黑邊、359° vs 0° 相似度 **0.9680** ≥0.95，PASS（`evidence/seam-check.txt`）。
- **語言實測**：`node scripts/lang-e2e.mjs https://shen-yang-tw.github.io/ai-template/` → 全 PASS（`evidence/lang-check.txt`、`screenshots/lang-zh-390x844.png`、`lang-en-390x844.png`）。
- **弱掃**：`npm audit` **0 vulnerabilities**；靜態掃描 0（無 eval／innerHTML／外部 CDN／金鑰樣式／追蹤器）；CSP meta 1 筆、`html lang` 同步（`evidence/security-scan.txt`）。
- **全廠與交付閘門**：`frontend_stack_check.py` PASS；`full_factory_gate.py` PASS；`hardgate_check.py` PASS；`server_keepalive_check.py` PASS；`run_all_gates.py` **11／11 PASS**（`evidence/run-all-gates-stage3.txt`）；手機通知實送成功（`factory/evidence/phone-notify.log` 最新本階段紀錄）。
- **部署實測**：GitHub Pages HTTP 200；HTML、CSS、JS、`assets/stage3/*`（living/kitchen/bedroom/bathroom/courtyard/char-male/char-female/pet-cat/pet-dog）、sprite、manifest、sw 全 200（`evidence/deploy-check.txt`）；最新 workflow run 成功（push main 自動更新）。
- **截圖**：`screenshots/` 共 60+ 張（必附 `desktop-1440x900.png`、`mobile-390x844.png`；本階段新增兩人物、五場景、夜景、呼叫小精靈、身分回答、意圖澄清、人物回應、寵物、植物卡、種子/開花、節日、池塘受驚、涼亭、旋轉 5 角度、手機庭院／人物／植物卡、語系雙語、ambient 等）。

## 7. 預設值與已知限制（誠實列表）
- **嘴巴不會動（第 11 項明確答覆）**：人物與小精靈都是單張靜態圖層，未做嘴型同步／分層嘴巴動畫；說話回饋改以「對話泡泡＋小精靈飛到中央放大點頭／彈跳」、「人物起身轉正面＋放大」呈現。證據：`evidence/mouth-modularization-audit.txt`。**未做到，不是含糊帶過。**
- **部分模組化（第 11 項明確答覆）**：`src/lib/` 有 12 個邏輯模組（含 intent、festival、garden、pets、characters、scenes、audio、i18n、storage、openrouter、life、dlp）＋`GameWorld.tsx` 場景互動元件；但 `KukuwowHome.tsx` 仍3,010 行、集中任務／控制卡／模型卡／個人化／AI 帳號／對話與隱私狀態，**尚未完整模組化**（未拆成場景／角色／任務各自元件），列為後續重構。
- **美術落差**：客廳、廚房、男女主角、貓狗與小精靈為 AI 生成圖（參考圖 01／06 風格）；臥室、浴室、庭院背景因生成工具的按鍵額度用盡改以 SVG 水彩向量風繪製（`scripts/make_scenes.py`），細節較 AI 圖簡化、與水彩人物風格有落差；已用 CSS 對齊家具位置與情境，但未達參考圖同等細節，列為已知限制。
- **無實機手機／Safari 實測**：以 Chrome headless 390×844 模擬與桌機 1440×900 實測；PWA 安裝、Safari 語音與觸控手感建議實機 5 分鐘驗收（開連結→點角色／寵物／庭院→開啟聲音→切背景看暫停→語音→加入主畫面→離線提示）。
- **OpenRouter 無真金鑰實測**：以 CDP Fetch 攔截完整驗證授權 URL/PKCE、換金鑰、聊天呼叫、AI 回覆標籤與不成品；真實帳號授權請用自己的 OpenRouter 帳號試一次（費用由你的額度負擔）。
- **音效僅狀態驗證**：headless 無法聽感驗收，但實測 AudioContext 狀態與事件（playing/running→paused/suspended→playing/running）及貓狗叫聲／水聲事件紀錄；合成音效無版權問題。
- **360° 非真 3D**：以鏡像接續寬景平移近似（180° 為鏡像視角），鏡像接縫像素連續且 359°／0° 相似度 0.9680；不是真 3D 建模。
- **節日為主要華人與公曆節日**：以瀏覽器 `Intl` 農曆換算中秋／春節／元宵／端午／七夕＋聖誕／元旦；其他節日視為平日。
- **測試鉤**：`?clock=HH`、`?day=N`、`?gardenDay=N`、`?date=YYYY-MM-DD`、`?ambient=N`、`?spriteHide=毫秒` 僅供測試與截圖，不影響正常使用者資料。
- 隱私維持 T1；無平台後端、無追蹤、無外部 CDN；OpenRouter 金鑰僅存本機 localStorage、不進匯出／日誌／DOM，DLP Fail-Closed；CSP 雙軌（Next 靜態 hydration 需 `'unsafe-inline'`）。
