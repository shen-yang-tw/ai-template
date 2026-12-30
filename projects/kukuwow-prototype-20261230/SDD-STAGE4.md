# SDD-STAGE4 — 酷酷窩遊戲平台原型「第四階段 18 項修正」規格說明書

> 撰寫者：專案監督者（`openrouter/deepseek/deepseek-v4.1-flash-1214`，本會話 `ses_d3d6711c6ffeNgrfZv0UF5S5Wk`）
> 承接：第三階段已完成並上線（`https://shen-yang-tw.github.io/ai-template/`，第三階段評分 96／94／94 PASS）。
> 依據：`HANDOVER-STAGE4.md` 使用者第四階段 18 項完整需求、`HANDOVER-STATE.md`、`README-DELIVERY.md`、`SDD-STAGE3.md`、`TDD.md`、`evidence/cost-evidence-stage4.txt`。
> 最高原則：不逐條問使用者；每項「真做完、逐項附實際證據（手機可開連結、截圖、實測結果）」；不准邏輯模擬、不准 mock 冒充真連線、不准未測說完成；圖片不准用 SVG 向量充數、不准同一張鏡像拼接；明顯視覺缺陷必扣分；做不到的項目必須附已試方法與原始錯誤證據並在報告列為未完成。

---

## 0. 開工硬閘門與留檔要求（本 SDD 自含）
- 開工前實跑並留檔於 `HANDOVER-STATE.md` 第四階段章節與 `evidence/stage4-preflight.txt`：`python3 factory/preflight_registry_check.py --handover projects/kukuwow-prototype-20261230/HANDOVER-STATE.md`、`python3 factory/supervisor_selection_check.py --repo-root . --handover ...`、`python3 factory/supervisor_strength_check.py --repo-root .`、`python3 factory/supervisor_preference_check.py --repo-root .`（四項皆 PASS）。
- 本 SDD 由工廠監督者 `openrouter/qwen/qwen3.8-flash` 評分 ≥95 PASS（`python3 factory/spec_gate_check.py --handover ... --sdd .../SDD-STAGE4.md` PASS，證據 `evidence/stage4-spec-score-qwen*.json`、`evidence/stage4-spec-gate.txt`）後才派工動工；工人派工前 smoke（`SMOKE_OK 6*7=42`）並記錄 session ID／模型／cost。
- 開工後每階段 commit + `git push origin main` 自動部署，部署後對部署站重跑 e2e／語言／新功能；交付前 `run_all_gates.py ... --sdd SDD-STAGE4.md --notify` 11/11 PASS、手機通知實送並留存 `factory/evidence/phone-notify.log` 新紀錄。

## 1. 第四階段 18 項需求逐項規格與驗收標準

### 場景與 360 度

#### 1. 真 4 方向 360 環視（不得鏡像複製）
- **實作**：每個場景（客廳／臥室／廚房／浴室／庭院）各有 **4 張真正不同方向** 的 AI 生成圖：`public/assets/stage4/{scene}/{front,right,back,left}.webp`（共 20 張）。`src/lib/scenes.ts` 改為 `dirs: { front, right, back, left }`。
- **拼接方式**：`GameWorld.tsx` 移除所有 `scene-tile-mirror` 與同一張圖重複 4 片；改為 **4 方向圖層堆疊＋依角度交叉轉場**（每個方向對應 90°，角度 0/90/180/270 各顯示對應圖 100%，方向間以 30° 重疊區交叉淡化並搭配輕微水平位移），`data-view-angle` 0–360 連續循環、`translate3d` GPU 合成。拖曳 pointer/touch 可連續轉到 359°→0°，無黑邊、無跳動。
- **驗收**：e2e 檢查 4 張方向圖 URL 皆不同且 HTTP 200／loaded；`?angle=0/90/180/270` 截圖（`screenshots/stage4-rot-{scene}-{deg}.png`）並產出每場景四方向聯絡表 `screenshots/stage4-dir-{scene}-sheet.png`；`scripts/seam-check.py` 改為：0/90/180/270 四張像素差異（平均差 > 20）證明不同、任兩方向鏡像相似度不得過高（翻轉後相似度亦 < 0.90，證明非鏡像）、359° vs 0° 相似度 ≥ 0.90；四角無黑邊；原始碼 grep 無 `scene-tile-mirror`、每場景 4 個不同 `src`。**接縫語意重複檢查**：每場景四方向人工＋規則審核並寫入 `evidence/stage4-direction-audit.txt`：列出每方向主要家具（燈／吉他／沙發／窗…）清單，規則「同一具名家具（吉他、落地燈、沙發、床等）只能作為該方向主體出現於一個方向，不得在相鄰方向以相同位置重複出現」；由審核者逐張檢視 4 張方向圖與聯絡表簽核（通過／退回重畫），並以 `scripts/stage4-direction-audit.mjs` 檢查每張背景 SHA-256 互異、無 SVG、檔案尺寸；不通過即重畫該方向。

#### 2. 五區域全部 AI 生圖、風格品質一致（不用 SVG）
- **素材**：客廳／臥室／廚房／浴室／庭院各 4 方向，全部用 **免費圖像模型**（`openrouter/bytedance-seed/seedream-5-5` 優先，備援 `openrouter/tencent/hy-world-2.1-panorama`、`opencode/muse-image-2.0` 等 cost=0 模型）生成；以第三階段 `living.webp`／`kitchen.webp` 與參考圖 `projects/kukuwow/06-anime-watercolor-hybrid.jpg` 為風格參考；每張生成後檢查尺寸／風格／有無文字與多餘物件，不合格重畫。禁止使用 `scripts/make_scenes.py` SVG 產生正式背景；`public/assets/stage4/` 不得有 `.svg`。
- **驗收**：`public/assets/stage4/{scene}/{front,right,back,left}.webp` 20 張存在、每張 **≤150KB**（單一門檻見 §6；16:9，1280×720 或壓縮後 1600×900）且非 SVG；`evidence/stage4-assets.txt` 列每張模型、提示詞摘要、檔案大小、尺寸、SHA-256（證明 20 張互不相同）；5 場景截圖；風格人工檢查紀錄（對照 living/kitchen 水彩動漫風，量化門檻見 §8.5）。

