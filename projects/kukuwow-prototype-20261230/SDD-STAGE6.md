# SDD-STAGE6 — 酷酷窩第六階段「視覺與體驗 12 項修正」規格說明書

> 撰寫者：專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（工作會話 `ses_d3af020bdffed7itQ0JvD2vrry`）
> 承接：第五階段已上線（commit `ed3b57d`，部署 `https://shen-yang-tw.github.io/ai-template/`，規格 v5 97 PASS、驗收 93 PASS、交付 94 PASS）。
> 依據：使用者第六階段 12 項修正要求、`HANDOVER-STATE.md`、`factory/SCORING.md`、`factory/SECURITY-AND-MODELS.md`、`factory/QUOTA.md`。
> 政策：**工人只能用免費最強模型（`opencode/deepseek-v4.1-flash-free`），不准付費工人；付費只給兩位監督者；花費逐項附證據。本階段視覺由專案監督者親自重做（必要時由免費工人協助非視覺測試/整理）。**
> 硬原則：12 項每項附截圖與動畫/錄影（WebM 或 GIF/連續截圖）證據，缺一項即退回；不逐條問使用者；做不到附原始錯誤並誠實標未完成，禁止假裝。

## 1. 全景無縫、移除半透明矩形與上下空帶、每場景獨立辨識、浴室提示
- 5 場景各一張新的 2:1 equirectangular 全景（2048×1024 或 1024×512，WebP ≤300KB）；**畫面由場景內容填滿上下，不得有模糊上下空帶、不得有半透明矩形覆蓋、不得有 4 格拼接硬縫**；每場景獨立生成、互不重複（SHA 互異、平均色/邊緣差可量測）。
- 以左 6–8% 與右 6–8% 交叉循環混合消除左右接縫；`seam_continuity=1-|edge_diff|/255 ≥0.92`、上下邊緣平均亮度 ≥25、無整條模糊帶（中央與上下 15% 區域邊緣能量/標準差 > 門檻）。
- 移除 `window-tint` 矩形與 `.style-overlay` 半透明矩形覆蓋；改以全場景一致的漸層光線/濾鏡（見第 9 項）。
- `PanoramaScene` 使用 Photo Sphere Viewer；各場景 `data-scene` 不同、背景檔 URL 不同；拖曳 yaw 改變 ≥30°。
- 切換到浴室（無角色）時顯示明確提示（例如「浴室裡沒有人，先讓小精靈陪你聊聊吧」），`data-testid="bathroom-empty-hint"` 可見且 zh/en 國際化；切離浴室消失。

## 2. 人物腳底對齊地面加陰影、不准踩家具圖示、家具做場景物件
- 每個場景定義地板線 `floorY`（約 80–86% 高度）；人物 anchor `y` = 腳底接觸點，CSS transform `translate(-50%, -100%)` 使人物底部恰好落在 anchor；contact-shadow 橢圓置中於腳底（bottom 0 附近）並可量測與人物 rect 底部重疊。
- e2e 量測每個角色 rect 底部誤差 ≤ 6px 於地板線、shadow 存在且落在腳底附近；人物不得與家具物件 rect 重疊（intersection width/height = 0）；家具/盆栽皆為場景物件（`data-world-object`、`data-object-type`），有預設位置、可點擊/360 檢視、不壓人物。
- 家具排列於場景左右/前景邊緣，人物在開闊地板中央；各場景家具與人物位置不同。

## 3. 重做臉部圖層：眨眼、嘴型、膚色正常，不准黑條黑洞
- 重建 Spine 圖層（`scripts/build_spine_assets_v6.py`）：head 保留原始完整五官；eyes-open 不疊黑塊；eyes-closed 以**與周圍臉部一致的膚色**（取臉頰/額頭亮部膚色中位數）填補眼區域 + 細棕色閉眼弧線；mouth-closed 不畫黑線（沿用原圖微笑）；mouth-half / mouth-open 以自然玫瑰色小嘴形（寬度 ≤ 臉寬 35%、無黑底/黑洞/黑條），膚色與臉部色差 ΔE 小。
- Spine 動畫：`idle`、`blink`（eyes-open→eyes-closed→eyes-open）、`speak`/`respond`（mouth-closed→half→open 循環）、`sit`、`walk`、`together`；PixiJS 8＋spine-pixi-v8 實際 canvas 渲染；眨眼 data-blink 暫態與嘴型 slot 狀態可由 e2e/截圖驗證。
- 截圖：角色臉部放大圖（idle 閉嘴、half、open、blink）四張＋量測臉部區域亮度/膚色像素（不得有連續黑條/黑洞：深色像素比例低於門檻、無大於 N px 的純黑連通區）。
- 膚色/髮色/服裝自訂套用後臉部仍正常，不出現灰塊/黑塊。

