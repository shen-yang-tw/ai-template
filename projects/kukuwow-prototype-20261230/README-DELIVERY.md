# 酷酷窩遊戲平台原型｜第六階段「視覺與體驗 12 項修正」— 交付報告

> 手機與電腦點開連結即可驗收。本階段依使用者第六階段 12 項硬性修正逐項完成，**視覺由專案監督者依使用者直接指派親自重做**；**e2e-stage6 52/52 PASS**（桌機 1440×900＋手機 390×844）、媒體稽核 PASS、英文模式無殘留中文（字典 553/553 鍵對齊）、單元測試 182/182 PASS。每項附截圖與 GIF／連續截圖證據於第 3 節。

## 1. 預覽連結與開啟方式
- **部署連結（GitHub Pages，手機可直接開）**：https://shen-yang-tw.github.io/ai-template/ —— 最終 commit `5b1fdda` push main 觸發 `.github/workflows/deploy-pages.yml` run `52738394761` success；部署站 e2e-stage6 **52/52 PASS**、媒體稽核 PASS、國際化稽核 PASS、真連線寵物＋人物聊天 PASS、語言回歸 PASS（`evidence/flow-test-stage6.json` base 為 Pages URL、`evidence/deploy-check.txt`）。
- **本機同區網連結（伺服器已開啟）**：http://192.168.72.119:8931/ —— `setsid nohup python3 scripts/serve.py 8931 0.0.0.0` 常駐，日誌 `/tmp/opencode/kukuwow-proto.log`；`server_keepalive_check.py` PASS。
- ⚠️ **公開連結提醒**：知道這個連結的人都能看，請勿輸入機密或個人資料。原型無平台後端、無追蹤；OpenRouter 金鑰只存你的裝置 localStorage；照片自訂 T2-Local 只留本機。