#### 3. 所有物件分層獨立＋可拖動＋位置保存＋單物件 360 旋轉
- **物件系統**：`src/lib/world.ts`（新模組）定義每場景物件清單：`id`、`type`（sprite/character/pet/plant/furniture）、`labelKey`、`defaultPos{x,y}`、`size`、`angles: [front,right,back,left]`。**所有物件一律有 4 張獨立角度素材**（`public/assets/stage4/objects/{id}-{front,right,back,left}.webp`，去背透明）；**小精靈納入物件系統**（`id:"sprite"`、`type:"sprite"`）：預設正面朝向使用者（`front`），可拖動保存位置、可開啟旋轉檢視切換 4 張小精靈角度素材（`public/assets/stage4/sprites/sprite-{front,right,back,left}.webp`），閒置與對話時一律回復正面（需求 6）。人物另含 3 套服裝 × 4 角度（`characters/{male,female}-{outfit}-{front,right,back,left}.webp`），貓狗 4 角度（`pets/{cat,dog}-{front,right,back,left}.webp`），盆栽 4 角度＋種子俯視圖（`plants/pot-{front,right,back,left}.webp`、`plants/seed-top.webp`），家具每件 4 角度。素材以免費圖像模型 2×2 四視角 sprite sheet（front/right/back/left）生成後切圖去背；**不接受以單張既有去背圖假裝 4 角度**；若個別物件四視角生成失敗，必須重試／換免費模型至成功，真的全部失敗才在報告列原始錯誤與限制（不得默默退回單張）。`GameWorld.tsx` 渲染為獨立 pointer 事件圖層，不再把家具畫死於背景；每場景至少有室內家具 2–3 件（客廳：沙發、落地燈、吉他；臥室：床、床頭櫃、書櫃；廚房：冰箱、餐桌、吊燈；浴室：浴缸、洗手台、置物架；庭院：盆栽、池塘邊石、涼亭）＋人物、貓狗、盆栽。
- **拖動保存**：pointerdown/move/up（手機 touch 同樣）拖動物件更新位置，存 `localStorage` key `kw_world_v1`（`{[scene]: {[objectId]: {x,y,angle}}}`），重新載入後仍在原位；納入匯出與「刪除全部資料」（`kw_` 前綴自動清除）。
- **單物件 360 旋轉**：點物件（非拖曳）開啟 **場景內物件旋轉檢視**（不離開場景）：顯示該物件放大圖與角度指示，可拖曳／按鈕 0→90→180→270→360 連續旋轉，切換 4 張獨立角度素材（`data-object-angle`、`data-testid="object-viewer"`），並可拖動位置。人物／小精靈點擊仍保留既有對話互動；旋轉檢視以物件上的「旋轉」控制或雙擊／長按開啟（e2e 以 `[data-testid="object-rotate-{id}"]` 或 `object-viewer-btn` 觸發，避免與點擊對話衝突）。盆栽點擊直接進入旋轉檢視（見第 9 項）。
- **驗收**：e2e 逐一場景確認獨立物件圖層存在且非背景圖；拖動 `character-male`／盆栽／家具 → `kw_world_v1` 更新 → 重載後 `getBoundingClientRect` 位置仍在拖動後位置（誤差 ≤ 2%）；點物件旋轉 4 個角度皆切換不同 `src`／角度值並截圖；`screenshots/stage4-object-rotate-*.png`。

### 動畫與對話

#### 4. 人物與小精靈說話時嘴巴要動（分層嘴型動畫）
- **實作**：在人物與小精靈圖層加入 **分層嘴型動畫層**（`src/components/MouthLayer.tsx` 或同等）：以角色臉部座標疊加 3 段嘴型（閉口／半開／張口，CSS/SVG 唇形圖層），說話時（`data-speaking="true"`，氣泡文字更新或 AI 串流等待／回覆期間）以約 8fps 在 3 段嘴型間輪替，停止說話 1.2 秒後回閉口；小精靈與男女主角各自定位。`data-mouth` 暴露目前嘴型（closed/half/open）供測試。
- **等效／備援**：若免費圖像模型能穩定產出同角色閉口／張口對齊幀，則改用生成幀替換 SVG 唇形；否則維持分層唇形（仍為真正會動的嘴型動畫，非靜態）。必須附連續截圖或錄影。
- **驗收**：e2e 觸發小精靈回覆與人物回覆，量測 600ms 內 `data-mouth` 至少出現 2 種不同值且 `data-speaking="true"`；連續截圖 `screenshots/stage4-mouth-sprite-{0..3}.png`、`stage4-mouth-character-{0..3}.png`（每 120ms 連拍）並合成動畫 `screenshots/stage4-mouth-sprite.gif`、`stage4-mouth-character.gif` 以像素差證明嘴部區域有變化；報告附 mouth audit（`evidence/stage4-mouth-audit.txt`）列出圖層、CSS keyframes／JS 輪替與截圖／GIF 證據。