## 4. 貓狗獨立名字與卡片、命中區不重疊、餵食撫摸有動畫
- 自訂資料新增獨立名字：`pet.names = { cat, dog }`（預設 小橘 / 旺財，en: Mikan / Lucky；舊資料相容回退 `pet.name`）；場景貓、狗標籤與卡片各自顯示自己的名字。
- 點貓開 `pet-card-cat`、點狗開 `pet-card-dog`（`data-testid="pet-card"` `data-pet-id`），卡片含名字、種類、狀態、餵食/撫摸按鈕與心情；卡片定位不遮角色（rect 不與人物重疊）。
- 命中區：貓、狗 `.actor-obj` rect 不重疊（e2e 量測交集為 0），且間距 ≥ 8px；貓狗各自 pointer 事件正確切換卡片與對話對象。
- 餵食（`pet-feed-btn-cat/dog`）與撫摸（`pet-pet-btn-cat/dog`）觸發可見動畫：Spine `respond`/跳躍＋CSS keyframes（`data-action="eat-happy"`、`"purr-nuzzle"`）＋愛心/食物粒子＋叫聲事件＋心情/親密度增加；連續截圖像素差 >0.05 並有 GIF/WebM。

## 5. 植物真盆栽有綠葉、澆水按鈕、360 置中
- 以程式水彩分層重繪 6 種植物（rose/sunflower/lavender/tomato/herb/succulent）× 4 階段（seed/sprout/bud/bloom）× 8 角度：真實盆器（terracotta/ceramic/wood/white/blue 依自訂盆色）＋土＋綠莖綠葉＋花苞/花朵；不得只是色塊或空盆；盆栽 leaf 像素綠色比例 > 8%。
- 場景盆栽顯示綠葉（非家具圖示），有接觸陰影、落在盆位；點盆栽直接開 360 檢視卡，卡片內 8 格 sprite 環繞置中（sheet rect 中心與 stage 中心誤差 ≤2px）、拖曳旋轉 frames 改變、無角度按鈕。
- 植物卡（含室內盆栽）有**澆水按鈕** `data-testid="water-plant-btn"`：點擊後葉片澆水動畫（`data-watered=true`、水滴 CSS 動畫）、顯示「已澆水 / 上次澆水時間」、狀態存 `kw_house_water_v1` 或花園 plot.wateredAt；植物卡只文字（除 360 sprite），不遮角色。
- 花園 3 盆栽可播種各類種子並依天數長出對應綠葉與花。

## 6. 換衣服與客製化真生效並預覽保存
- 角色 5 種服裝（cardigan/tee/stripe/hoodie/dress）各有實際不同的 Spine 素材（`public/assets/stage6/spine/{male,female}-{outfit}.*`），選不同服裝場景中角色 atlas/外觀真的改變（截圖像素差 > 門檻）；`data-outfit` 同步。
- 髮色/膚色/髮型/身高/年齡/聲音：套用後場景角色有可量測的視覺差異（髮色/膚色 CSS 變數與濾鏡或分層疊色，不以整張角色染色冒充；至少角色頭部/身體色彩區域像素平均色改變）；`data-hair-color/data-skin-tone/data-hair-style/data-body-type/data-voice` 同步。
- 自訂面板 `customize-panel` 即時預覽（實際角色圖/縮圖反映選項，不是只有 emoji）；「完成並套用」後保存 `kw_customize_v1`，重整後仍在場景與面板生效；匯出備份含 customize。
- 寵物 species（cat/dog/rabbit/bird/hamster）與毛色/花紋、植物 species/pot/growth/name 即時套用於場景物件；截圖 `stage6-customize-*.png`。

