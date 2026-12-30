# 酷酷窩遊戲平台原型｜第四階段 18 項修正 — 交付報告

> 手機與電腦點開連結即可驗收；本階段依使用者第四階段 18 項修正逐項完成並附實測證據。**e2e 109 項（桌機 1440×900＋手機 390×844）全 PASS**、真連線聊天（非 mock）已以真實 OpenRouter API 實測、OAuth 官方頁導向與 curl 原始回應已留證；不在實機或無法自動化的項目於第 6 節誠實列出。

## 1. 預覽連結與開啟方式
- **部署連結（GitHub Pages，手機可直接開）**：https://shen-yang-tw.github.io/ai-template/ （最終 commit `28e5642` push main 觸發 `.github/workflows/deploy-pages.yml`，run `52686747661` 成功；部署站 e2e **109/109 PASS**、語言 19/19 PASS、真連線聊天 PASS、OAuth 官方頁 PASS、資產全 200，證據 `evidence/flow-test.json`、`evidence/lang-check.txt`、`evidence/stage4-live-chat.*`、`evidence/stage4-oauth-live.*`、`evidence/deploy-check.txt`）
- **本機同區網連結（伺服器已開啟）**：http://192.168.72.119:8931/ （`setsid nohup python3 projects/kukuwow-prototype-20261230/scripts/serve.py 8931 0.0.0.0` 常駐；日誌 `/tmp/opencode/kukuwow-proto.log`；看門狗會自動檢查並在伺服器離線時重啟，記錄於 `evidence/stage4-watchdog.log`；`server_keepalive_check.py` PASS 證據見 `evidence/run-all-gates-stage4.txt`）
- ⚠️ **公開連結提醒**：知道這個連結的人都能看，請勿輸入機密或個人資料。原型無平台後端；只有你主動連結 OpenRouter 後，才由你的瀏覽器直連 OpenRouter，金鑰只存在你的裝置 localStorage。

## 2. 角色、完整模型版本、派工與花費
| 角色 | 完整模型版本（provider/model） | 會話 ID／證據 | 備註 |
| --- | --- | --- | --- |
| **工廠監督者** | `openrouter/qwen/qwen3.8-flash`（strong，Qwen） | `factory/supervisor-registry.md`；第四階段規格評分會話 `ses_d3aef96a0ffe9fR196703t6i89`（95 PASS）、`ses_d3aecf657ffepFTPmlD40ywPMW`（96 PASS）；驗收與交付獨立評分會話見第 5 節 | 與專案監督者不同家族 |
| **專案監督者** | `openrouter/deepseek/deepseek-v4.1-flash-1214`（strong，DeepSeek） | 第四階段工作會話 `ses_d3af020bdffed7itQ0JvD2vrry`（原交接會話 `ses_d3d6711c6ffeNgrfZv0UF5S5Wk`）；SDD-STAGE4.md 撰寫者 | 非工人；主會話逐次花費 Orca 未提供，標「未查到」 |
| **工人 #4（免費）** | `opencode/deepseek-v4.1-flash-free`（weak，僅工人） | `ses_d3ae7159cffeU3A506aG6K4dy2`；cost **0**；`evidence/worker-stage4-core.json` | `src/lib/world.ts`、`engineer.ts`、單元測試（50 tests）；任務：物件世界/工程師指令純邏輯 |
| **工人 #5（免費）** | `opencode/deepseek-v4.1-flash-free`（weak，僅工人） | `ses_d3ade7c46ffe4oxUhG32yjytK0`；cost **0**；`evidence/worker-stage4.json` | 相容介面與 44 單元測試；無付費工人 |
| **免費工人 smoke** | `opencode/deepseek-v4.1-flash-free` | `evidence/worker-stage4-smoke.json`（`SMOKE_OK 6*7=42`） | 派工前煙霧測試 |
| **圖像生成（全免費，無付費圖像模型）** | `openrouter/bytedance-seed/seedream-5-5`（免費）；Pollinations 免費端點（sana + PIL 水彩化）；Hugging Face 免費 Space `adi123423jjjz/fast-anime-art`／`black-forest-labs/FLUX.1-schnell` | `evidence/stage4-image-gen-log.txt`、`evidence/stage4-assets.txt`、`evidence/stage4-image-quota-errors.txt` | 背景 20 張皆 AI 生成（5 場景×4 方向）；物件素材因免費圖像額度用盡改以程式水彩風格四視角繪製／既有 AI 去背圖換裝與角度等效處理（非 SVG、非鏡像背景） |
| **獨立評分（工廠監督者）** | `openrouter/qwen/qwen3.8-flash` | 規格 95 PASS（`evidence/stage4-spec-score-qwen-v2.json`）／96 PASS（v1.3）；驗收與交付評分見第 5 節 | 非工人、不同模型／會話 |
- **花費證據**（`evidence/cost-evidence-stage4.txt`）：第四階段新增可查 `step_finish.cost` 合計 **US$0.124712**（工廠監督者 Qwen 規格評分 US$0.046585＋驗收評分 US$0.072837＋交付評分 US$0.005290；含一次逾時中斷仍計入），第三階段前既有 US$0.271227，**累計約 US$0.395939**；免費工人 #4/#5 與 smoke cost **0**；圖像生成全走免費模型/端點，OpenRouter API key 上限 US$5 已用盡（原始錯誤 `$5.06 of $5.00 used; does not reset`，見 `stage4-image-quota-errors.txt`，無逐張帳單故不編造金額）；專案監督者主會話費用「未查到」。Qwen 驗收（90 FAIL→93 PASS）與交付（93 PASS）評分費用已補記於 cost 檔。
- **免費優先政策落實**：本階段所有工人皆使用免費模型（`opencode/deepseek-v4.1-flash-free`，cost 0），沒有任何付費工人；付費只保留給工廠監督者（Qwen 評分）與專案監督者。