#### 5. 人物、小精靈真即時對話（接使用者 AI 帳號，不用預設台詞冒充）
- **實作**：沿用 `runChatCompletion` 直連 OpenRouter `/api/v1/chat/completions`（Bearer 使用者金鑰）；小精靈一般聊天、人物聊天、任務完成皆走同一金鑰；未連結或失敗時明確標示「本機示範模式」而非冒充 AI。修好 OAuth（見第 13–16 項）使使用者可取得自己的金鑰。
- **真連線實測**：測試腳本於執行期以 `opencode auth export` 讀取本機既有 OpenRouter 憑證（**不印出、不寫檔、不進 log／截圖／commit**），經 CDP 暫存至測試瀏覽器 `localStorage.kw_ai_key_v1`，開啟頁面問一題**非預設、含隨機 nonce 的問題**（例：「請只回答這個代號：KW-<random>，不要多說」），擷取真實 HTTP 200 回應、畫面氣泡含對應代號與「AI 回覆」標示、截圖（金鑰不顯示）；測完立即清除 localStorage 金鑰。另以 `curl` 直接呼叫 OpenRouter 驗證金鑰可用（不輸出金鑰）。**mock 僅保留離線回歸測試，不作為真連線證據**。
- **驗收**：`evidence/stage4-live-chat.txt`／`.json` 含時間、模型、HTTP 狀態 200、真實回覆文字（不含金鑰）、截圖 `screenshots/stage4-live-chat.png`；報告明確區分「真連線聊天已實測」與「OAuth 真人按 Authorize 步驟限制」。

#### 6. 小精靈正面朝向使用者
- **實作**：維持 `data-facing="front"`，CSS 不得有 `scaleX(-1)`；新素材若重生成亦為正面。
- **驗收**：e2e 檢查 `data-facing="front"`、computed transform 無負 scaleX；截圖 `screenshots/stage4-sprite-front.png`。

### 互動修正

#### 7. 人物卡片：換衣服真的換、一起做事跟人物做、不彈小精靈
- **換衣服**：以免費圖像模型（參考既有 `char-male.webp`／`char-female.webp`）生成 3 套服裝（cardigan／tee／stripe）人物去背圖，存 `public/assets/stage4/characters/{male,female}-{outfit}.webp`；切換後人物圖層 `src` 立即改變（`data-outfit` 同步）並持久化 `profile.outfit`。若模型生成不穩定，至少以「生成新服裝圖層」完成；不得只改文字紀錄。
- **一起做事**：點人物卡片「一起做事」→ **不呼叫小精靈、不建立任務、不彈小精靈卡片**；改為該人物在場景中做出對應動作（例如端茶／一起喝茶／散步動畫＋人物氣泡白話回應、親密度 +1、log 紀錄）；`activeTarget` 保持該人物。
- **小精靈相關集中**：小精靈任務、模型、紀錄、暫停、隱藏小精靈等留在小精靈卡片；人物卡片只保留看狀態／換衣服／一起做事。
- **驗收**：e2e 點換衣服 tee → 人物 `<img src>` 改變且 `data-outfit="tee"`、重載後仍為 tee；點一起做事 → 人物 bubble 有活動文字、`sprite[data-visible="false"]`、`tasks` 數量不變、無 `options`／`control-card`；截圖 `screenshots/stage4-outfit-tee.png`、`stage4-do-together.png`。

#### 8. 小精靈控制卡「取消」改成「隱藏小精靈」
- **實作**：控制卡按鈕文字改為「隱藏小精靈／Hide sprite」，`data-testid="control-hide"`（保留 `control-cancel` 不再作為主測試 id；若舊回歸需要可移除舊斷言），行為改為立即隱藏小精靈（`hideSpriteNow`），不再把任務標記取消。
- **驗收**：e2e 打開控制卡確認文字含「隱藏小精靈」、按鈕後 `sprite[data-visible="false"]`、進行中任務狀態仍為 working（未取消）；截圖 `screenshots/stage4-sprite-card.png`。

#### 9. 植物真的長在盆栽、點盆栽場景內 360 旋轉、植物卡只文字紀錄
- **實作**：移除圓形 `plant-hotspot` 按鈕；室內盆栽與庭院 3 個花圃種植槽改為 **盆栽物件**（以免費圖像模型生成 4 角度去背盆栽圖＋種子階段俯視圖：泥土上的種子），直接長在場景中（庭院盆栽/花圃盆栽、室內盆栽）；點盆栽 → **場景內旋轉檢視**（`data-testid="pot-viewer"`）可 0/90/180/270/360 旋轉，並可按「俯視」按鈕看到正上方泥土與種子（種子階段 `plants/seed-top.webp`）；盆栽可拖動保存位置。
- **角度→素材對應表**：0°=front、90°=right、180°=back、270°=left；種子階段另提供獨立「俯視」素材 `plants/seed-top.webp`，以 `data-view="top"` 切換（不再以 180° 兼作俯視；盆栽檢視提供「俯視」按鈕與 0/90/180/270 四方向按鈕）。
- **植物卡**：`data-testid="plant-card"` 只呈現**文字紀錄**（種類、階段、已種天數、最後澆水時間、下次變化），**不放插圖**；澆水按鈕保留（文字紀錄＋澆水）。種子選擇卡可保留但用文字/簡化圖示。
- **驗收**：e2e 確認頁面無 `plant-hotspot`；室內與庭院有盆栽物件（`data-testid="pot-*"`）；點盆栽開啟 `pot-viewer` 旋轉角度 0→90→180→270 且 `src` 改變、按「俯視」按鈕切到 `data-view="top"` 顯示 `plants/seed-top.webp`（泥土上的種子）；`plant-card` 內無 `<svg>`／`<img>`；截圖 `stage4-pot-rotate.png`、`stage4-plant-card-text.png`、`stage4-garden-pot.png`。

