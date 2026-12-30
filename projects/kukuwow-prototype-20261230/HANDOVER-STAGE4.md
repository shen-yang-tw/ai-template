# HANDOVER-STAGE4 — 酷酷窩遊戲平台原型「第四階段修正」交接檔

> 交接對象：**同模型的新視窗（專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`）**，接手完成使用者第四階段 18 項修正。
> 工作目錄：`/home/shenny/Works/ai-template`；專案目錄：`projects/kukuwow-prototype-20261230/`。
> 生成時間：2026-12-30（Asia/Taipei）；基準 commit：`6fc0954`（第三階段文件／評分完成）；上線：https://shen-yang-tw.github.io/ai-template/ 。
> **最高原則**：不逐條問使用者；所有要求「真做完、逐項附實際證據（手機可開測試連結、截圖、實測結果）」，不准邏輯模擬、不准 mock 冒充真連線、不准未測說完成、缺證據自動退回重做；**評分要扣掉視覺缺陷，不准缺陷明顯還給 94 分**。做不到的必須附已試方法＋原始錯誤證據並在報告誠實列為未完成。

---

## 0. 開工前必做（工廠硬閘門，照 `AGENTS.md`／`factory/` 執行）
1. 先讀 `factory/supervisor-registry.md`（唯一真相）。目前登記：
   - 工廠監督者：`openrouter/qwen/qwen3.8-flash`（strong，付費可）
   - 專案監督者：`openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費可；即交接對象）
   - 工人：免費優先 `opencode/deepseek-v4.1-flash-free`（weak 僅工人）→ 付費備援 `openrouter/z-ai/glm-5.3`
2. **使用者本次新增硬規則（優先遵守）**：**工人免費優先，付費只給監督者**。工人只能用免費模型（`opencode/deepseek-v4.1-flash-free`、其他 free 模型），只有**全部免費模型實測 429／額度耗盡並留下原始錯誤證據**後才可換付費；且付費只保留給工廠監督者／專案監督者。每次派工／評分都要把 session ID、模型完整版本、cost 證據更新到 `evidence/cost-evidence-stage4.txt`（格式見該檔；現有已花費彙整 US$0.271227，另有圖像生成按鍵額度 US$5 上限已用完證據）。
3. 開工前在 `HANDOVER-STATE.md` 記錄 preflight／supervisor_selection／strength／preference 檢查（實際執行 `python3 factory/preflight_registry_check.py --handover ...`、`supervisor_selection_check.py`、`supervisor_strength_check.py`、`supervisor_preference_check.py`）。
4. 先寫 **`SDD-STAGE4.md`**（專案監督者撰寫），送工廠監督者 `opencode run -m openrouter/qwen/qwen3.8-flash --title ... --format json` 評分 ≥95 PASS 才可動工（沒過先修正複評；證據存 `evidence/stage4-*.json`）。
5. 派工免費工人（`opencode run -m opencode/deepseek-v4.1-flash-free ...`）做可切分的模組／測試；記錄子會話 ID 與 smoke（`SMOKE_OK 6*7=42`）；監督者與工人須不同模型／不同會話。
6. 每個階段 commit + `git push origin main`（會自動觸發 `.github/workflows/deploy-pages.yml` 部署 GitHub Pages）；部署後**一定對部署站重跑 e2e／語言／新功能實測**再截圖與評分（第三階段曾因未先推部署被退回）。
7. 交付前跑：`frontend_stack_check.py`、`full_factory_gate.py`、`hardgate_check.py`、`server_keepalive_check.py`、`run_all_gates.py ... --notify`（11 項全 PASS），並確認 `factory/evidence/phone-notify.log` 有本階段新紀錄（`notify_phone.py` 實送，附公開提醒）。
8. 交付報告更新 `README-DELIVERY.md`（逐項證據）、`HANDOVER-STATE.md`、`TDD.md`；並在 `evidence/` 保存新分數、截圖、遊玩連結、花費證據。最後用 `opencode run -m openrouter/qwen/qwen3.8-flash` 做**獨立驗收與交付評分**（L2 門檻 ≥93；**有明顯視覺缺陷必須大幅扣分，不准放水**），未達標依退回分類修正複評。

---