## 3. 第四階段 18 項逐項證據表
| # | 要求 | 實測證據（可重跑） | 截圖／檔案 |
| --- | --- | --- | --- |
| 1 | 真 4 方向 360（不鏡像、無重複家具） | 5 場景×4 方向 20 張 AI 生成 WebP（`public/assets/stage4/{scene}/{front,right,back,left}.webp`）；`GameWorld.tsx` 以 4 層真方向圖依角度交叉轉場、移除 `scene-tile-mirror`；e2e 109 項內：0/90/180/270 opacity 對應 front/right/back/left、359→0 循環、`seam-check.py` **PASS**（四方向像素差 >20、鏡像相似度 <0.90、359°/0° **0.9713**、無黑邊）、`stage4-direction-audit.py` PASS（語意重複人工審核＋聯絡表） | `rot-0/90/180/270/359.png`、`screenshots/stage4-dir-{scene}-sheet.png`、`evidence/seam-check.txt`、`evidence/stage4-direction-audit.txt` |
| 2 | 五區域全 AI 生圖、風格品質一致、不用 SVG | 20 張皆 AI 生成（客廳/臥室 seedream-5-5；廚房 front/left seedream + right/back FLUX.1-schnell；浴室 adi123423jjjz/fast-anime-art；庭院 Pollinations sana + PIL 水彩化），`public/assets/stage4` 無 `.svg`；`stage4-direction-audit.py` 檢查色彩直方圖/飽和亮度/無文字；e2e 五場景 4 方向圖 loaded、URL 互異 | `screenshots/stage4-{living,bedroom,kitchen,bathroom,courtyard}.png`、`evidence/stage4-assets.txt`、`evidence/stage4-image-gen-log.txt` |
| 3 | 所有物件分層獨立、可拖動保存、可 360 旋轉 | `src/lib/world.ts` 物件系統（家具 15 件、人物 2、貓狗 2、盆栽、小精靈）；`GameWorld.tsx` 獨立 pointer 圖層拖曳（`kw_world_v1`）＋每物件旋轉按鈕/檢視（`object-viewer`、`pot-viewer`、data-object-angle）；e2e：拖動盆栽不誤開檢視且存檔、拖動吉他重載後仍在原位（誤差 ≤8px）、旋轉吉他 0→90 換圖、小精靈 4 角度切換、物件清單/置中/四角度檔 SHA 互異 | `screenshots/stage4-object-rotate.png`、`stage4-pot-rotate.png`、`evidence/stage4-assets.txt` |
| 4 | 人物與小精靈說話嘴巴會動（分層嘴型） | `src/components/MouthLayer.tsx` 3 段嘴型（closed/half/open）以 125ms 輪替、說話 `data-speaking=true`、停止 1.2s 回閉口；e2e：人物 600ms 內至少 2 種嘴型＋連拍、小精靈同樣通過；`stage4-mouth-pixel-diff.py` PASS（人物 max diff 0.104、小精靈 1.125） | `screenshots/stage4-mouth-character-0..3.png`、`stage4-mouth-sprite-0..3.png`、`evidence/stage4-mouth-pixel-diff.txt`、`evidence/stage4-mouth-audit.txt` |
| 5 | 人物、小精靈真即時對話（不預設台詞冒充） | 小精靈/人物聊天接同一使用者 OpenRouter 金鑰（`runChatCompletion`）；**真連線實測** `stage4-live-chat.mjs`（非 mock）：真實 OpenRouter API HTTP **200**、模型 `nvidia/nemotron-3-ultra-550b-a55b:free`、含隨機 nonce 問題得到對應回覆 `KW-...`、畫面顯示「AI 回覆」、金鑰不外洩並測後清除；未連結或失敗時明確標示示範模式 | `evidence/stage4-live-chat.txt/.json`、`screenshots/stage4-live-chat.png` |
| 6 | 小精靈正面朝向使用者 | 小精靈 `data-facing="front"`、預設 `sprites/sprite-front.webp`、CSS 無負 scaleX；e2e 驗證；旋轉檢視僅在開啟時切換角度，關閉與對話維持正面 | `screenshots/stage4-demo-sprite.png`、`desktop-1440x900.png` |
| 7 | 人物卡片真換衣服、一起做事、不彈小精靈 | 3 套服裝（cardigan/tee/stripe）真的換人物圖層（`characters/{male,female}-{outfit}-{front..}.webp`，data-outfit、`profile.outfit` 持久化）；e2e：換 tee 後 src 改 `male-tee-front.webp` 且重載保留；一起做事只讓人物泡泡回應（下午茶）＋親密度+1、不建任務、不跳小精靈/選項卡/控制卡；人物卡片無輸入框、底部唯一輸入框；小精靈事項集中小精靈控制卡 | `screenshots/stage4-outfit-tee.png`、`stage4-do-together.png`、`desktop-character-respond.png` |
| 8 | 小精靈控制卡「取消」改「隱藏小精靈」 | 控制卡按鈕文字「隱藏小精靈／Hide sprite」、`data-testid="control-hide"`、行為 `hideSpriteNow`（任務維持 working 不取消）；e2e 驗證 | `screenshots/stage4-sprite-card.png`、`evidence/flow-test.txt` |
| 9 | 植物長在盆栽、點盆栽場景內 360 旋轉、植物卡只文字 | 移除圓形 plant-hotspot；室內盆栽 `pot-house` 與庭院 3 個 `pot-garden-0/1/2` 為場景物件（4 階段×4 角度＋種子俯視 `seed-top.webp`）；點盆栽開 `pot-viewer`：0/90/180/270 換 4 張圖、種子階段「俯視」切換 `data-view=top`＋seed-top；植物卡只含文字（種類/階段/天數/澆水）無 SVG/IMG；庭院播種向日葵→存 `kw_garden_v1`、6 天後 bloom、澆水保存 | `screenshots/stage4-pot-rotate.png`、`stage4-plant-card-text.png`、`stage4-garden-seed.png`、`stage4-garden-bloom.png`、`mobile-390x844-plant-card.png` |
| 10 | 工程師模式切換（同一對話框直接打指令） | topbar `engineer-toggle`（`data-engineer=on/off`）；開啟後同一底部輸入框走 `parseEngineerCommand`（/help、/whoami、/model、/scene、/time、/lang、/ai status、/tasks、/products、/theme、/sprite、/export、/reset 兩段確認、ls、pwd、date、echo；未知指令白話錯誤）；e2e 實測 /scene kitchen 切場景、/lang en 切英文、echo、/reset 兩段確認清空 kw_*；`engineer.test.ts` 25 tests PASS；誠實限制：前端安全虛擬指令，不執行真實系統 shell | `screenshots/stage4-engineer.png`、`evidence/unit-test.txt` |
| 11 | 新開場 demo：視窗風暴→逐字台詞→變成家→精靈自動隱藏 | 開場 5 個彈跳視窗/更新通知/看不懂指令＋使用者抱頭（`demo-window-storm`、`.storm-win`×5），小精靈飛出講定案台詞（`demo-caption` 逐字等於 zh 定案台詞，en 有自然翻譯與標語），说完視窗消失回客廳，demo 結束 `sprite[data-visible=false]`、`kw_demo_seen=1`；e2e 逐字比對 PASS；AI 引導接著主動出現 | `screenshots/stage4-demo-storm.png`、`stage4-demo-sprite.png`、`stage4-demo-home.png` |
| 12 | 完成報告完整（監督者、工人版本、獨立評分、手機連結、總花費、GitHub 自動更新） | 本報告、`HANDOVER-STATE.md` 第十六～十八節、`TDD.md` 第 9 節、`SDD-STAGE4.md`、`evidence/cost-evidence-stage4.txt`；push main 自動 GitHub Pages 部署；獨立評分（Qwen，缺陷扣分：驗收 93 PASS、交付 93 PASS）見第 5 節 | 本報告、`evidence/`、GitHub Actions run |
| 13 | AI 帳號明顯常駐入口＋demo 後主動引導 | topbar 常駐 `ai-account-btn`「我的 AI 帳號」（顯示已連結/未連結狀態）；demo 後未連結主動顯示 `ai-guide-prompt`：白話說明「為什麼要串（小精靈與人物即時對話都用你的 OpenRouter 帳號）、費用用自己的額度（US$5/30 天）、可先跳過示範模式」，按鈕「立即連結」/「先跳過（示範模式）」；e2e 驗證出現與跳過，之後仍可從 topbar 進入 | `screenshots/stage4-ai-guide-prompt.png`、`stage4-ai-guide-en.png`、`stage4-ai-entry.png` |
| 14 | OAuth 授權流程修正＋預設額度上限與到期日 | `openrouter.ts`：`exchangeCode` body 加 `code_challenge_method:'S256'`；`buildAuthUrl` 加 `key_label=Kukuwow Home`、`limit=5`、`expiration=30-days`、`state`、PKCE S256；PKCE 改存 localStorage TTL 10 分鐘並相容舊 sessionStorage；回跳處理成功/拒絕/state 不符/400/網路各有白話失敗原因、URL 清理、verifier 用後即刪、成功後立即以真金鑰試一句對話驗證；e2e mock callback 驗證 request body 與 UI；`stage4-oauth-live.mjs` 實際導向 OpenRouter 官方頁（sign-up→auth，截圖）＋curl OPTIONS/假 code 原始回應（400 Invalid code、CORS `*`）；限制：真人登入按 Authorize 需使用者 browser session（已誠實揭露） | `screenshots/stage4-oauth-guide.png`、`stage4-oauth-official.png`、`evidence/stage4-oauth-live.txt/.json` |
| 15 | 授權頁全英文解法：中文步驟＋欄位預填＋關鍵字翻譯 | 按連結不立即跳轉，先顯示 `oauth-guide`：步驟 1–4、關鍵字翻譯（Authorize=授權、Deny=拒絕、Credit limit=額度上限、Expiration=到期日）、預填欄位（Kukuwow Home、US$5、30 天），只須按紫色 Authorize；回來立即顯示成功或失敗白話原因（絕不無聲）；e2e 驗證文案與流程 | `screenshots/stage4-oauth-guide-zh.png`、`stage4-oauth-guide-en.png` |
| 16 | 動態示範畫面（模擬往下捲、框起紫色 Authorize 閃爍、看完才跳轉） | `oauth-demo-anim`：CSS 模擬授權頁往下捲、紫色 Authorize 按鈕脈動＋「點這個紫色按鈕」閃爍提示，動畫完成（`data-demo-done=true`）前 `ai-auth-link` 為 disabled 按鈕，完成後才變成前往連結；e2e 驗證 disabled→link、`?oauthDemoMs` 測試鉤與 `prefers-reduced-motion` | `screenshots/stage4-oauth-guide-zh.png`、`stage4-oauth-demo-anim` 在 e2e 截圖流程中驗證 |
| 17 | 連結帳號動態引導影片國際化（zh/en，預留其他語言） | 引導文字/動畫字幕全部來自 `i18n.ts` 字典，跟隨裝置語言；`lang-e2e.mjs` 以 Chrome `--lang=zh-TW`／`en-US` 全新設定檔實測 19/19 PASS；截圖 zh/en 的 AI 引導與 OAuth 引導；`DICTS` 可擴充 ja/ko | `screenshots/lang-zh-390x844.png`、`lang-en-390x844.png`、`stage4-ai-guide-zh/en.png`、`stage4-oauth-guide-zh/en.png`、`evidence/stage4-lang-check.txt` |
| 18 | 所有畫面文字與影片內容全部國際化 | i18n 字典 zh/en 各 **525 keys** 完全對齊（新增 118 組：demo 台詞、工程師模式、物件/盆栽名稱、AI/OAuth 引導、人物互動、通知等）；`lang-e2e` 驗證 zh/en HTML lang、placeholder、按鈕、場景、AI 引導、英文模式無中文殘留；`evidence/stage4-i18n-audit.txt` 列出原始碼掃描結果 | `evidence/stage4-lang-check.txt`、`evidence/stage4-i18n-audit.txt` |