#### 10. 工程師模式切換（同一個對話框直接打指令）
- **實作**：topbar 新增明顯切換按鈕 `data-testid="engineer-toggle"`（「工程師模式／Engineer mode」，`data-engineer="on|off"`）。開啟後同一個底部輸入框（不新增輸入框）輸入指令直接執行前端安全指令並在對話氣泡／主控台紀錄顯示結果；支援 `/help`、`/whoami`、`/model [slug]`、`/scene <living|bedroom|kitchen|bathroom|courtyard>`、`/time <0-23>`、`/lang <zh|en>`、`/ai status`、`/tasks`、`/products`、`/theme <default|night|festival>`、`/sprite show|hide`、`/export`、`/reset`（第一段 `/reset` 只顯示警告與「請再輸入 /reset confirm」，第二段 `/reset confirm` 才執行與「刪除全部資料」相同的清除）、`ls`、`pwd`、`date`、`echo <text>`；未知指令白話錯誤。**分流優先順序**：`data-engineer="on"` 時所有輸入優先走工程師指令解析（含 `/` 開頭與白名單 shell 風格指令），**不得先被 `intent.ts` 判成聊天／任務**；未知字串回白話指令錯誤＋`/help` 提示，不建立任務、不出成品。關閉工程師模式回一般模式後才走原意圖分流。**原型無後端，不執行真實系統 shell／檔案系統**，在報告誠實說明可執行範圍。所有指令說明與回應 zh/en。
- **手勢隔離（拖曳物件 vs 點擊開啟）**：物件 pointerdown 後移動 < 6px 且按放 < 350ms 視為點擊（人物→互動卡、盆栽→旋轉檢視、其他物件→旋轉檢視按鈕）；移動 ≥ 6px 視為拖曳（只移動位置，不放開點擊、不誤開卡片）；拖曳結束 200ms 內抑制 click 事件。e2e 以 CDP pointer 事件實測拖曳盆栽後 `plant-card`／`pot-viewer` 未被打開，且短點盆栽會開啟 `pot-viewer`。
- **驗收**：e2e 切換工程師模式 → `data-engineer="on"`、仍只有 1 個輸入框；輸入 `/help`（不出現任務、不出現意圖卡、成品數不變）、`/whoami`、`/scene kitchen`（`data-scene=kitchen`）、`/lang en`（介面變英文）、`/lang zh`、`/ai status`、`echo hello`、未知指令（白話錯誤）各得對應結果；`/reset` 第一段不清資料、`/reset confirm` 清空 `kw_*`；關閉後回一般模式且一般聊天／任務分流仍正常；拖曳 vs 短點手勢隔離實測；截圖 `stage4-engineer.png`；單元測試 `scripts/unit/engineer.test.ts` 覆蓋指令解析與錯誤。

### Demo 定案台詞

#### 11. 新開場 demo：視窗風暴→小精靈逐字台詞→視窗消失變成家→精靈自動隱藏
- **畫面**：開場先顯示一堆彈跳／堆疊的視窗、更新通知、看不懂的指令（DOM/CSS 模擬，雙語文字），使用者抱頭（場景角色或頭像抱頭姿態）；小精靈飛出到中央說**逐字**台詞（zh）：
  > 「哈囉！你是不是覺得現實生活中好像有太多AI工具一直不斷出現，而且還一直在持續增加，甚至還需要一直不斷地學習這些新工具，但是從現在開始，你不用再浪費時間了！這些你通通都可以不用學！就讓小精靈我來替你學習這些AI工具，你只要告訴我一聲，你有什麼需求，我就可以使用魔法變出來喔！你要永遠記得：『AI工具一直換，這個家永遠不會！而且一直在這裡陪伴你成長生活、一起變老！』」
  en 提供自然翻譯並保留標語 `AI tools keep changing, but this home never will!`；台詞分段顯示（可點擊繼續或自動播放，總長約 12–16 秒，可跳過），說完視窗風暴消失、場景變成家（客廳）；demo 結束小精靈**自動隱藏**。
- **驗收**：e2e 全新 localStorage 載入 → `demo-window-storm` 出現且 `demo-caption` 文字逐字等於 zh 定案台詞（正規化空白後完全比對）→ 結束後 `demo-window-storm` 消失、`scene=living`、`sprite[data-visible="false"]`、`kw_demo_seen=1`；截圖 `stage4-demo-storm.png`、`stage4-demo-sprite.png`、`stage4-demo-home.png`；en 版截圖／字串檢查（lang-e2e 或 e2e 切 en）。

### 報告

#### 12. 完成報告：工廠監督者、專案監督者、各工人完整模型版本、獨立評分（缺陷扣分）、手機連結、總花費、GitHub 自動更新
- 更新 `README-DELIVERY.md`（18 項逐條證據）、`HANDOVER-STATE.md`、`TDD.md`、`SDD-STAGE4.md`、`evidence/cost-evidence-stage4.txt`；報告列明完整模型版本／會話 ID、獨立評分（Qwen）、已知限制、手機連結（部署站＋本機）、總花費（工人免費／監督者付費／圖像免費、原始證據）；commit+push main 觸發 GitHub Pages，部署後對部署站重跑 e2e／語言／真連線／新功能實測。

### AI 帳號串接修正