## 1. 目前狀態（第三階段已完成，第四階段尚未開始）
- 已完成並上線：第三階段 12 項修正（真聊天意圖分流／單一輸入框＋呼叫小精靈／人物起身與貓狗叫聲／五場景／庭院種植節日池塘涼亭／360 鏡像近似／夜景不壓暗／音效暫停／語言實測／誠實回報嘴型與部分模組化）。
- 第三階段評分：規格 96 PASS、驗收 94 PASS、交付 94 PASS（工廠監督者 Qwen，證據 `evidence/stage3-*.json`）。
- 第三階段 e2e：`E2E_URL=https://shen-yang-tw.github.io/ai-template/ node scripts/e2e.mjs` → 75/75 PASS（部署站實跑）；unit 68/68 PASS；`perf-check.mjs` 2865ms/60fps；夜景亮度 0.990；接縫 0.9680。
- 本機伺服器：`http://192.168.72.119:8931/`（`setsid nohup python3 projects/kukuwow-prototype-20261230/scripts/serve.py 8931 0.0.0.0 > /tmp/opencode/kukuwow-proto.log 2>&1 &`；若已停止請重啟並記 PID）。
- 專案檔案重點：
  - `src/components/KukuwowHome.tsx`（約 3010 行，主控；第四階段建議一起做模組化）
  - `src/components/GameWorld.tsx`（五場景、庭院、360 鏡像接龍、人物／寵物／花圃／池塘／涼亭）
  - `src/lib/`：`audio.ts` `characters.ts` `dlp.ts` `festival.ts` `garden.ts` `i18n.ts` `intent.ts` `life.ts` `openrouter.ts` `pets.ts` `scenes.ts` `storage.ts`
  - `public/assets/stage3/`：目前 `living.webp`、`kitchen.webp`（AI 生成，品質較好）；`bedroom.webp`、`bathroom.webp`、`courtyard.webp`（**第三階段用 `scripts/make_scenes.py` SVG 向量畫的，第四階段必須全部換成 AI 生成圖，不准留 SVG**）；`char-male.webp` `char-female.webp` `pet-cat.webp` `pet-dog.webp`（AI 生成去背）
  - `public/sw.js`、`public/manifest.webmanifest`、`scripts/{e2e,lang-e2e,perf-check,mouth-modularization-audit,brightness-check,seam-check,prepare_assets,make_scenes,serve}.*`
  - 證據與截圖：`evidence/`、`screenshots/`（60+ 張）
- 已知第三階段遺留（第四階段要修）：
  1. 360 環視目前是**同一張圖鏡像複製 4 片**（不允許，第四階段要求 4 個真正不同方向）。
  2. 臥室／浴室／庭院是 SVG 向量圖（第四階段要求全部 AI 生圖且風格一致）。
  3. 人物／寵物／小精靈／植物／家具未全部成為可獨立拖動＋360 旋轉的物件圖層；室內家具目前畫死在背景。
  4. 人物與小精靈**嘴巴不會動**（第四階段要求做出嘴型動畫或等效並附錄影／連續截圖）。
  5. 人物／小精靈對話目前未確認為「真即時」；OpenRouter OAuth 目前有 bug（見第 3 節），且沒有預設 limit／expiration、引導不完整、UI 藏在控制卡。
  6. 小精靈目前素材已是正面（`data-facing=front`），第四階段仍需明確驗證。
  7. 人物卡片「換衣服／一起做事」目前：換衣服只記錄選項（未真的換圖）、一起做事仍叫出小精靈做任務；第四階段要求人物自己互動，小精靈相關全部收進小精靈卡片。
  8. 小精靈控制卡目前有「取消」任務按鈕，第四階段要求改為「隱藏小精靈」。
  9. 植物目前用圓形小按鈕熱點開啟卡片，第四階段要求真正長在盆栽裡、點盆栽在場景畫面看該盆栽物件 360 旋轉（種子階段可從正上方看泥土上的種子），卡片只呈現文字紀錄。
  10. 沒有工程師模式切換。
  11. Demo 仍是舊的 5 幕，第四階段要照使用者定案台詞與開場「一堆視窗／更新通知／看不懂的指令、使用者抱頭」→ 精靈台詞 → 視窗消失變成家 → 精靈自動隱藏。
  12. AI 帳號入口藏在控制卡、demo 後不主動引導、全英文授權頁引導不足、失敗無聲／無中文動態示範。
  13. 國際化：目前 i18n 已有 zh/en，但仍需檢查所有新舊畫面文字、卡片、台詞、引導影片、通知不得有寫死單一語言。

---

## 2. 第四階段 18 項完整需求（使用者原文重點，逐項都要證據）