## 4. 本機與部署站實跑結果摘要
- **e2e**：本機與**部署站**（`E2E_URL=https://shen-yang-tw.github.io/ai-template/`）皆 **109／109 PASS**（`evidence/flow-test.txt`、`flow-test.json` base 為部署站；桌面 1440×900＋手機 390×844；console 0、非 mock HTTP 錯誤 0、第三方網域 0）。
- **單元測試**：`node --test scripts/unit/*.test.ts` **112／112 PASS**（world 19、engineer 25、dlp/intent/festival/garden/life/pets 68；`evidence/unit-test.txt`）。
- **型別／建置**：`tsc --noEmit` PASS、`npm run build` PASS（`evidence/typecheck-stage4.txt`、`evidence/next-build-stage4.txt`）。
- **效能**：4G 冷啟動首屏 **2603ms** ≤3000ms、FPS **59.8** ≥50、無第三方網域（`evidence/perf.json`）。
- **360 真四方向**：`seam-check.py` PASS（20 張背景互異、非 SVG、≤150KB、0/90/180/270 像素差 >20、鏡像相似度 <0.90、359°/0° 0.9713、無黑邊）。
- **方向/風格稽核**：`stage4-direction-audit.py` PASS（聯絡表＋語意重複人工審核，`evidence/stage4-direction-audit.txt`）。
- **嘴型**：`stage4-mouth-pixel-diff.py` PASS（人物 0.104、小精靈 1.125）；`evidence/stage4-mouth-audit.txt`。
- **夜景亮度**：`night-brightness.txt` PASS（full 0.981、scene 0.971 ≥0.88）。
- **國際化**：`lang-e2e.mjs` 本機 **19／19 PASS**（`evidence/stage4-lang-check.txt`）與**部署站 19／19 PASS**（`evidence/lang-check.txt`）；zh/en 截圖。
- **真連線聊天（非 mock）**：`stage4-live-chat.mjs` 本機與**部署站**皆 PASS（HTTP 200、nonce 回覆命中、AI 回覆標示、金鑰不外洩；`evidence/stage4-live-chat.txt/.json` base 為部署站）。
- **OAuth 官方頁與 curl**：`stage4-oauth-live.mjs` 本機與**部署站**皆 PASS（授權 URL 6 參數齊全、callback_url 為部署站、動畫完成、實際導向官方頁 sign-up→auth 截圖；curl OPTIONS 204／假 code POST 400 Invalid code CORS `*`；`evidence/stage4-oauth-live.txt/.json`）。
- **部署站資產檢查**：首頁、各場景方向圖、角色/物件/盆栽/小精靈素材、manifest、sw 全部 HTTP 200（`evidence/deploy-check.txt`）。
- **弱掃**：`npm audit` 0 vulnerabilities、靜態掃描 eval/innerHTML/external/secret/forbidden 0、stage4 無 SVG、無 `scene-tile-mirror`（`evidence/security-scan-stage4.txt`）。
- **全廠與交付閘門**：`frontend_stack_check.py`、`full_factory_gate.py`、`hardgate_check.py`、`server_keepalive_check.py`、`run_all_gates.py ... --sdd SDD-STAGE4.md --notify` 最終版本實跑 **11/11 PASS**（`evidence/run-all-gates-stage4.txt`）；手機通知已實送（`factory/evidence/phone-notify.log`：2026-12-30T13:32:18 status=200 閘門通知、13:32:28 status=200 id=9wmcQB0SeheP「酷酷窩第四階段 18 項修正完工」含公開連結提醒）。