#### 13. AI 帳號明顯常駐入口＋demo 後主動引導
- **實作**：topbar 新增常駐明顯按鈕 `data-testid="ai-account-btn"`「我的 AI 帳號／My AI account」（顯示已連結／未連結狀態點），不再只藏在控制卡；小精靈卡片可保留連結但非唯一入口。demo 結束後（或首次進入且未連結）主動顯示引導卡 `data-testid="ai-guide-prompt"`：白話說明「為什麼要串（小精靈與人物即時對話都用你的 AI 帳號）、費用用自己的 OpenRouter 額度、可以先跳過用示範模式」，按鈕「立即連結」／「先跳過（示範模式）」；跳過後可從 topbar 隨時再連。
- **驗收**：e2e 首次 demo 結束後 `ai-guide-prompt` 出現、含白話原因與「跳過」；topbar `ai-account-btn` 存在可點開；跳過後 `ai-guide-prompt` 消失且可再從 topbar 開啟帳號面板；截圖 `stage4-ai-entry.png`、`stage4-ai-guide-prompt.png`。

#### 14. OAuth 授權流程真的成功（修 bug）＋預設額度上限與到期日
- **修正**：
  - `exchangeCode` body 加 `code_challenge_method: 'S256'`（官方 Step 2 規格），並區分 400/401 等錯誤回傳白話原因。
  - `buildAuthUrl` 加 `key_label=Kukuwow Home`、`limit=5`（美元、正數 ≤2 位小數）、`expiration=30-days`（非 never）、`state`、`callback_url`、`code_challenge_method=S256`。
  - PKCE 儲存改 `localStorage`（`kw_oauth_pkce_v1`，TTL 10 分鐘）並相容讀取舊 `sessionStorage`；callback 頁處理 `code`/`state`/`error`，成功存金鑰、立即顯示「已連結」與白話訊息並自動以真金鑰試一題驗證；失敗顯示白話原因（拒絕授權／state 不符或過期／驗證失敗／網路），清理 URL 參數，絕不無聲失敗。
- **真實驗證**：修好後以 CDP 驗證授權 URL 參數齊全；實際導向 `https://openrouter.ai/auth?...` 官方頁，截圖 `screenshots/stage4-oauth-official.png` 並記錄實際 redirect URL；以 curl 測 `OPTIONS` 與假 code `POST /api/v1/auth/keys` 原始回應（400 Invalid code 顯示 CORS 可讀）；若環境無法完成真人登入按 Authorize，報告誠實列出已試方法／原始錯誤／官方頁截圖，並以第 5 項真金鑰聊天實測區分「聊天已真連線」與「OAuth 真人授權步驟待使用者按鈕」。同時用 mock callback 回歸測試驗證新 body（含 `code_challenge_method:S256`）、成功狀態、失敗狀態、state mismatch、error 參數、URL 清理、verifier 刪除。
- **驗收**：e2e 檢查 auth URL 含 6 個參數且 `limit=5`、`expiration=30-days`、`key_label=Kukuwow Home`、`code_challenge_method=S256`、`state`；mock 回跳驗證 request body 有 `code_challenge_method:"S256"`、成功後 UI 顯示已連結；失敗（400／state mismatch）顯示白話原因且 `ai-status` 仍為示範模式；`evidence/stage4-oauth-*.txt`、截圖 `stage4-oauth-guide.png`、`stage4-oauth-official.png`。

#### 15. 授權頁全英文解法：中文步驟＋欄位預填＋關鍵字翻譯
- **實作**：按下連結後**不立即跳轉**，先顯示雙語引導面板 `data-testid="oauth-guide"`：一步一步中文（英文介面則英文）說明，含關鍵字對照表：**Authorize=授權、Deny=拒絕、Credit limit=額度上限、Expiration=到期日**；明確告知名稱 `Kukuwow Home`、額度上限 `US$5`、到期日 `30 天` 已預先填好，使用者只需按紫色 **Authorize** 按鈕；顯示「我已了解，前往 OpenRouter」連結（`target="_blank"` 或同頁導向，同頁保留 PKCE 於 localStorage 可回跳）。回遊戲後立刻顯示成功／失敗白話原因。
- **驗收**：e2e 點連結按鈕 → 先出現 `oauth-guide`（無立即導頁）含四個關鍵字對照與預填值；按前往按鈕才得到 auth URL；截圖 `stage4-oauth-guide.png`（zh）與 `stage4-oauth-guide-en.png`。

#### 16. 中文引導動態示範畫面（模擬授權頁往下捲、框起紫色 Authorize 閃爍、看完才跳轉）
- **實作**：引導面板內嵌 **動態示範畫面** `data-testid="oauth-demo-anim"`：以 CSS/React 動畫模擬 OpenRouter 授權頁由上往下捲動（顯示已預填名稱／額度上限／到期日欄位），捲到紫色 **Authorize** 按鈕時以高亮框＋脈動閃爍標示並顯示提示「點這個紫色按鈕」；動畫約 4 秒（可用 `prefers-reduced-motion` 縮短，測試可用 `?oauthDemoMs=600`），**動畫播放完畢才啟用／顯示「前往 OpenRouter」按鈕**（`disabled` 直到 `data-demo-done="true"`）；雙語字幕跟隨語言。
- **驗收**：e2e 點連結後確認 `oauth-demo-anim` 播放中、`ai-auth-link` 在動畫完成前 disabled／不存在；等待動畫完成（測試鉤縮短）後才可按；截圖動畫中段 `stage4-oauth-demo-anim.png`；`data-demo-done="true"`。

#### 17. 連結帳號動態引導影片國際化（至少繁中、英文，架構預留其他語言）
- **實作**：引導動畫／步驟文字全部由 `src/lib/i18n.ts` 字典取得（zh／en 完整，`DICTS` 型別預留 `ja`/`ko` 擴充方式）；跟隨裝置語言（`detectLang`）自動切換，不寫死中文；`lang-e2e.mjs` 以 `--lang=zh-TW` 與 `--lang=en-US` 實測引導動畫文字與截圖。
- **驗收**：`evidence/stage4-lang-check.txt` 含 zh/en 引導文字比對；截圖 `stage4-oauth-guide-zh.png`、`stage4-oauth-guide-en.png`。