### 場景與 360 度
1. **真 4 方向 360 環視**：同一區域要各方向圖片正確拼接（至少前、左、右、後四面），轉動連續；**不准同一張圖鏡像複製拼接**；接縫處不准看到重複的燈、吉他、家具。要附 **0/90/180/270 度截圖**，證明每面不同且無重複鏡像。
2. **五區域全部 AI 生圖、風格品質一致**（客廳、臥室、廚房、浴室、庭院全部達到目前客廳／廚房水準；**不准用 SVG 向量圖充數**）。圖像額度不夠就換免費圖像模型或等額度（**使用者已明確允許換免費圖像模型**）。
3. **所有物件分層獨立**：小精靈、人物、貓狗、植物盆栽、室內物件都要是獨立物件圖層，不是畫死在背景裡；**點任一物件可單獨 360 度旋轉觀看**（多角度素材或等效做法），且**可拖動移動位置、位置要記錄保存、重開還在原位**。

### 動畫與對話
4. **人物與小精靈說話時嘴巴要動**（分層嘴型動畫或等效做法），附**錄影或連續截圖**證明。不准回「做不到」就結束；真的做不到要附試過的方法和失敗證據。
5. **人物、小精靈對話要真即時對話**：接使用者自己的 AI 帳號即時回覆，**不准預設台詞冒充**。附**真連線實測證據**（問一句沒預設過的話、得到對應回覆）；**mock 不算**。
6. **小精靈改正面朝向使用者**，不要側面（現有素材正面；仍要確認並附截圖）。

### 互動修正
7. 點人物卡片功能要真的有作用：**換衣服就真的換**、**一起做事就跟人物做**。點人物**只跟人物互動，不准跳出小精靈**；跟小精靈有關的事項全部整合在小精靈卡片裡。
8. 小精靈控制卡的「**取消**」改成「**隱藏小精靈**」。
9. 植物不要用圓圓小按鈕代表，要真的長在盆栽裡出現在場景中；點盆栽直接在場景畫面看這個盆栽物件 360 度旋轉（種子階段可轉到正上方看泥土上的種子）；植物卡片只呈現文字記錄（種類、階段、天數、澆水）。
10. 增加**工程師模式切換按鈕**：切換後可在**同一個對話框**直接打指令執行；一般模式維持說人話。

### Demo 定案台詞
11. 開場 demo：畫面跳出一堆視窗、更新通知、看不懂的指令，使用者抱頭；小精靈飛出來說（**逐字照用**）：
> 「哈囉！你是不是覺得現實生活中好像有太多AI工具一直不斷出現，而且還一直在持續增加，甚至還需要一直不斷地學習這些新工具，但是從現在開始，你不用再浪費時間了！這些你通通都可以不用學！就讓小精靈我來替你學習這些AI工具，你只要告訴我一聲，你有什麼需求，我就可以使用魔法變出來喔！你要永遠記得：『AI工具一直換，這個家永遠不會！而且一直在這裡陪伴你成長生活、一起變老！』」

說完視窗消失變成家，demo 後小精靈自動隱藏。

### 報告
12. 完成報告明列：**工廠監督者、專案監督者、各工人完整模型版本、獨立評分（缺陷要扣分）、手機可開測試連結、總花費**。推上 GitHub 自動更新。已知限制要誠實列，不准把沒做的寫成完成。

### AI 帳號串接修正（2026-12-30 使用者實測失敗）
13. AI 帳號串接**不准藏在小精靈控制卡裡**。它是**全平台共用帳號**（小精靈和人物對話都用同一個），要放在明顯位置（例如設定／「我的 AI 帳號」常駐入口）；**demo 結束後要主動引導使用者串接**，用白話說明：為什麼要串、費用用自己的額度、可以先跳過用示範模式。
14. **授權流程要真的成功**：使用者實測「點連結跳到 OpenRouter 官方授權、回遊戲後仍顯示未連結、問話也沒有成功對話」＝bug 必須修好。附實測證據（授權後狀態變已連結、問一句得到即時回覆）。授權預設要設**額度上限與到期日**，不准預設無上限、永不過期。
15. **授權頁全英文解法**：跳轉前小精靈用中文一步一步說明（附畫面示意），欄位全部預先填好（名稱、額度上限、到期日），使用者只需按**紫色 Authorize** 按鈕；先翻譯關鍵字：**Authorize=授權、Deny=拒絕、Credit limit=額度上限、Expiration=到期日**。回遊戲後立刻顯示連結成功或失敗原因，不准無聲失敗。
16. 中文引導做成**動態示範畫面**：模擬授權頁往下拉的動畫，捲到授權按鈕時特地框起來、動態閃爍提示「點這個紫色按鈕」，**看完才跳轉**官方頁。
17. 連結帳號動態引導影片要**國際化**：跟隨裝置語言自動切換（至少繁中、英文，架構預留其他語言），不准只有中文。
18. **所有畫面文字和影片內容全部國際化**（介面、卡片、台詞、引導影片、通知），跟隨裝置語言自動切換，不准有任何寫死單一語言。