## 7. 聊天依人設回應不准罐頭、一起做事有共同動作
- 角色（男/女）各有固定 persona 特質（男：沉穩、愛茶與書、慢熱；女：溫柔、愛園藝與音樂、活潑）；system prompt 保持固定字串（不插外部輸入），名字/關係/活動/persona/最近 6 輪記憶全部放 user `<UNTRUSTED_DATA>` JSON 並 sanitize；有 AI key 時真呼叫 OpenRouter，回覆風格需符合 persona；無 key／離線時以 persona×關鍵詞×時段×親密度×變化的本機回應（同一問題連續問不得連續相同，至少 4 種變化），且標示「示範模式」不冒充 AI。
- 人物記憶寫入 `kw_char_memory_v1`（每角色 10 輪）並在下一輪 user UNTRUSTED_DATA 帶入；提示詞注入防護沿用並 e2e 驗證。
- 小精靈聊天 persona（貼心小幫手、愛用可愛語氣）也有至少 4 種非罐頭示範變化；真 AI 時 system 固定、外部資料包 UNTRUSTED_DATA。
- 「一起做事」`do-together-btn`：依目前對象觸發共同動作：人物→雙人一起喝茶/看書（兩個角色 Spine `together`/respond 動作、杯中蒸氣/書本/音符等共同動畫、共用 bubble、親密度+1、畫面 `data-together="tea|read|music"`）；寵物→一起玩球/散步（寵物跳躍＋愛心＋人物彎身動作）；小精靈→一起整理（小精靈盤旋＋任務提示）。動畫至少 2.5 秒，連續截圖像素差 >0.05 並有 GIF/WebM。

## 8. 小精靈召喚即切對話對象、顯示隱藏行為一致
- 按 `call-sprite-btn`（或小精靈召喚動作）後**立即** `activeTarget='sprite'`：關閉人物/寵物互動卡與 target-chip 回到小精靈、清空其他對象的殘留焦點、底部 placeholder 變回小精靈輸入提示、輸入訊息走小精靈流程；`data-testid="active-target"` 即時為 `sprite`。
- 小精靈顯示/隱藏一致：`hideSpriteNow`（控制卡隱藏/工程師 /sprite hide/隱藏按鈕）→ `spriteShown=false`、ambient 停止、phase idle、bubble 清空、`data-sprite-visible=0`；召喚→顯示、phase respond、bubble 召喚台詞；ambient 短暫路過仍 `data-visible=false`、`data-ambient=true`；spriteHide 參數在回覆後自動隱藏且 state 一致。e2e 驗證三種入口 state 一致。

## 9. 夜間整場景光影一致
- 移除 `.window-tint` 矩形與 `.style-overlay` 半透明矩形；以覆蓋整個場景（全景＋世界圖層）的一致光影處理：`data-period=night` 時全景 canvas 與家具/人物圖層套用同一組濾鏡（`filter: brightness(0.72) saturate(0.86) contrast(1.04) hue-rotate(-12deg)` 等級，數值可微調但全景與世界圖層必須同一濾鏡/亮度比），並疊加全屏一致夜色漸層（非矩形）＋多個柔和暖色燈光光暈（徑向漸層，non-rect）；`data-period=evening/morning/day` 也有各自一致光影。
- e2e 量測：夜景平均亮度/對比與日景不同且全景與人物圖層亮度比相近（差異 <8%）；無 `.window-tint` 矩形可見；截圖 `stage6-night-*.png` 手機與桌機、GIF 日夜切換；切場景/切時段光影一致不破圖。

## 10. 狀態膠囊不溢出、卡片不遮角色、圖層規範統一
- `.life-status` 狀態膠囊（含天氣/時段/陪伴天數）在 320px、360px、390px、430px 寬度與字體放大 1.2x 時：rect 完整在視窗內、`scrollWidth <= clientWidth + 1`、`textOverflow !== ellipsis`、換行 ≤2 行、不與 scene-rail/topbar 重疊；桌面 1440×900 同樣不重疊。若空間不足隱藏次要資訊僅留必要文字，不得截斷。
- 卡片（人物互動卡、寵物卡、小精靈泡泡/控制卡、target-chip、toast）開啟時不得遮住任何角色/寵物主體 rect（e2e 檢查交集，或滑鼠可點角色仍可命中）；手機直式卡片不超出視窗且不遮 dock；重要角色保持可見可點。
- 圖層統一：CSS 變數 `--z-pano:0; --z-furniture:6; --z-actors:12; --z-foreground:18; --z-hud:40; --z-float:60; --z-modal:120; --z-spinner:140;`；topbar/rail/dock/target-chip 皆 ≤60；modal backdrop ≥120；ObjectSpinner ≥140；卡片開啟時固定按鈕 pointer-events:none 且變暗；e2e 驗證 z-index 順序與 elementFromPoint。