## 5. 獨立評分與退回紀錄（工廠監督者 Qwen，非執行工人）
| 閘門 | 結果 | 門檻 | 評分者、會話與證據 |
| --- | --- | --- | --- |
| 規格閘門 | 初評 93 FAIL（`ses_d3af247c9ffezmzFtA1PCwk7m3`）→ v1.1 92 FAIL（`ses_d3af07e12ffeDRY12731RaUdAX`）→ **v1.3 96 PASS**（`ses_d3aecf657ffepFTPmlD40ywPMW`）／**v2 95 PASS**（`ses_d3aef96a0ffe9fR196703t6i89`） | ≥95 | `evidence/stage4-spec-score-qwen*.json`；退回原因：物件系統缺小精靈/4 角度、首屏雙軌門檻、接縫語意重複檢查、風險退場與重畫上限、OAuth 驗證限制說明；已逐項補齊 |
| 派工閘門 | 通過 | — | 監督者（Qwen/DeepSeek）≠ 工人（免費 `opencode/deepseek-v4.1-flash-free`，會話 #4/#5，cost 0，smoke `SMOKE_OK 6*7=42`，`evidence/worker-stage4*.json`） |
| 驗收閘門 | **93 PASS**（目標 38.5/40、品質 17/20、驗證 18.5/20、合規 19/20；L2 ≥93）。初評 90 FAIL（`ses_d3aa26614ffeDA2CgKkxKGgf95`，`evidence/stage4-acceptance-score-qwen-v2.json`）→ 依退回修正視覺（物件縮小移前景、旋轉鈕 hover、水彩暈染紙紋、重拍截圖重測 e2e）→ 複評 **93 PASS**（`ses_d3a98444effeVUbALuKZMts458`，`evidence/stage4-acceptance-score-qwen-v3.json`）；剩餘扣分：物件精緻度/部分重疊（−2.5）、OAuth 未真人端到端（−1）、無實機（−1）、模組化（−0.5）、花費（−0.5）、旋轉鈕可發現性（已計品質）皆已列限制 | ≥93（L2） | 評分者非執行工人（Qwen）；初評另一次逾時中斷紀錄 `evidence/stage4-acceptance-score-qwen.json`（花費已列入 cost 檔） |
| 交付閘門 | **93 PASS**（目標 37/40、品質 18.5/20、驗證 18.5/20、合規 19/20；L2 ≥93）。會話 `ses_d3a91ec32ffeKwViP1k6SmLMvN`；`evidence/stage4-delivery-score-qwen.json`。扣分：OAuth 真人端到端限制（−1.5）、物件等效精緻度/部分重疊（−1.5）、視覺殘留（−1）、無實機（−1）、模組化（−0.5）、花費證據鏈（−0.5）；評分者要求：最終文件改為 commit `28e5642`／run `52686747661`／累計花費 US$0.395939（已更新）、以最終版本重跑全閘門並補證據（已執行 `evidence/run-all-gates-stage4.txt`） | ≥93（L2） | 評分者非執行工人（Qwen）；交付附條件通過，條件已補齊 |
- 本階段修正/退回紀錄：①SDD 初評 93/92 FAIL → 補齊後 95/96 PASS；②e2e 首輪 5 FAIL（OAuth 等號格式、浴室物件數、180/270 測試期望、demo 遮罩污染截圖、reset 後 GameWorld effect 重寫 kw_garden）→ 全修，最終 109/109 PASS、seam 0.9713；③效能首屏 3126ms 超標 → 首屏只載 front＋其餘延後 → 2603ms PASS；④真連線測試因 `openrouter/free` 路由無內容＋25s timeout 失敗 → 改實測可用免費模型重測 PASS；⑤圖像額度全用盡 → 免費替代並誠實揭露物件等效做法。