---

## 3. 關鍵技術調查結果（新視窗直接用，省重複踩坑）

### 3.1 OpenRouter OAuth 官方規格（已查證 docs，2026-12-30）
- 授權頁：`https://openrouter.ai/auth?callback_url=<HTTPS_URL>&code_challenge=<S256>&code_challenge_method=S256&state=<CSRF>`
- 官方文件新增**可預填參數**（正是需求 14/15 要的）：
  - `key_label`：預填 API key 名稱（例：`Kukuwow Home`）
  - `limit`：預填額度上限（美元，正數 <1,000,000、最多兩位小數，例 `5` 或 `10`）
  - `expiration`：預填到期日，值只能是 `1-hour`、`1-day`、`7-days`、`30-days`、`90-days`、`180-days`、`1-year`、`never`。**我們必須帶非 never 的值（建議 `30-days`）與 `limit`（建議 `5` 或 `10`）**；若省略官方預設是「無上限、永不過期」（禁止）。
  - `state`：會原樣回到 callback，用於 CSRF 比對（現有程式已做）。
  - callback_url 必須 HTTPS 或 localhost；**本機區網 `http://192.168...` 不能當 OAuth callback**，實測請用 https 部署站 `https://shen-yang-tw.github.io/ai-template/`（或 http://localhost）。
- 換金鑰（Step 2）：`POST https://openrouter.ai/api/v1/auth/keys`，body 依官方文件應為：
  `{ "code": "<callback code>", "code_verifier": "<verifier>", "code_challenge_method": "S256" }`
  **現有 `src/lib/openrouter.ts` 的 `exchangeCode` body 只有 `{code, code_verifier}`，漏了 `code_challenge_method:"S256"`，極可能是使用者實測「回遊戲仍顯示未連結」的主因之一**；新視窗要補上並檢查回傳 `{key}` 的處理／錯誤顯示／URL 清理／sessionStorage PKCE 在整頁跳轉後是否保留（同一分頁會保留；若開新分頁或 Safari 限制要處理，例如改 localStorage 帶 TTL 或 callback 頁專用處理）。
- 已用 curl 實測（無金鑰）：
  - `OPTIONS https://openrouter.ai/api/v1/auth/keys`（Origin `https://shen-yang-tw.github.io`）→ `204`、`access-control-allow-origin: *`、允許 POST／Content-Type，所以部署站瀏覽器直連 CORS 沒問題。
  - `POST /api/v1/auth/keys` 帶假 code → `400 {"error":{"message":"Invalid code","code":400}}`（CORS 標頭 `*`）；所以錯誤時可明確顯示白話失敗原因，不該無聲。
  - 文件提到另有 `POST https://openrouter.ai/api/v1/auth/keys/code`（需 Clerk 登入 session），但用本機既有 OpenRouter API key Bearer 呼叫實測回 **404**，無法用它代替真人授權。
- **真實授權限制**：完成官方授權頁需要使用者已登入 OpenRouter 的瀏覽器 session；本環境沒有 OpenRouter 網頁登入帳密／驗證碼（也不可代辦或要求驗證碼）。新視窗必須：
  - 修好 OAuth 程式與引導；
  - 實測展開到 `openrouter.ai/auth` 真官方頁（驗證 query 有帶 `key_label`/`limit`/`expiration`/`state`/PKCE，並截圖）；
  - 若仍無法由自動化完成「真人按 Authorize」那一步，**不可假裝成功**：在報告列出已試方法、實際 redirect URL、官方頁截圖、curl 原始回應，並說明需使用者在自己的瀏覽器登入按 Authorize；同時用**真 OpenRouter 金鑰**做「真實即時對話」驗證（見下）並清楚區分「真連線聊天已實測」與「OAuth 人工授權步驟待使用者按鈕」。
- **本機已有 OpenRouter 憑證的線索**：`opencode auth list` 顯示 `OpenRouter stored`；`opencode auth export` 回傳含一筆 OpenRouter 憑證（**秘密，不可印出、不可寫入任何檔案或 commit／log／截圖**）。可用來做**真連線聊天實測**：在測試時以 CDP 把 key 暫存進瀏覽器 localStorage（`kw_ai_key_v1`）或呼叫真正的 OpenRouter chat/completions，問一題非預設問題（如含隨機 nonce 的題目），擷取真實 HTTP 200 回應與畫面截圖，測完立刻清除；**禁止把 key 寫進測試檔、證據檔、console log、截圖**。這是驗證 App 真實呼叫路徑，不冒充 OAuth 授權成功。