#### 18. 所有畫面文字和影片內容全部國際化（介面、卡片、台詞、引導影片、通知）
- **實作**：全面掃描新舊 UI 字串（含 demo 台詞、工程師模式、物件名稱、植物卡、人物卡片、AI 引導、錯誤訊息、通知文案、aria-label／placeholder）；`i18n.ts` zh/en 對齊；通知腳本／報告提醒文字雙語；`lang-e2e.mjs` 擴充檢查主要新畫面（demo、工程師模式、AI 帳號引導、人物卡、植物卡、物件名）在 zh/en 皆無寫死單一語言（例如英文模式不得出現中文介面字，除語言切換提示外）。
- **驗收**：`lang-e2e` 對本機與部署站皆 PASS，輸出 `evidence/stage4-lang-check.txt`、截圖 `lang-zh-390x844.png`、`lang-en-390x844.png`、`stage4-ai-guide-en.png`；原始碼掃描報告（`evidence/stage4-i18n-audit.txt`）列出新增 key 數與硬編碼檢查結果（殘留合理項如品牌名／語言名稱除外並註明）。

---

## 2. 模組化與檔案邊界
| 模組 | 檔案 | 職責 |
| --- | --- | --- |
| 場景與方向素材 | `src/lib/scenes.ts` | 5 場景 × 4 方向路徑、物件清單、顯示開關 |
| 世界物件與存檔 | `src/lib/world.ts`（新） | 物件定義、位置/角度正規化、`kw_world_v1` 讀寫、匯出相容 |
| 場景 UI | `src/components/GameWorld.tsx` | 4 方向 360 轉場、物件圖層、拖曳、單物件/盆栽旋轉檢視、嘴型層、植物文字卡 |
| 嘴型動畫 | `src/components/MouthLayer.tsx`（新） | 3 段嘴型分層與說話輪替 |
| 工程師模式 | `src/lib/engineer.ts`（新） | 安全指令解析與執行結果（純函式可測） |
| 主控 | `src/components/KukuwowHome.tsx` | 新 demo、AI 帳號入口/引導/OAuth、工程師模式切換、人物互動、控制卡、國際化 |
| OAuth/聊天 | `src/lib/openrouter.ts` | `buildAuthUrl` 新參數、`exchangeCode` 補 `code_challenge_method:S256`、localStorage PKCE、聊天 |
| 儲存 | `src/lib/storage.ts` | 新增 `kw_world_v1`、PKCE localStorage、匯出/清除涵蓋 |
| 字典 | `src/lib/i18n.ts` | 全部新字串 zh/en |
| 素材 | `public/assets/stage4/**` | 20 方向背景、物件 4 視角、人物 3 套服裝、盆栽 4 視角＋種子俯視 |
| 測試/證據 | `scripts/e2e.mjs`、`scripts/lang-e2e.mjs`、`scripts/seam-check.py`、`scripts/stage4-live-chat.mjs`、`scripts/stage4-oauth-live.mjs`、`scripts/unit/*.test.ts`、`scripts/mouth-modularization-audit.mjs` | 全部可重跑 |

## 3. 美術與素材生成規格（免費模型、可追溯）
- 模型：優先 `openrouter/bytedance-seed/seedream-5-5`（cost=0），備援 `openrouter/tencent/hy-world-2.1-panorama`、`openrouter/qwen/qwen-image-2.1-turbo`、`opencode/muse-image-2.0`；**禁止使用付費預設 `riverflow-v2.7-pro`**。
- 5 場景 × 4 方向：每場景以同一段房間描述＋「direction: facing north/east/south/west wall」生成 4 張；風格參考 `assets-src/stage3/living.webp`／`kitchen.webp`／`projects/kukuwow/06-anime-watercolor-hybrid.jpg`；每張檢查無文字／浮水印／扭曲，不合格重畫；壓縮 WebP 單張上限依 §6（≤150KB）、16:9。
- **固定素材清單（總數固定，不事後縮水）**：
  - 場景方向背景：5 場景 × 4 方向 = **20 張**（`assets/stage4/{scene}/{front,right,back,left}.webp`）。
  - 家具：5 場景 × 固定 3 件 = **15 件** × 4 角度 = **60 張**（每件一張 2×2 四視角 sprite sheet 生成後切圖，共 15 次生成）。
    - 客廳：沙發 sofa、落地燈 floorlamp、吉他 guitar。
    - 臥室：床 bed、床頭櫃 nightstand、書櫃 bookshelf。
    - 廚房：冰箱 fridge、餐桌 diningtable、吊燈 pendantlamp。
    - 浴室：浴缸 bathtub、洗手台 sink、置物架 shelf。
    - 庭院：盆栽 pot、池塘邊石 pondrock、涼亭 pavilion。
  - 人物：男女各 3 套服裝（cardigan／tee／stripe）× 4 角度 = **24 張**（6 次 2×2 sheet 生成，以既有 `char-male.webp`／`char-female.webp` 為參考）。
  - 貓狗：2 隻 × 4 角度 = **8 張**（2 次 2×2 sheet，以既有 `pet-cat.webp`／`pet-dog.webp` 為參考）。
  - 盆栽植物階段：4 階段（seed／sprout／bud／bloom）× 4 角度 = **16 張**（4 次 2×2 sheet）＋種子俯視（泥土上的種子）**1 張**；花圃 5 種種子以文字標籤／盆栽花色層區分，盆栽本體共用 4 階段素材（報告註明）。
  - 小精靈：4 角度 = **4 張**（1 次 2×2 sheet，以 `public/assets/sprite.webp` 為參考）。
  - **合計 49 次生成、133 張成品圖**；全部用免費圖像模型（cost=0）。每張生成最多 3 次重畫；sprite sheet 切圖對齊檢查（四格大小一致、主體置中、透明去背乾淨）失敗最多重畫 3 次，仍失敗換下一個免費模型；每張記錄於 `evidence/stage4-image-gen-log.txt` 與 `evidence/stage4-assets.txt`（含檔案清單、SHA-256、尺寸、大小、檢查結果）。