## 11. 商店補圖價格、移除工程術語
- 商店 `shop-panel` 官方區 3 項與使用者創作區每項卡片皆有代表縮圖（`<img>` 載入成功、非空白，official 用 `assets/stage6/shop/*.webp`，user 用品類對應縮圖）＋清楚價格標籤（官方：80–120 貝殼幣或免費；使用者：0 貝殼幣/創作者分享），`data-testid="shop-price-{id}"`、`data-price`。
- 移除面向使用者的工程術語：不出現 `read:own`、`write:own`、`ui:overlay`、`kw_pkg`、`scope`、`payload`、`manifest`、`skeleton`、`成品包`（zh 改「作品/商品」；en 改 `item`/`creation`）、`版本歷史` 可留白話「舊版」；權限說明改白話（「只會用在這個小天地，不會讀你的其他資料」）。內部程式欄位不變（相容 Stage5 安全模型）。
- 安裝/移除/更新/回復流程維持不變且 e2e 通過；商店 zh/en 全翻譯，無殘留中文/英文工程字。

## 12. 完整國際化無殘留中文
- zh/en 字典 `i18n.ts` 所有新增/既有可見文字 100% 對齊；en 模式首頁、五場景（含浴室提示）、六圓鈕 aria-label/title、狀態、商店（官方/使用者/權限說明/價格/按鈕）、自訂面板、人物卡、寵物卡、小精靈控制卡、氣泡、toast、錯誤／額度提示、植物卡、節日、時間、成長，全部不得出現中文殘留（品牌「酷酷窩」與使用者自訂名稱/寵物名字（若使用者輸入中文）除外；預設寵物名 en 顯示 Mikan/Lucky）。
- 新增 `scripts/stage6-i18n.mjs` 以 Chrome `--lang=en-US` 開啟部署站/本機，互動打開各面板並掃描可見文字（含 aria-label/title/placeholder）不得含 CJK；zh-TW 檢查對應中文存在。`evidence/stage6-i18n-audit.txt` 記錄字典缺鍵數 0（zh/en keys 對齊）。
- 既有 Stage4/5 lang-e2e 仍 PASS。

## 13. 測試與證據計畫
- 新增 `scripts/e2e-stage6.mjs`（Chrome headless CDP 1440×900＋390×844，涵蓋以上 12 項，每項 3–8 斷言，總 ≥60 checks）：全景載入/2:1/無空帶/無半透明矩形/場景互異/浴室提示；腳底/陰影/不踩家具；臉部圖層/眨眼/嘴型/無黑洞；貓狗獨立名字卡片/命中區/餵食撫摸動畫；植物綠葉/澆水/360 置中；客製化各項真實套用/預覽/保存；人物/小精靈人設非罐頭/一起做事共同動作；召喚切換/顯示隱藏一致；夜景濾鏡一致；膠囊不溢出/卡片不遮角色/z-index；商店縮圖/價格/無工程術語；en 無殘留中文。
- 截圖/錄影：每項至少 2 張截圖或 1 段 GIF/WebM（`screenshots/stage6-*.png/.gif`），含手機直式五場景、臉部放大、寵物餵食撫摸、植物澆水/360、自訂換裝、一起做事、召喚切換、日夜對照、商店、英文全頁。
- 單元測試：更新/新增 stage6 純函式測試（寵物雙名字/人設回應變化/澆水/國際化字典對齊/商店文案無工程術語），`node --test` 全 PASS。
- 部署：GitHub Pages push main 自動部署，部署站重跑 e2e-stage6、i18n、真連線寵物/人物聊天；文件 `README-DELIVERY.md`、`HANDOVER-STATE.md`、`TDD.md`、`evidence/cost-evidence-stage6.txt`；Qwen 規格/驗收/交付評分（L2≥93），修正退回至通過；`run_all_gates.py` 11/11 PASS＋手機通知。
- 每項證據表列於交付報告；缺任一項證據即退回重做。

## 14. 預設值與限制
- 全景來源：優先免費 HF Space 生成 5 張單張 2:1；若免費模型不可用/生成失敗，以既有 4 方向 Scene 圖重新投影/去背帶擴展並記錄原始錯誤，仍須達成無空帶/無矩形/接縫連續；不稱真 360 相機實拍。
- 角色服裝/臉部素材由程式分層重繪（非付費生成）；ISO 國際化 zh/en；隱私維持 T1（照片 T2-Local）；無平台後端與跨裝置雲端同步維持未完成（沿用 Stage5 SDD v5 釐清）；語音實機維持未完成並附實機步驟。
- 所有測試鉤沿用（`?scene=`, `?clock=`, `?day=`, `?ageDay=`, `?date=`, `?voiceDemo=1`, `?spriteHide=`）僅供驗收。

---

## 15. v1.1 修訂（2026-12-30）：量化門檻與授權／派工說明（分類：指令不清）