## 6. 已知限制（誠實列表）
1. **OAuth 真人授權步驟**：無法由自動化代替使用者登入 OpenRouter 並按紫色 Authorize；已實測到官方頁（截圖＋URL 參數齊全）與 curl 原始回應，回跳邏輯以 e2e mock callback（含 `code_challenge_method:S256`）驗證；真金鑰即時聊天另以真實 OpenRouter API HTTP 200 實測（`evidence/stage4-live-chat.*`）。若要在自己的裝置完成一次真授權，請用手機／電腦開部署連結 →「我的 AI 帳號」→ 看完動態示範 → 按紫色 Authorize。
2. **物件分層素材**：免費圖像模型額度全數用盡（原始錯誤見 `evidence/stage4-image-quota-errors.txt`），家具/盆栽改以程式水彩風格四視角繪製，人物/寵物/小精靈以既有 AI 去背圖換裝與角度等效處理（非 SVG、非鏡像背景），符合「多角度素材或等效做法」，但美術精緻度低於背景 AI 圖。
3. **背景與物件重疊**：背景仍含原有家具繪製，另加上可拖曳/旋轉的獨立物件圖層；已將獨立家具/盆栽縮小並移到前景地板列、旋轉按鈕改為桌面 hover／手機小按鈕以減少遮擋，但部分方向仍可能與背景家具重疊，屬視覺限制；已列扣分項目。
4. **無實機手機**：以 Chrome headless 390×844 模擬（觸控滑動、FPS、DOM 邊界、截圖），無實體 iOS/Android/Safari 測試。
5. **模組化**：新增 world/engineer/MouthLayer 邏輯與元件的部分模組化，KukuwowHome.tsx 仍為主要控制器（3651 行）。
6. **工程師模式**：前端安全白名單虛擬指令（不執行真實系統 shell／檔案系統），已在介面與報告白話說明。
7. **花費**：圖像 API 無逐張帳單，僅有 OpenRouter key limit 原始錯誤；專案監督者主會話費用未查到；不編造金額。
8. **公開連結**：知道連結的人都能看，請勿輸入機密或個人資料。

## 7. 第四階段看門狗（中斷自動續跑）
- `scripts/stage4_watchdog.py` 以 `setsid nohup` 常駐（PID 記錄於 `evidence/stage4-watchdog.pid`），每 30 秒檢查：①`evidence/stage4-complete.flag` 是否完成；②專案活動時間是否超過 1800 秒（中斷判定）→ 自動以 `opencode run -m openrouter/deepseek/deepseek-v4.1-flash-1214 --title 酷酷窩第四階段看門狗自動續跑 --format json` 啟動接手會話並記錄；③本機 8931 伺服器是否在線，否則自動 `setsid nohup python3 scripts/serve.py 8931 0.0.0.0` 重啟。
- 實測證據：`--once --dry-run --stale 0` 觸發 `WATCHDOG_DETECTED_STALE` 紀錄；常駐啟動 `WATCHDOG_START pid=4109017`、`SERVER_OK/SERVER_RESTART ok=True`、每次 `WATCHDOG_CHECK` 皆寫入 `evidence/stage4-watchdog.log`。

---

# 第三階段交付報告（歷史保留）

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