- 物件：以 2×2 四視角 sprite sheet（front/right/back/left）生成後切圖、純綠底 chroma-key 去背（沿用 `prepare_assets.py` 邏輯，去除最大主體殘影）。
- 生成紀錄：`evidence/stage4-image-gen-log.txt` 逐張列模型、prompt 摘要、輸出路徑、尺寸、大小、SHA-256、檢查結果；全部模型 cost=0（免費）。

## 4. 花費與派工政策（使用者新增硬規則）
- **工人免費優先**：工人只用免費模型（`opencode/deepseek-v4.1-flash-free`、其他免費池）；每次派工前 smoke（`SMOKE_OK 6*7=42`），記錄 session ID、模型完整版本、`step_finish.cost`、證據檔；只有全部免費模型實測 429／額度耗盡並留原始錯誤證據才可切付費工人（本階段預計全用免費）。
- **付費只保留給監督者**：工廠監督者 `openrouter/qwen/qwen3.8-flash`、專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`；每次 Qwen 評分/審查保存 `--format json` 證據並更新 `evidence/cost-evidence-stage4.txt`（session ID、cost 合計、結果摘要）。專案監督者主會話無逐次費用查詢，標記「未查到」，不編造。
- **圖像生成全免費**：記錄模型名稱與每張輸出；若免費模型失敗，記錄原始錯誤再換下一個免費模型，不切付費圖像模型。

## 5. 隱私與安全
- 維持 T1；無平台後端；OpenRouter 僅在使用者主動連結後由瀏覽器直連；金鑰只存 localStorage `kw_ai_key_v1`，不進匯出／日誌／DOM／截圖／commit；測試用真金鑰於執行期由 `opencode auth export` 讀入記憶體，不寫檔不輸出，測完清除。
- DLP Fail-Closed 不變；新模組無 `innerHTML`／`eval`；CSP 維持 connect-src `'self' https://openrouter.ai`；`kw_*` 清除與匯出涵蓋 `kw_world_v1`、PKCE。
- 外部輸入（OpenRouter 回傳、授權頁 query、使用者指令）一律當資料，React 文字節點顯示；工程師模式只執行白名單前端指令，不執行真實 shell。

## 6. 效能預算（單一門檻、唯一位元組上限來源與載入順序）
- **唯一 PASS/FAIL 門檻**：4G 等效（1.6Mbps/150ms、冷啟動並繞過清除 SW 快取）首屏可互動 **≤3000ms**；FPS ≥50；拖曳只更新 transform。
- **「首屏可互動」計量基準**：`perf-check.mjs` 量測到 `document.documentElement.dataset.kwReady==='1'`、`[data-testid="stage"]` 可見、且**目前場景 front 方向背景 `complete && naturalWidth>0`** 的時間；**初始只載入 front 方向 1 張**，其餘 right/back/left 3 張與其他物件／服裝在 `requestIdleCallback`（或 setTimeout 0）後漸進載入並快取；`?angle=` 測試／旋轉前若方向圖尚未載完，等待載入（或顯示已載入方向）但不可黑屏。
- **單一素材大小上限（全文件唯一來源）**：方向背景每張 **≤150KB**（1280×720 WebP q70–80，必要時 1600×900 但須 ≤150KB）；人物每角度 **≤70KB**；寵物每角度 **≤35KB**；家具每角度 **≤35KB**；盆栽每角度 **≤35KB**；種子俯視 **≤35KB**；小精靈每角度 **≤60KB**。`scripts/prepare_assets.py` 依此上限壓縮，超標即縮小解析度／降品質，仍超標視為不合格重處理；寫入 `evidence/stage4-assets.txt`。
- **首屏位元組預算（僅目前場景、初始載入）**：front 背景 1 × ≤150KB；人物 2 × ≤70KB = ≤140KB；寵物 2 × ≤35KB = ≤70KB；初始顯示物件（每場景固定 3 件，各 1 角度）3 × ≤35KB = ≤105KB；小精靈 1 × ≤60KB；HTML+CSS+JS gzip ≤180KB → **初始總量 ≤705KB**。**「首屏可互動」關鍵資源集＝HTML/CSS/JS gzip ≤180KB ＋ front 背景 ≤150KB（合計 ≤330KB，1.6Mbps/150ms RTT 理論約 1.8s，符合 ≤3000ms 門檻）**；人物／寵物／物件／小精靈圖與其餘 3 方向背景為漸進載入（不阻塞 `kwReady` 判定），若實測 >3000ms 則先延後非關鍵圖或再壓縮，重測最多 3 輪。其餘 3 方向背景、其他角度／服裝／物件於首屏可互動後 lazy 載入。
- 手機 390×844 無裁切／溢出／遮擋、主要按鈕 ≥44px。