1. **「視覺由專案監督者親自重做」授權與評分獨立性**：本階段使用者原話「第六階段修正，視覺由專案監督者親自重做」，屬使用者直接指派專案監督者執行視覺工作；非視覺之純邏輯/測試/國際化整理若需派工，仍只派免費最強工人 `opencode/deepseek-v4.1-flash-free`（weak，cost 0），嚴禁付費工人。**工廠監督者 `openrouter/qwen/qwen3.8-flash`（strong）維持獨立規格／驗收／交付評分（非執行者、不同家族）**；專案監督者 `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong）≠ 工廠監督者，符合登記檔 `factory/supervisor-registry.md` 與 `factory/model-strength.json`；開工前四項閘門已 PASS（`evidence/stage6-preflight.txt`）。若使用者要求「監督者親自重做」與一般「監督者≠工人」規則字面衝突，以使用者最新明確指派為準，並以工廠監督者獨立評分作為制衡；此項記錄於 HANDOVER-STAGE6。
2. **第 1 項具體門檻**：全景 2048×1024 或 1024×512、2:1、WebP ≤300KB；上 15% 與下 15% 區域各自亮度標準差 **≥ 10**（0–255）且 Laplacian variance **≥ 60**；不得出現任一 32px 高橫帶亮度標準差 **< 6**（視為空帶）；左右接縫 `1 - |edge_diff|/255 ≥ 0.92`；四邊平均亮度 ≥ 25；5 場景 SHA 256 互異且兩兩平均像素差 **≥ 15**。若免費生成失敗改以 4 方向圖投影備援，仍須全部滿足上述門檻且 SHA 互異（來源圖本就不同）；HF 生成優先，備援僅在免費模型失敗且記錄原始錯誤時啟用。
3. **第 3 項具體門檻**：以臉部 ROI（角色頭部 bbox 內含眼/嘴區域）量測：(a) 閉眼/膚色貼片區域中位 RGB 與臉頰中位 RGB 最大通道差 **≤ 25**；(b) 閉眼/閉嘴/半嘴/張嘴四狀態臉部 ROI 中亮度 < 50 的像素比例 **≤ 10%**；(c) 臉部 ROI 內不得有面積 > **0.4% ROI** 或外接框 > **12×12 px** 的亮度 < 30 連通深色區塊（頭髮邊緣除外；以眼/嘴子區域內判定）；(d) 張嘴形狀寬度 **≤ 臉寬 35%**、高度 ≤ 臉高 20%、填色亮度中位 **≥ 60**（非純黑）；(e) 眨眼時 eyes-closed 差異像素集中於眼區域且眼睛開/閉狀態截圖差 > 0.5（角色 ROI）。
4. **第 6 項具體門檻**：換服裝後角色 ROI 截圖平均像素差 **≥ 8**（0–255）；髮色/膚色改變後頭部 ROI 對應區域平均 RGB 差 **≥ 15**；自訂面板預覽 DOM 必須含實際角色 `<img>` 且 `src`/filter/`data-*` 隨選項改變；重載後 `kw_customize_v1` 與場景 `data-*` 保留。
5. **其他未定量者補齊**：第 4 項寵物命中區交集 0 且間距 ≥ 8px；餵食/撫摸連續截圖像素差 > 0.05。第 5 項盆栽葉片綠色像素比例 ≥ 8%（G > R×1.05 且 G > B×1.05）；360 sheet 中心與 stage 中心誤差 ≤ 2px；澆水按鈕存在且狀態持久。第 7 項無 AI key 時同一問題或同類問題連續 4 次回覆至少 3 種不同字串、每次回覆長度 ≥ 8 字；一起做事動畫 ≥ 2.5s 且連續截圖像素差 > 0.05。第 9 項夜景全景 canvas 與人物圖層亮度比（夜景/日景）差異 **< 8%**，且無 `.window-tint` 矩形可見（computed display none 或不存在）。第 10 項 320/360/390/430px 寬與 1440×900 下膠囊 `scrollWidth <= clientWidth + 1`、rect 完整在視窗、`textOverflow !== 'ellipsis'`；卡片與角色 rect 交集面積 0（或卡片開啟時角色中心 elementFromPoint 仍命中角色）。第 11 項商店每卡 `<img>` `naturalWidth > 0`、價格元素存在且非空、可見文字不含禁用術語清單（read:own, write:own, ui:overlay, kw_pkg, scope, payload, manifest, skeleton, 成品包）。第 12 項 en 模式互動後可見文字（含 aria-label/title/placeholder）CJK 字元數 = 0（品牌「酷酷窩」與使用者自訂中文名除外）。

本 v1.1 修訂不降低任何已完成功能之驗收，僅補足可自動化數值與授權紀錄；送工廠監督者規格閘門複評 ≥95 PASS 後作為第六階段最終規格。