## 2. 角色、模型、派工與花費
| 角色 | 完整模型版本 | 會話／證據 | 備註 |
| --- | --- | --- | --- |
| **工廠監督者** | `openrouter/qwen/qwen3.8-flash`（strong，付費） | 規格 v1 `ses_d398f5f1bffeXdQYqOQ2c1EKjj`（91 FAIL）→ v1.1 `ses_d398e5b96ffelRrcKDI5VaDolm`（**96 PASS**）；驗收／交付獨立會話見第 5 節 | 非執行者、不同家族 |
| **專案監督者** | `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，付費） | 工作會話 `ses_d3af020bdffed7itQ0JvD2vrry`；本階段 12 項視覺與程式修正由專案監督者依使用者原話「視覺由專案監督者親自重做」親自執行（SDD §15.1 經工廠監督者規格複評 96 PASS 認可） | 監督者費用見 `evidence/cost-evidence-stage6.txt` |
| **工人** | 無付費工人；本階段未派工（所有修正由專案監督者執行） | 免費工人政策仍生效（若派工只可用 `opencode/deepseek-v4.1-flash-free`，cost 0） | 無付費工人 |
| **免費圖像** | Hugging Face 免費 CPU Space `adi123423jjjz/fast-anime-art`（5 張單張 2:1 測試生成成功，raw 存 `assets-src/stage6/pano-raw/`） | `evidence/stage6-image-gen-log.txt`、`/tmp/opencode/s6-pano.log` | 最終全景採 4 方向 AI 圖投影（見限制），未使用付費圖像 |
| **獨立評分** | `openrouter/qwen/qwen3.8-flash` | 規格 **96 PASS**；驗收與交付見第 5 節 | 非工人、不同會話 |

- **花費證據**（`evidence/cost-evidence-stage6.txt`）：工廠監督者 Qwen 規格 v1 US$0.00485728＋v1.1 US$0.00622012＋驗收 US$0.00487549＋交付 US$0.003047594＝US$0.019000484；專案監督者主會話第六階段段 US$0.466462（`evidence/stage6-cost-query.txt`，自 10:09:13Z 指令起算持續累加；整會話 1.467288 含 Stage4–6）；第六階段可查小計 US$0.485462（主會話段為查證時間點，持續累加）；工人 cost 0；無付費工人；不編造。

## 3. 第六階段 12 項逐項證據表
| # | 要求 | 實測證據（e2e-stage6 52/52 PASS＋媒體稽核 PASS） | 截圖／錄影（GIF）證據 |
| --- | --- | --- | --- |
| 1 | 全景無縫、移除半透明矩形與上下空帶、每場景獨立辨識、浴室角色消失有提示 | 5 場景新 2:1 全景（2048×1024，101–173KB，SHA 互異，兩兩平均差 49–76）；每方向中央直立 90° 投影填滿全高（上下 15% std 32–46、Laplacian var 651–1538、最小 32px 橫帶 std 18–40 ≥6 → 無空帶）；左右 48px 重疊淡化＋wrap 混合接縫連續性 0.987–0.991；移除 `.window-tint`（DOM 不存在）與 `.style-overlay`；PSV 拖曳 200px yaw 改變 >0.5rad（moveSpeed 3.0）；浴室 `bathroom-empty-hint` 顯示「浴室裡現在沒有人…」且無角色 | `screenshots/stage6-mobile-{living,bedroom,kitchen,bathroom,courtyard}.png`、`stage6-desktop-living.png`、`stage6-mobile-scenes.gif`、`evidence/stage6-panoramas.txt` |
| 2 | 人物腳底對齊地面加陰影、不准踩家具圖示、家具做場景物件 | e2e：五場景人物 anchor y 86–93%、rect 底邊在視窗內；contact-shadow 水平置中且距腳底 8px、`data-shadow=true`；人物與家具/盆栽 rect 交集 0（no overlap）；客廳 4 個家具/盆栽皆 `data-scene-object=true` 且有陰影；手機五場景無水平溢出 | `screenshots/stage6-mobile-{living,bedroom,kitchen,bathroom,courtyard}.png`、`stage6-desktop-living.png` |
| 3 | 重做臉部圖層：眨眼、嘴型、膚色正常，不准黑條黑洞 | 重建 16 組 512 高解析 Spine 素材：局部膚色羽化修補（避開頭髮/透明黑邊）＋2x 清晰閉眼弧線與自然小玫瑰色嘴型；眨眼 `data-blink=true` 且 blink/open 截圖差 2.8；speak 連續 4 張像素差 1.3–3.9；臉部 ROI 純黑像素 **0.00%**（<1%）；無白貼片/黑條/黑洞；idle/blink/open/speak 截圖與臉部 GIF | `screenshots/stage6-face-idle.png`、`stage6-face-blink.png`、`stage6-face-open.png`、`stage6-face-speak-0..2.png`、`stage6-face.gif`、`evidence/stage6-spine-assets.txt` |
| 4 | 貓狗獨立名字與卡片、命中區不重疊、餵食撫摸有動畫 | 貓/狗預設獨立名 小橘/旺財（en Mikan/Lucky），可自訂 咪咪/小黑 並持久化；點貓開 `pet-card[data-pet-id=cat]`、點狗開 dog 卡（不遮角色）；貓狗命中區交集 0、間距 763px；餵食 `data-action=eat-happy`＋愛心粒子、撫摸 `purr-nuzzle`；feed 5 張／pet 4 張連續截圖像素差 >0.05（GIF） | `screenshots/stage6-pet-card-cat.png`、`stage6-pet-card-dog.png`、`stage6-pet-feed-0..4.png`、`stage6-pet-feed.gif`、`stage6-pet-pet.gif` |
| 5 | 植物真盆栽有綠葉、澆水按鈕、360 置中 | 重繪 6 種植物×4 階段×8 角度（清晰盆器+土+綠莖綠葉+花/果，25 張 8 格 sheet）；綠色像素比例 18–47%（≥8%）；場景顯示 `stage6/plants/scene/...`（含 5 種盆色）；植物 360 sheet 中心與 stage 誤差 **0px**、拖曳 frames 改變且 GIF 像素差 >0.05；植物卡水量按鈕點擊後 `data-watered=true`＋`kw_house_water_v1` 持久化；景觀澆水動畫 | `screenshots/stage6-plant-360-water.png`、`stage6-plant-spin-0..3.png`、`stage6-plant-360.gif`、`evidence/stage6-plants.txt` |
| 6 | 換衣服與客製化真生效並預覽保存 | 5 套服裝各有獨立 Spine 素材（cardigan/tee/stripe/hoodie/dress，hoodie/dress 程式重製差異明顯）；髮色/膚色以頭部遮罩疊色（`actor-hair-tint`/`actor-skin-tint`）；自訂面板預覽顯示真實角色/寵物/植物 `<img>` 並隨選項更新；套用後角色切到 `male-hoodie`、髮色 blonde、膚色 tan、貓狗名咪咪/小黑、盆器 blue 素材；前後角色 ROI 截圖差 **8.9**（≥8）；重載後 `kw_customize_v1` 與場景保留 | `screenshots/stage6-customize-panel.png`、`stage6-customize-before.png`、`stage6-customize-after.png`、`stage6-customize.gif` |
| 7 | 聊天依人設回應不准罐頭、一起做事有共同動作 | 角色/小精靈各有固定 persona（男沉穩茶書、女溫柔園藝音樂、小精靈俏皮貼心）；system prompt 固定、persona/名字/記憶包在 `<UNTRUSTED_DATA>`；無 AI key 示範模式 4 次同類問題產生 4 種不同回應（人物與小精靈皆然）；人物記憶寫入 `kw_char_memory_v1`；一起做事：兩角色同時 `data-together=true`＋Spine `together` 動作＋共同 overlay「一起喝下午茶」＋雙泡泡＋親密度+1，連續 6 張截圖像素差 >0.05（GIF） | `screenshots/stage6-persona-chat.png`、`stage6-together-0..5.png`、`stage6-together.gif` |
| 8 | 小精靈召喚即切對話對象、顯示隱藏行為一致 | 先選貓（activeTarget=cat），按呼叫小精靈後立即 `activeTarget=sprite`、關閉寵物卡、sprite 顯示與 bubble 出現；示範回覆 4 次 4 種不同；`/sprite hide` 後 `stage data-sprite-visible=0`、`sprite data-visible=false`、ambient=false；再召喚恢復顯示且對象=sprite；截圖與 show-hide GIF | `screenshots/stage6-sprite-summon.png`、`stage6-sprite-hidden.png`、`stage6-sprite-show-hide.gif` |
| 9 | 夜間整場景光影一致 | 移除 `.window-tint` 矩形；`data-period=night` 時全景 canvas 與 actors layer 套用完全相同濾鏡 `brightness(0.72) saturate(0.86) contrast(1.04) hue-rotate(-12deg)`＋全屏夜色漸層＋柔和暖燈光暈；媒體稽核日夜亮度比：scene 0.648 / actor 0.611（差異 0.037 <0.08）；日夜對照截圖＋GIF | `screenshots/stage6-day-living.png`、`stage6-night-living.png`、`stage6-day-night.gif` |
| 10 | 狀態膠囊不溢出、卡片不遮角色、圖層規範統一 | 膠囊在 320/360/390/430px 與桌面 1440×900 皆在視窗內、`scrollWidth<=clientWidth+1`、`textOverflow!=ellipsis`；手機人物互動卡 rect 與角色交集 0、寵物卡在視窗內且不遮角色；z-index：HUD ≤60、modal ≥120、ObjectSpinner ≥140；modal 開啟時固定按鈕 pointer-events:none；scene rail 移除大面積半透明底框 | `screenshots/stage6-mobile-{living,bedroom,kitchen,bathroom,courtyard}.png`、`stage6-mobile-interaction.png`、`stage6-mobile-pet-card.png`、`stage6-shop.png` |
| 11 | 商店補圖價格、移除工程術語 | 官方 3 商品皆有縮圖 `<img>`（naturalWidth>0）與價格（120/80/100 貝殼幣）、作者與白話安全說明；使用者作品卡有品類縮圖與「免費分享」價格；可見文字掃描無 `read:own/write:own/kw_pkg/scope/payload/manifest/skeleton/成品包` 等工程術語；zh/en 全翻譯 | `screenshots/stage6-shop.png`、`stage6-en-shop.png` |
| 12 | 完整國際化無殘留中文 | `i18n.ts` zh/en 各 **553 keys** 完全對齊；`scripts/stage6-i18n.mjs`：英文模式首頁、五場景、浴室提示、寵物卡、我會什麼、自訂面板、商店官方/使用者、人物互動卡逐一 CJK 掃描 8/8 clean；`lang-e2e` 部署站亦 PASS；截圖 en 全頁 | `screenshots/stage6-en-bathroom.png`、`stage6-en-pet-card.png`、`stage6-en-customize.png`、`stage6-en-shop.png`、`stage6-en-interaction.png`、`evidence/stage6-i18n-audit.txt` |

## 4. 測試與實跑結果摘要
- **e2e-stage6**：本機 **52/52 PASS**、**部署站 52/52 PASS**（桌機 1440×900＋手機 390×844；console errors 0、http errors 0；`evidence/flow-test-stage6.txt/.json` base 為 Pages URL）。
- **媒體稽核**：`python3 scripts/stage6-media-audit.py` → **PASS**（5 場景全景證據、臉部無黑條/黑洞 0.00%、眨眼/嘴型/寵物/共同動作/植物旋轉連續像素差、自訂前後差 8.9≥8、盆栽綠葉 ≥8%、夜景亮度一致、8 個 GIF；`evidence/stage6-media-audit.txt`）。
- **單元測試**：`node --test scripts/unit/*.test.ts` → **182/182 PASS**（新增 stage6 7 測試：5 服裝、貓狗獨立名/en 本地化、舊資料相容、人設回覆 4 變化、i18n 553 鍵對齊）。
- **國際化稽核**：`node scripts/stage6-i18n.mjs` → **PASS**（zh/en 553 keys 對齊、英文模式 8 面板 CJK clean；`evidence/stage6-i18n-audit.txt`）。
- **效能**：`node scripts/perf-check.mjs` → 4G 冷啟動 **2934ms** ≤3000、FPS **60.1** ≥50（`evidence/perf.json`）。
- **舊回歸**：`node scripts/lang-e2e.mjs` → PASS（`evidence/lang-check.txt`）；Stage5/Stage4 單元測試全部保留於 182/182。
- **全廠與交付閘門**：`frontend_stack_check.py`、`full_factory_gate.py`、`hardgate_check.py`、`server_delivery_check.py`、`server_keepalive_check.py`、`free_before_paid_check.py`、`notify_phone_check.py` 與 `run_all_gates.py ... --sdd SDD-STAGE6.md --notify` **11/11 PASS**（`evidence/run-all-gates-stage6.txt`）；手機通知已實送：入口總閘門驗證（`factory/evidence/phone-notify.log` 2026-12-30T19:20 前後）＋第六階段完工通知（2026-12-30T19:21:15 status=200 id=`fPNPp21dD1ay`，含公開連結提醒）。
- **部署**：push main 觸發 GitHub Actions Pages 自動部署；部署站 e2e-stage6／i18n／媒體稽核重跑結果見 `evidence/deploy-check.txt`。

## 5. 評分與退回紀錄
| 閘門 | 結果 | 門檻 | 評分者與證據 |
| --- | --- | --- | --- |
| 規格閘門（SDD-STAGE6） | 初評 **91 FAIL**（合規/量化門檻/矛盾）→ v1.1 **96 PASS**（補量化門檻、使用者直接指派與工廠監督者獨立評分紀錄） | ≥95 | 工廠監督者 Qwen：`evidence/stage6-spec-score-qwen.json`（91 FAIL，US$0.00485728）、`-v2.json`（96 PASS，US$0.00622012） |
| 派工閘門 | **通過** | — | 無付費工人；視覺由專案監督者依使用者直接指派執行（SDD §15.1 經 96 PASS 認可）；工廠監督者 Qwen 獨立評分；免費工人政策維持 |
| 驗收閘門 | **94 PASS**（目標 38/40、品質 18/20、驗證 19/20、合規 19/20；是否可交付＝是；附條件：維持已知限制誠實列表、後續優先補實機與單張全景素材） | ≥93（L2） | 工廠監督者 Qwen 獨立會話 `ses_d395282beffeLUcyxA5Qq5gFVh`（US$0.00487549）；`evidence/stage6-acceptance-score-qwen.json` |
| 交付閘門 | **95 PASS**（目標 38/40、品質 18/20、驗證 19/20、合規 20/20；是否可交付＝是；附條件：回填交付評分費用與會話 ID、維持限制誠實列表、後續補單張 360/實機/OAuth 真人、維持公開連結提醒） | ≥93（L2） | 工廠監督者 Qwen 獨立會話 `ses_d394f261dffeMX16sIVcCxYYNXz`（US$0.003047594）；`evidence/stage6-delivery-score-qwen.json` |

**本階段修正紀錄（分類：指令不清）**：SDD 初評 91 FAIL → v1.1 補齊：①引用使用者原話「視覺由專案監督者親自重做」為直接指派、工廠監督者仍獨立規格/驗收/交付評分；②12 項可自動化數值門檻（全景空帶 std/Laplacian/接縫、臉部膚色/黑塊比、自訂 ROI 差≥8、寵物間距≥8px、植物綠葉≥8%/360 誤差≤2px、膠囊寬度/卡片交集/z-index、商店縮圖/價格/禁用術語、en 模式 CJK=0 等）→ 96 PASS。

## 6. 已知限制（誠實列表）
- **全景來源**：採各場景既有 4 方向 AI 圖（90° 各一）中央直立投影＋48px 重疊交叉淡化＋wrap 混合（非單張 360 相機實拍）。免費 HF Space 曾成功生成 5 張單張 2:1 圖（raw 存 `assets-src/stage6/pano-raw/`）但屬平面視角、無法作 360° 環視，故未採用；已誠實記錄於 `evidence/stage6-panoramas.txt`。
- **臉部圖層**：以程式 2x 清晰重繪＋局部膚色修補重建 16 組 Spine 素材（非專業骨架師手工綁定）；近距離放大仍有小幅像素感，但無黑條/黑洞/白貼片。
- **服裝**：cardigan/tee/stripe 來自既有 AI 素材；hoodie/dress 由程式重製色彩/輪廓（非 AI 生成新圖）。
- **語音實機／跨裝置雲端同步**：沿用第五階段 SDD v5 釐清，仍為「未完成（環境／結構限制）」並附必要交付（API 檢測、`?voiceDemo=1` UI、Whisper 降級、備份/還原/mergeSnapshots/CloudAdapter）；不冒充完成。
- **無實機手機**：以 Chrome headless 390×844／320／360／430 模擬；未測 iOS Safari 手感、PWA 安裝。
- **OAuth 真人按 Authorize**：需使用者瀏覽器登入 OpenRouter；沿用官方頁截圖＋curl＋mock callback＋真 API 授權後聊天實測。
- **家具圖示**：家具/盆栽為場景物件圖層（非全景內建像素），以邊側配置＋接觸陰影避免遮擋人物；視覺上仍帶插畫圖示感。
- **公開連結提醒**：知道連結的人都能看，請勿輸入機密或個人資料。