### 3.2 免費圖像模型（使用者已明確允許「額度不夠就換免費圖像模型」）
- `tools.opencode.models({type:'image'})` 實查可用圖像模型（cost 0 免費者優先用）：
  - OpenCode 免費池：`opencode/muse-image-2.0`、`opencode/seedream-5.5`、`opencode/grok-imagine-image-2.0`
  - OpenRouter 標示 cost 0：`openrouter/meta/muse-image-2`、`openrouter/black-forest-labs/flux-3-1-image`、`openrouter/microsoft/mai-image-2.7-flash`、`openrouter/microsoft/mai-image-2.7`、`openrouter/tencent/hy-world-2.1-panorama`（**全景模型，正適合 4 方向／360 環視**）、`openrouter/recraft/recraft-v4.1-flash-v2`、`openrouter/minimax/minimax-h3-image`、`openrouter/bytedance-seed/seedream-5-5`、`openrouter/openai/gpt-image-2.6-flare/sunburst`、`openrouter/krea/k3-edit`、`openrouter/black-forest-labs/flux-3-image-klein`、`openrouter/qwen/qwen-image-2.1-turbo/pro`、`openrouter/recraft/recraft-v4.1-flash`、`openrouter/bytedance-seed/seedream-5-0-flash/pro/lite`、`openrouter/recraft/recraft-v4-styles*`、`openrouter/x-ai/grok-imagine-image-2.0`、`openrouter/qwen/qwen-image-3`、`openrouter/sourceful/riverflow-v2.5-fast`、`openrouter/krea/krea-2-medium-turbo/medium/large`、`openrouter/black-forest-labs/flux.2-*`、`openrouter/recraft/remove-background`（去背）、`openrouter/tencent/hy-image-v3.5-preview`。
- `tools.generate_image` 支援 `model: "provider/model"` 參數（使用者已明確允許換免費模型）；先前預設 `openrouter/sourceful/riverflow-v2.7-pro` 按鍵額度已達 US$5 上限（錯誤：`Key limit exceeded ... $5.31 of $5.00 used`），**不要再用付費預設**；改用上述免費模型，先小量試 1–2 張檢查品質與一致風格，再批量產 5 區 ×4 方向（20 張）＋獨立物件（家具、盆栽、角色、寵物多角度、嘴型張／閉幀等）。每張存檔後檢查尺寸/風格/是否含多餘文字、透明度、去背乾淨；品質不合格重畫或換另一個免費模型，但不可用 SVG／鏡像／同一張圖充數。
- 也可以考慮用 `openrouter/tencent/hy-world-2.1-panorama` 直接生成 360 全景（若品質符合參考圖風格）；或逐方向生成（前/左/右/後）並在建構時對齊同一房間元素（同一組家具、燈、吉他、窗戶位置一致，但每個方向看到的是該方向真實視角，不是把前圖複製鏡像）。
- 參考圖：`projects/kukuwow/01-hybrid-composite-room-and-elves.webp`（小精靈造型）、`projects/kukuwow/06-anime-watercolor-hybrid.jpg`（水彩動漫風格）；第三階段已有的客廳／廚房圖 `assets-src/stage3/living.webp`、`kitchen.webp` 是品質基準（可作風格參考圖餵給圖像模型保持一致性）。

