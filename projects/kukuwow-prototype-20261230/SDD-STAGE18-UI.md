# SDD-STAGE18-UI 第十八階段（需求/目標/功能/驗收/隱私/部署/測試/規格）
專案監督者 openrouter/deepseek/deepseek-v4.1-flash-1214；工廠監督者 openrouter/deepseek/deepseek-v4.1-flash（DeepSeek V4.1，不用 Qwen）；工人僅 opencode/iceman-free、opencode/hy4-flash-free、openrouter/z-ai/glm-5.3:free，無付費工人；公開預覽不同路徑不覆蓋正式站、不給本機網址；隱私 T1。基準 1694b9d。
## 需求與目標
1 左上品牌小精靈=head-01.png（assets/01.png，sha256 fdba97c1…）、開場上方=head-02.png（assets/02.png，sha256 a0bc44af…），沿用無圓框/垂直居中/文字齊左/台詞全文/等3.5秒/無「正在重看短劇」。
2 點擊對話框（focus/click chat-input）時若 AI 尚未串接，顯示 Toast `[data-testid="ai-toast"]`（文字「尚未串接 AI，請先到設定完成 AI 帳號連結」），不遮擋卡片/膠囊；到設定點 `setting-account` 連結 AI 後（`aiConnected=true`，persist localStorage `kw_stage1_ai_connected_v1`），Toast 不再出現（含 reload 後）；已連結狀態右側顯示已連結；可取消連結再恢復提示。
3 `.chat-reply` 訊息區固定高度（桌機 height:180px；手機 height:150px；max-height 同值）並 `overflow-y:auto`；手機 left:104px; right:96px; bottom:calc(162px + safe); 桌機 left:50%; transform translateX(-50%); width:min(720px,calc(100vw-620px)); bottom:172px；1 則與 8 則訊息高度固定不變、可捲動，且與 task/shelf/scene-tabs/chat-bar/brand/top-buttons/bubble 交集皆 0（320×568、390×844、1440×900）。
4 購買必須保存：confirmOk 買入後將 balance 與 purchased 寫入 localStorage `kw_stage1_store_v1`；reload 後餘額與已購買按鈕保持（1,280→1,100、已購買 disabled）；刪除資料確認後一併清除購買（balance 回 1280、purchased 空、localStorage 儲存重置）。
5 單純聊天不能生任務：sendChat 不再建立任何任務（移除 setTasks 於 sendChat）；任何聊天（你好/陪我聊聊天/幫我整理昨天的檔案）皆不改變 task-badge、不新增 task-item；任務 badge 初始 0、任務面板保持「還沒有任務，說一句話交給我」；刪除資料仍清空。
6 背景音樂改用使用者選編號 02：audio src 改 `${BASE}/assets/audio/meditation-impromptu-02.mp3`（由 audition 候選2複製，Kevin MacLeod CC BY 3.0，非合成；evidence/stage18-music-license.txt）；預設音量 40（volume state 40、UI 40%、audio.volume 0.4）；保留預設 soundOn=true、首次手勢播放、sound 開關、currentTime 遞增；audition 頁三首保留。
## 驗收
scripts/stage18-ui-audit.mjs 本機與公開站 PASS（證 stage18-ui-audit.json / stage18-deploy-audit.json）：head/ intro 檢查；未連結點 chat-input 出現 ai-toast，連結後不再出現且 reload 後不出現，取消連結再出現；固定高度捲動與零遮擋三視窗；購買保存 reload 與刪除重置；聊天不生任務三例句；音樂新檔載入 duration>5、paused=false、currentTime 遞增、volume 0.4；audition 三首仍在；回歸 intro 等 3.5 秒/確認框/語言/面板+對話框/多視窗。截圖 stage18-brand-head、intro、ai-toast、chat-messages、purchase-persist、compare；公開站重拍 stage18-deploy-*。
typecheck/build exit0；正式站未覆蓋（bytes 25745 前後相等、特徵一致、無 ui-stage1）；full_factory_gate/run_all_gates 11/11 PASS；獨立評分 DeepSeek V4.1 規格>=95/驗收>=90/交付>=90；工人三免費無付費、花費逐項證據；通知與旗標。