## 7. 測試策略與驗收
- 單元測試：新增 `engineer.test.ts`、`world.test.ts`、`openrouter` 參數測試（若可行）＋既有 68 項維持 PASS（總數 ≥85）。
- e2e（`scripts/e2e.mjs`，整合舊回歸＋第四階段新增，至少 100 項）：涵蓋第 1–18 項自動斷言與截圖；離線 mock 僅作回歸，另以 `scripts/stage4-live-chat.mjs` 做真連線測試；`scripts/stage4-oauth-live.mjs` 做官方授權頁導向／截圖／curl 錯誤證據。
- `scripts/seam-check.py` 更新：4 方向差異＋359/0 相似度＋無黑邊；`scripts/lang-e2e.mjs` 擴充新畫面雙語；`scripts/mouth-modularization-audit.mjs` 更新為驗證嘴型圖層存在與連續截圖像素差；`scripts/perf-check.mjs`、`brightness-check.py` 維持 PASS。
- 工廠監督者 Qwen：SDD 評分 ≥95 PASS 才派工；驗收／交付獨立評分 L2 ≥93，明顯視覺缺陷必扣分，未達標修正複評。

## 8. 部署與交付
- GitHub Pages `https://shen-yang-tw.github.io/ai-template/`（push main 自動 workflow）；本機 `setsid nohup python3 scripts/serve.py 8931 0.0.0.0`（PID／日誌記錄，keepalive PASS）；部署後對部署站重跑 e2e／語言／新功能／真連線（不把金鑰帶到部署站，真連線測試可用部署站頁面＋本機憑證經 CDP 暫存後清除）並截圖。
- 交付前：`frontend_stack_check.py`、`full_factory_gate.py`、`hardgate_check.py`、`server_keepalive_check.py`、`run_all_gates.py --sdd SDD-STAGE4.md --notify` 11/11 PASS、手機通知實送（公開提醒）；更新 README-DELIVERY／HANDOVER-STATE／TDD／cost-evidence；最終 commit+push+watch 部署、部署站 HTTP 200。

## 8.5 風險與退場（升級處置）
1. **免費圖像模型批量失敗／風格不一致**：每張素材最多重畫 3 次（不同提示詞／不同免費模型：`seedream-5-5` → `hy-world-2.1-panorama` → `qwen-image-2.1-turbo` → `muse-image-2.0`），每次保留錯誤與輸出紀錄於 `evidence/stage4-image-gen-log.txt`。**風格一致性量化基準**：以參考圖 `assets-src/stage3/living.webp` 為基準，每張方向圖需同時滿足：①16:9、無文字／浮水印（人工目視＋OCR/視覺檢查）；②HSV 平均飽和度 0.08–0.45、平均亮度 105–215；③與參考圖色彩直方圖相似度（32 bin RGB 交集）≥ 0.45；④與同場景其他方向平均像素差 > 20；⑤人工美術檢查（水彩動漫風、無變形、家具不重複）通過。不通過即重畫，最多 3 次；若同一場景 3 次仍不通過，改換下一個免費模型重跑；**若全部免費模型皆失敗或額度暫時用完**：依使用者已明確允許「等額度／換免費模型」，記錄全部原始錯誤後採「稍後重試（重排時間）」或改以既有 AI 生成圖（限客廳／廚房）＋其他場景先完成功能，並在報告明確列為未完成素材，**不得用 SVG 向量或鏡像冒充**、不得未經同意改付費圖像模型。
2. **4 方向無鏡像／接縫語意重複不達標**：`stage4-direction-audit` 或 `seam-check.py` FAIL → 重畫該方向最多 3 次；仍 FAIL 列為視覺缺陷並在評分大幅扣分，不得交付稱完成。
3. **效能超標（>3000ms）**：先降低方向圖解析度／品質（維持 §6 單一上限 ≤150KB）、初始只載入 front 圖其餘 3 方向與非關鍵物件延後載入（與 §6 一致）、移除不必要預載，重測最多 3 輪；仍超標則列為退回分類「效能」並由專案監督者修正。
4. **OAuth 真人授權無法自動完成**：依 `HANDOVER-STAGE4.md` 3.1 執行到官方頁截圖＋curl 證據＋真金鑰聊天實測，報告精確區分「真連線聊天已實測」與「OAuth 真人按 Authorize 待使用者」，不得 mock 冒充成功。
5. **工人免費模型 429／額度耗盡**：先切下一個免費模型（`opencode/iceman-free` 等）並留原始 429 證據；全部免費實測耗盡才可依 `factory/QUOTA.md` 切付費工人（且仍須遵守付費只給監督者政策，必要時由專案監督者親自執行）。
6. **評分 3 次未過**：依 `factory/SCORING.md` 改由專案監督者親自修正、工廠監督者複核；每次退回依分類（指令不清／模型能力／工具限制／效能／合規／驗證）記錄。

## 9. 預設值與差異（直接採用、不詢問）
- OAuth 預設：`key_label=Kukuwow Home`、`limit=5`（US$5）、`expiration=30-days`、`code_challenge_method=S256`、PKCE TTL 10 分鐘存 localStorage。
- 工程師模式為前端安全指令集（不執行真實系統 shell；原型無後端），報告明列可執行指令與限制。
- 嘴型動畫採分層唇形（3 段）＋說話輪替；若免費圖像模型能穩定產出對齊幀則改用生成幀；以連續截圖與像素差證明。
- 4 方向 360 採 4 張獨立方向圖交叉轉場（非同一張鏡像、非真 3D 建模）；0/90/180/270 各為不同方向圖；方向交界以淡化避免硬接縫。
- 物件 360 以每物件 4 方向素材切換（+盆栽種子俯視）呈現，非 3D 模型渲染。
- 測試鉤：`?angle=`、`?oauthDemoMs=`、`?scene=`（若需要）、`?clock=`、`?day=`、`?gardenDay=`、`?date=`、`?ambient=`、`?spriteHide=` 僅供測試與截圖，不影響正常資料；文件列明。
- 無實機手機（Chrome headless 390×844 模擬）與 OAuth 真人登入限制照實揭露，不冒充完成。
