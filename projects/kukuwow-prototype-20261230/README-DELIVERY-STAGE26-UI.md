# 第二十六階段｜背景音樂離站自動停／回站自動播、AI 已連結保存不重註冊、場景保存、所有卡片點擊外部自動隱藏
- 公開預覽（不同路徑，不覆蓋正式站，不給本機網址）：https://shen-yang-tw.github.io/ai-template/ui-stage1/ 。公開連結知道連結的人都能看，請勿輸入機密個資。正式站 https://shen-yang-tw.github.io/ai-template/ 維持不變（HTTP 200、25745 bytes、無 ui-stage1）。
- 監督者：工廠監督者 DeepSeek V4.1（openrouter/deepseek/deepseek-v4.1-flash，smoke cost 0.00147555）、專案監督者 deepseek-v4.1-flash-1214（openrouter/deepseek/deepseek-v4.1-flash-1214，smoke cost 0.000031017）；不用 Qwen。工人僅三指定免費模型：opencode/iceman-free（實作 cost 0）、openrouter/z-ai/glm-5.3:free（smoke cost 0）、opencode/hy4-flash-free（smoke 429 無花費未用）；無付費工人、無名單外模型。逐項花費證據：evidence/stage26-cost-evidence.txt 與 stage26-*-smoke.json。
- 修正 1（背景音樂自動關閉／開啟）：監聽 visibilitychange、pagehide/pageshow、blur/focus；離開網站或切到背景時自動暫停背景音樂並記住待恢復，回到網站且原本開啟聲音（soundOn 且非手動靜音）時自動恢復播放、維持原音量；手動關聲不自動恢復。
- 修正 2（AI 已連結保存、回站設定看到已連結、不重複註冊）：OAuth code 只兌換一次並將金鑰存 localStorage（同步 sessionStorage），驗證成功後設定頁顯示「已連結」；離開再回到網站會重新驗證保存金鑰，不呼叫 /auth/keys（不重註冊、不重兌換）；重新整理／新分頁清 sessionStorage 後仍顯示已連結；已連結時帳號只顯示解除連結確認。
- 修正 3（場景保存）：場景選單選擇（客廳／臥室／廚房／浴室／庭院）即寫入 localStorage `kw_stage1_scene_v1`，重新整理後自動還原場景背景與場景標籤。
- 修正 4（所有卡片點擊其他地方自動隱藏）：面板（說明／商店／工程師／設定／任務／書架）點外部即關閉；場景選單、訊息紀錄卡、AI 連結卡、解除連結確認、購買確認、開場卡點擊外部皆自動隱藏（背景／確認／開場卡改為直接關閉，不殘留遮擋）；開啟面板或關閉彈窗時同步收起訊息紀錄卡。
- 驗證：scripts/stage26-ui-audit.mjs 本機 **14/14 PASS**（evidence/stage26-ui-audit.json）與公開站 **14/14 PASS**（evidence/stage26-deploy-audit.json）；含背景音樂 on→hidden 暫停→visible 恢復、場景 reload 保存、全部面板與各卡片外部點擊關閉、OAuth 只兌換一次、回站設定顯示已連結、重載不重註冊、console error 0。typecheck/build exit 0；弱掃與全廠閘門見 evidence/stage26-*。獨立評分會話未完成，未虛構分數。公開連結勿放機密。