## 補充規格（邊界、雙語、驗收與回滾）
- 雙語：英文 Toast 文案 `AI is not connected yet — please link your AI account in Settings first.`；已連結狀態加 `data-testid="ai-connected"`（值 `true|false`）；「已連結」英文 `Linked`；ai-toast 為 role=status aria-live=polite，顯示 3.2 秒自動消失（沿用 showHint 計時器），可被下一次操作覆蓋，不阻擋點擊（pointer-events:none）。
- localStorage：所有讀寫以 try/catch 包覆（隱私模式／配額失敗時安全退回記憶體狀態，不 throw、不 console error）；`kw_stage1_store_v1` JSON `{balance,purchased}` 解析失敗退回預設 1,280/[]；`kw_stage1_ai_connected_v1` 值 '1'/'0'；舊使用者無 key 時預設未連結、餘額 1,280；刪除資料清除 store key 並重置 balance/purchased，同時保留語言與 intro seen。
- 死碼：移除 sendChat 的 setTasks 後，保留 isTaskIntent 與 tasks/badge/面板欄位作為未來明確任務入口，初始 tasks=[]、badge 0、面板空狀態；驗證聊天不改 tasks；不新增任何自動建任務路徑。
- 零遮擋容差：交集寬高皆必須 ≤0px（無交集），元素在視窗內 ±1px，固定高度桌機 180px／手機 150px（±1px），`scrollHeight > clientHeight` 時 `overflow-y:auto` 可捲動。
- 正式站指紋：以 HTTP response bytes 為準（curl -s | wc -c，部署前後實測相等；前階段 HTTP bytes 為 25745，本地檔案 chars 24953 非比較基準）；特徵計數 shop-btn=1/panorama=7/top-btn=11/酷酷窩>=7、不含 ui-stage1。
- 合規驗收列：preflight 四項（preflight_registry/supervisor_selection/supervisor_strength/supervisor_preference）PASS；nohup 內部稽核伺服器（PID /tmp/opencode/stage18-local.pid、log /tmp/opencode/stage18-local.log；不列入交付）；手機通知 `python3 factory/notify_phone.py --message ...` 實送 HTTP 200 並存 evidence/stage18-notify.txt；手機尺寸截圖 390×844/360×640/320×568；部署連結 HTTP 200 實測；終端機同意沿用 evidence/stage5-terminal-consent.txt（前端虛擬 UI 不執行真實 shell）；部署流程每階段 commit+push main。
- 風險/備份/回滾：開工前備份 /tmp/opencode/backup-stage18/src；基準 commit 1694b9d；本階段 commit 可 git revert，GitHub Pages 可回滾上一版；風險：音樂 CC BY 3.0 需保留署名 Kevin MacLeod/incompetech.com 與授權連結；localStorage 為本機示範資料無後端；無實機手機/人耳（Chrome headless CDP 實測 currentTime/paused/volume）。

## 第二十五階段規格補充（2026-12-31）
- 意圖判斷不得使用使用者文字關鍵字 regex；以 AI 意圖分類器回傳 {intent, reply} 決定 command/chat，command 建立任務，chat 只回覆。
- AI 呼叫（OpenRouter 優先、Pollinations 免費備援）失敗需重試至少一次，限流/區段阻擋等待重試，仍失敗顯示白話錯誤。
- OpenRouter OAuth 金鑰驗證後存 localStorage（同步 sessionStorage），重載或新分頁可恢復已連結且不重複兌換 code、不重新註冊；已連結時直接使用保存金鑰。
- 預覽維持公開不同路徑、不覆蓋正式站、不提供本機網址；工人僅三指定免費模型，付費僅兩位 DeepSeek 監督者並附逐項 cost 證據。

## 第二十六階段規格補充（2026-12-31）
- 背景音樂：離開網站/切背景自動暫停，回站且原音效開啟時自動恢復原音量；手動關聲不恢復。
- AI 連結：OAuth 金鑰保存 localStorage，回站/重載驗證後設定顯示已連結，不重複兌換 code、不重註冊。
- 場景：選擇即保存（kw_stage1_scene_v1），重載還原。
- 卡片互動：面板、場景選單、訊息紀錄卡、AI 卡、確認框與開場卡點擊外部一律自動隱藏，避免圖層遮擋。
- 預覽維持公開不同路徑、不覆蓋正式站、不提供本機網址；工人僅三指定免費模型，付費僅兩位 DeepSeek 監督者並附逐項 cost 證據。

## 第二十七階段規格補充（2026-12-31）
- 授權回傳：PKCE verifier 同步保存 session/local，回傳 code 兌換一次，成功金鑰存 local+session，清除 verifier 與 URL code；金鑰驗證三態，401/403 才清除，暫時錯誤保留連結避免重註冊。
- 已連結顯示：註冊後設定帳號顯示已連結、點帳號只顯示解除確認；連結處理中不開註冊卡；不重複呼叫 /auth/keys。
- 訊息框提醒：linked、已保存金鑰或 callback code 存在時點擊訊息框不得顯示未註冊提醒；linked 時清除既有 toast；解除連結後恢復提醒。
- 預覽維持公開不同路徑、不覆蓋正式站、不提供本機網址；工人僅三指定免費模型，付費僅兩位 DeepSeek 監督者並附逐項 cost 證據。

## 第二十八階段規格補充（2026-12-31）
- 訊息紀錄卡開啟、訊息新增或 busy 狀態變動時必須自動捲到最新訊息。
- 覆蓋層（面板、AI 卡、確認框、開場卡、Toast）z-index 必須高於聊天列與一般 UI，點擊外部關閉且不得讓下層 UI 被點擊或遮擋。
- 授權回傳保存已連結（PKCE 雙備援、金鑰 local+session、設定顯示已連結、不重註冊、已連結點訊息框無未註冊提醒）。
- 場景選擇保存並於重載還原；意圖判斷維持 AI 語意分類不使用關鍵字。
- 預覽維持公開不同路徑、不覆蓋正式站、不提供本機網址；工人僅三指定免費模型，付費僅兩位 DeepSeek 監督者並附逐項 cost 證據。

## 第二十九階段規格補充（2026-12-31）
- 授權回傳：URL 有 code/error 必須走 callback；等待覆蓋層顯示期間不得標記已連結；必須取得 /auth/keys 成功 key 並通過 /key 驗證 valid（暫時錯誤重試）才保存已連結；缺失 verifier 或兌換失敗一律清除舊連結要求重新授權；已連結者提供重新授權按鈕。
- 圖層：覆蓋層 z-index 高於聊天列；data-layer-open=true 時底層 UI pointer-events:none；modal 外部關閉用 click 避免 pointerdown 點穿；點擊外部後不得聚焦底層輸入或觸發底層提醒；scene menu/history 支援 pointerdown+click 外部關閉。
- 預覽維持公開不同路徑、不覆蓋正式站、不提供本機網址；工人僅三指定免費模型，付費僅兩位 DeepSeek 監督者並附逐項 cost 證據。