### 3.3 目前素材／實作要點（新視窗接手用）
- `src/lib/scenes.ts`：`SceneId = living|bedroom|kitchen|bathroom|courtyard`、`SCENES` 目前只定義背景路徑與顯示開關。第四階段要把每場景改為 4 方向素材（例如 `assets/stage4/{scene}/{front,right,back,left}.webp`）＋物件清單（id、type、位置、尺寸、多角度素材、可拖動、可旋轉）。
- `src/components/GameWorld.tsx`：目前 360 是用 4 片 `<img>`（normal/mirror/normal/mirror）＋ CSS translateX，**需整段重做為 4 張不同方向圖像的連續拼接**（可用 CSS 3D 圓柱／環景分片／或每個方向獨立背景圖交叉轉場？但使用者要「正確拼接、轉動連續、接縫無重複」→ 建議 4 面環景：四個面各自是獨立圖，依視角顯示，例如把 4 張圖做成 360° 圓柱的 4 個面（每面 90°），轉到 0/90/180/270 各看到對應圖，邊界對齊同一房間元素；或生成一張 360 等距長條全景圖，但務必驗證 0/90/180/270 四面不同且沒有重複家具）。要移除現有 mirror CSS 與舊背景使用。
- 舊 `scripts/make_scenes.py`（SVG）第四階段不可再使用於正式背景（可保留作歷史證據或刪除）；`prepare_assets.py` 需改為處理新 stage4 素材（壓縮、去背、檢查 ≤300KB/圖）。
- 物件拖動保存：可新增 localStorage key（建議 `kw_world_v1`：各場景物件位置、是否解鎖、物件旋轉角度？）並納入匯出／刪除（`kw_` 前綴自動清除），拖曳用 pointer events＋`translate3d`，避免手機卡頓；物件 360 旋轉可用多角度素材（每物件至少前/後/左/右或 8 方向，或使用 CSS 3D 旋轉＋雙面素材；植物種子階段需可轉到正上方看到泥土上的種子）。小精靈、人物、貓狗、盆栽、家具都要可獨立點擊／拖曳。
- 嘴型：目前角色與小精靈都是單張圖。可行做法：①圖像模型生成同一角色的「閉嘴／半張／張嘴」分層嘴部或 3 幀 speaking 圖（同等風格、對齊），以 CSS 輪替＋說話時啟動（可用 `data-speaking`/`data-mouth`）；②至少小精靈與人物各 3 幀；③用連續截圖或錄影（CDP screencast 存 GIF/WebM/多張連續截圖）證明說話時嘴型確實改變。若真的所有方法皆失敗，在報告列已試方法＋失敗證據，但先盡力用免費圖像模型完成。
- 對話意圖與現有測試：`src/lib/intent.ts`（聊天／任務／clarify）、`src/lib/openrouter.ts`（PKCE、exchangeCode、runChatCompletion）、`scripts/e2e.mjs`（目前 75 項；第四階段要改寫/擴充並保留有效回歸，特別是真實連線／新 demo／工程師模式／新 OAuth 引導／新 360 測試；舊 mock 可留作離線回歸但**不可拿 mock 當真連線證據**）。
- 語言：`src/lib/i18n.ts`（zh/en 字典）；新 demo 台詞、授權引導、工程師模式、物件名、通知全部要 zh/en（架構可加 `ja`/`ko` placeholder）；`lang-e2e.mjs` 可沿用並擴充；需要「連結帳號動態引導影片／動畫」雙語＋截圖證明。
- Demo（第 11 項）：目前 `demoActive/demoScene` 在 `KukuwowHome.tsx`；新 demo 要：先出現一堆視窗／更新通知／看不懂的指令（可用 DOM/CSS 模擬，語言化）＋使用者抱頭畫面或表情；小精靈飛出說定案台詞（**逐字**，語言切換時英文版需自然翻譯且保留標語）；說完視窗消失、變成家；demo 結束精靈自動隱藏。要有手機／桌機截圖與 e2e 證明（含台詞逐字比對 zh）。
- AI 帳號（第 13–16 項）：把「我的 AI 帳號」做成明顯常駐入口（例如 topbar 按鈕／設定面板），demo 結束後主動用精靈／提示引導，白話說明（為什麼要串、用自己的額度、可先跳過用示範模式）；授權前顯示中文步驟＋關鍵字翻譯＋**動態示範畫面**（模擬授權頁往下滑、框起紫色 Authorize 按鈕閃爍、看玩才顯示前往按鈕）；`buildAuthUrl` 加 `key_label`、`limit`、`expiration`、`state`；`exchangeCode` 加 `code_challenge_method: 'S256'`；回跳後成功／失敗都要明確顯示在白話提示與帳號卡片（成功：已連結、並立即用真金鑰（使用者授權後）對話驗證；失敗：白話原因，例如驗證過期／拒絕授權／網路）。同時保留示範模式（未連結時可用，但不能把示範回覆冒充 AI 即時回覆；要明確標示「示範模式」）。
- 角色／小精靈卡片（第 7、8 項）：把與小精靈相關的（任務、模型、AI 帳號、紀錄、暫停、隱藏小精靈、個人化？）集中在**小精靈卡片**；人物卡片只保留人物互動（換衣服真的換角色圖層／外觀、一起做事是跟人物一起做如泡茶／散步並由人物回應，不召喚小精靈跳出）；點人物不彈小精靈；控制卡「取消」文字改成「隱藏小精靈」且行為是隱藏（不取消任務？要釐清：使用者明確說「取消」改成「隱藏小精靈」→ 按鈕文字與行為都改為隱藏小精靈）。
- 植物（第 9 項）：盆栽物件直接畫在場景中（可點擊／可 360 旋轉／可拖動），移除圓形植物按鈕熱點；點盆栽在場景顯示其 3D 旋轉檢視（種子階段可看到頂部泥土種子）；植物卡只呈現文字紀錄（種類、階段、天數、澆水）——文字卡不要放插圖/按鈕？「只呈現文字記錄」意即卡片內容只列文字資料。
- 工程師模式（第 10 項）：topbar／設定切換按鈕；開啟後同一個底部對話框輸入指令（例如 `/help`、`ls`、`git status`、`open <url>`、`model <id>`、`theme` 等可安全本機示範的指令；不可真的執行危險 shell 指令於瀏覽器；若是前端原型用白話回報模擬結果？使用者要求「直接打指令執行」——在本原型無後端下可實作真正的前端指令處理（例如 `/whoami`、`/model`、`/scene`、`/time`、`/lang`、`/ai status`、`/tasks`、`/export`、`/reset` 等）並在 UI 顯示執行結果；不要假裝能執行真的系統終端機；若要做真終端機需後端與安全評估，原型可明確列限制。要在報告誠實說明可執行範圍）。
- 現有 e2e／docs 要小心不要宣稱已做未做項目；第四階段必須更新 README-DELIVERY、HANDOVER-STATE、TDD、SDD-STAGE4、cost-evidence-stage4。

### 3.4 環境與工具
- 伺服器：`python3 projects/kukuwow-prototype-20261230/scripts/serve.py 8931 0.0.0.0`（目前可能仍在跑，PID 查 `ss -ltnp 'sport = :8931'`；必要時用 setsid nohup 重啟）。
- 測試：`node scripts/e2e.mjs`（預設 localhost）、`E2E_URL=https://shen-yang-tw.github.io/ai-template/ node scripts/e2e.mjs`（部署站）；`node scripts/lang-e2e.mjs <url>`；`node scripts/perf-check.mjs`；`node scripts/mouth-modularization-audit.mjs`；`node --test scripts/unit/*.test.ts`。
- 部署：`git add ... && git commit && git push origin main` → 自動 workflow `.github/workflows/deploy-pages.yml`；watch：`gh run list --workflow deploy-pages.yml --limit 1` + `gh run watch`。
- 工廠監督者評分指令：
  `opencode run -m openrouter/qwen/qwen3.8-flash --title "..." --format json "<prompt>" > evidence/stage4-...json`
  - 注意 prompt 外部用檔案傳（避免 shell 反引號出错），參考 `/tmp/opencode/*-prompt.txt` 做法。
- 工人免費優先指令：
  `opencode run -m opencode/deepseek-v4.1-flash-free --title "..." --format json "<prompt>" > evidence/worker-stage4-*.json`
  - 派工前可先 `timeout 25 opencode run -m opencode/deepseek-v4.1-flash-free --format json "請只回覆 SMOKE_OK 6*7=42，不要讀寫檔案。"`（25s；遇 429 依 `factory/QUOTA.md` 切其他免費模型並留證據；**不可直接切付費工人**）。
- 圖像生成工具：`generate_image({prompt, images?, aspect?, resolution?, model?, path})`；使用者已允許免費圖像模型；可用 `tools.opencode.models({type:'image'})` 查最新免費清單。建議先測 `opencode/muse-image-2.0`、`opencode/seedream-5.5`、`openrouter/tencent/hy-world-2.1-panorama`（全景）、`openrouter/recraft/remove-background`（去背）。

---

## 4. 花費證據（使用者要求工人免費優先、付費只給監督者）
完整明細見 **`evidence/cost-evidence-stage4.txt`**（已含每檔模型、會話 ID、step_finish 全部 cost 與最後一筆）。摘要：
- 免費工人（`opencode/deepseek-v4.1-flash-free`）：
  - #1 `ses_d3d64fe09ffe9xwVecMfYpGwtK`（`evidence/worker-scaffold.json`）：該檔 cost 合計 0.000676410（OpenCode 回報值）
  - #2 `ses_d3d407185ffe1k2wHqkkgxwkJn`（`evidence/worker-stage2.json`）：0.001262734
  - #3 `ses_d3b6a05beffeqTkdoLxtRxH6y2`（`evidence/worker-stage3.json`）：0.000000000
  - 第四階段所有工人必須使用免費模型；每筆新 worker 證據要寫入 cost 檔。
- 付費監督者（工廠監督者 `openrouter/qwen/qwen3.8-flash`）：所有 `evidence/*qwen*.json` 的 cost 已列於 cost 檔；上述證據檔全部 cost 合計 **US$0.271227**（含歷史規格／驗收／交付評分多次；每筆原始數字見檔）。
- 圖像生成：工具預設 `openrouter/sourceful/riverflow-v2.7-pro` 的按鍵額度上限 US$5，已顯示 `Key limit exceeded ... $5.31 of $5.00 used`（第三階段錯誤訊息）；第四階段**不得再用付費預設圖像模型**，改用免費圖像模型並記錄每張生成證據（模型名稱/提示詞/檔案/檢查結果）。
- 專案監督者（Orca 主會話 `openrouter/deepseek/deepseek-v4.1-flash-1214`）：本環境無逐次費用查詢，標記「未查到」（不得編造）。
- 第四階段結束時要在 `README-DELIVERY.md` 與 `HANDOVER-STATE.md` **更新總花費**（工人免費／監督者付費、新評分 cost、圖像模型免費、任何其他費用）並附證據路徑；`evidence/cost-evidence-stage4.txt` 重新產生含第四階段新紀錄。

---

## 5. 第四階段建議執行順序（新視窗照做，不逐條問）
1. 跑 preflight/selection/strength/preference 檢查並更新 `HANDOVER-STATE.md` 第四階段開工紀錄。
2. 寫 `SDD-STAGE4.md`（每項 18 條的具體做法、素材清單、測試斷言／截圖／量測、預設值、風險與退場、OAuth 真實驗證方案／無法完成時的誠實證據要求、假設限制）→ 工廠監督者 Qwen 評 ≥95 PASS。
3. 派免費工人做可切分純邏輯／測試（例如 i18n 新字串、工程師模式指令解析、物件位置儲存、demo 文案／引導文案、單元測試）；同時用免費圖像模型生成 5 區 ×4 方向背景、物件圖層（含多角度）、嘴型幀；每次生成後人工檢查品質與風格，不合格重畫；盡早確認 4 方向沒有重複鏡像。
4. 實作 UI／互動：真 4 面環景、五場景新圖、獨立物件＋拖動＋位置保存＋單物件 360、嘴型動畫、真聊天（修 OAuth：`code_challenge_method:S256`、`key_label`、`limit`、`expiration`、`state`；明顯帳號入口＋demo 後主動引導＋動態雙語授權教學＋成功／失敗白話回饋）、人物卡片真換衣／一起做事、小精靈卡片整合＆「隱藏小精靈」、植物長在盆栽＋旋轉檢視＋文字卡、工程師模式、新 demo 台詞＋視窗風暴→家、國際化全覆蓋。
5. 真連線實測：用使用者自己的 OpenRouter 憑證／授權做**非 mock** 即時對話測試（問非預設問題，記錄 HTTP 200／實際回覆與截圖；key 不落檔）；若 OAuth 最後一步需真人登入，附官方頁截圖、redirect URL、已試方法／錯誤，並在報告精確區分「已實測真連線聊天」與「OAuth 真人授權步驟」；不得用 mock 冒充真授權。
6. 更新 e2e／單元／語言／亮度／接縫／效能等測試（保留舊回歸；新增第四階段全部 18 項證據，至少：4 方向截圖與無鏡像檢查、五場景風格檢查、物件拖曳保存重載驗證、嘴型連續截圖/錄影、真連線實測、人物換衣/一起做事、工程師模式、新 demo 逐字與截圖、OAuth 引導／參數／狀態、雙語全覆蓋、手機無裁切/重疊、缺陷扣分）。
7. 部署到 GitHub Pages，對**部署站**重跑 e2e／語言／真連線／截圖；更新 `README-DELIVERY.md`（逐項 12/18 條證據、完整模型版本、獨立評分、手機連結、總花費、已知限制）、`HANDOVER-STATE.md`、`TDD.md`、`evidence/cost-evidence-stage4.txt`。
8. 工廠監督者 Qwen 做第四階段獨立驗收與交付評分（L2≥93；**有明顯視覺缺陷要實扣分，不能放水**）；未達標依退回分類修正複評；最後跑 `run_all_gates.py ... --sdd SDD-STAGE4.md --notify`、發手機通知、最終 commit+push+watch 部署、確認部署站 HTTP 200。

---

## 6. 交接對象的第一次動作
1. 讀本檔、`README-DELIVERY.md`、`HANDOVER-STATE.md`、`SDD-STAGE3.md`、`TDD.md`、`evidence/cost-evidence-stage4.txt`。
2. 先做 preflight/selection 檢查、在 `HANDOVER-STATE.md` 開始第四階段章節，並撰寫 `SDD-STAGE4.md` 送 Qwen 評分。
3. 同時用小量免費圖像模型測試（1 張）確認可用性與品質，再規劃批量生成。
4. 全程不問使用者；遇到無法真連線／無法真授權等限制，先逐條試可行方法（列出指令與原始錯誤），真的做不到才在報告誠實標示並附證據。
