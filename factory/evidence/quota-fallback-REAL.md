# 真實額度滿自動切換 — 證據紀錄

- 日期：2026-12-29（Asia/Taipei）
- OpenCode 版本：v2.6.7
- 執行者：opencode / DeepSeek V4.1 Flash（本次會話）

## 1. 移除舊外掛
- 舊外掛：`@smart-coders-hq/opencode-model-fallback`
- 移除項目：
  - `~/.config/opencode/opencode.json` 內的 `plugin` 參照
  - `~/.config/opencode/model-fallback.json`
  - `~/.config/opencode/node_modules/`（含 `@smart-coders-hq`）
  - `~/.config/opencode/package.json`/`package-lock.json` 的舊依賴與 overrides
  - `~/.cache/opencode/npm/@smart-coders-hq/`
- 證據（舊外掛在 v2 本來就載入失敗）：
  ```
  level=WARN message="failed to load plugin" target=@smart-coders-hq/opencode-model-fallback
  cause="PluginModule.LoadError: Plugin must export a default definition with an id and an effect or setup function."
  ```
  （即舊外掛在 OpenCode v2 從未生效；「自動切換」實際不存在。）
- 驗證：`find ~/.cache/opencode/npm` 只剩 `@azumag`；`~/.config/opencode` 已無 `smart-coders` 參照。

## 2. 安裝新外掛（OpenCode v2 官方用法）
- 外掛：`@azumag/opencode-rate-limit-fallback@2.2.0`（opencode-v2 版，main=dist/v2.js）
- `~/.config/opencode/opencode.json`
  ```json
  { "$schema": "https://opencode.ai/config.json",
    "plugins": ["@azumag/opencode-rate-limit-fallback@2.2.0"] }
  ```
- 載入證據（OpenCode 結構化日誌）：
  ```
  msg="loading plugin" id=@azumag/opencode-rate-limit-fallback@2.2.0
  entrypoint=file:///home/shenny/.cache/opencode/npm/@azumag/opencode-rate-limit-fallback@2.2.0/.../dist/v2.js
  ```

## 3. 備援鏈設定 DeepSeek → Qwen → GLM
- `~/.config/opencode/rate-limit-fallback.json`
  ```json
  "fallbackModels": [
    { "providerID": "opencode",   "modelID": "deepseek-v4.1-flash-free" },
    { "providerID": "openrouter", "modelID": "qwen/qwen3.8-flash" },
    { "providerID": "openrouter", "modelID": "z-ai/glm-5.3" }
  ]
  ```

## 4. 資安掃描（零高風險）
- `npm audit`（安裝 `@azumag/opencode-rate-limit-fallback@2.2.0`）：
  ```
  found 0 vulnerabilities
  {"info":0,"low":0,"moderate":0,"high":0,"critical":0,"total":0}
  ```
- 執行期依賴數：`dependencies: {}`（v2 版無任何 runtime 依賴）。
- 靜態掃描 dist/：無 `child_process`、`eval`、`new Function`、`fetch`、外部 URL。

## 5. 真實觸發（禁止模擬）— 用額度滿模型真實切換
指令：
```
opencode run --standalone -m opencode/deepseek-v4.1-flash-free --format json "Reply with exactly: OK"
```
真實結果（原文）：
```
RETRY attempt=2 error=provider.free-limit status=429
  providerSuggests=4350000ms   (供應商建議 ~72.5 分鐘後再試)
  retryAt=<錯誤時間+1000ms>     (外掛改用 1 秒後重試 → 覆寫決定)
TEXT: OK

session messages:
  MODEL-SWITCHED: opencode/deepseek-v4.1-flash-free  =>  openrouter/qwen/qwen3.8-flash
  ASSISTANT ran on: openrouter/qwen/qwen3.8-flash | text: ["OK"]
```
- 真 429（`FreeUsageLimitError` / `provider.free-limit`）→ 外掛真的把 session 模型換成 Qwen → 由 Qwen 產出「OK」。
- 無人工偽造事件；`model-switched` 為 OpenCode 會話資料庫實際紀錄。

第二次獨立真實觸發（不同鏈）：session 由 `opencode/deepseek-v4.1-flash-free` 真實切換到 `opencode/iceman-free`，亦產出「OK」（證明依鏈序挑下一個模型）。

## 6. 證據檔位置
- `factory/evidence/final-realtrigger-20261229-201702/`（run.jsonl、session-messages.json、session.txt）
- `factory/evidence/realfallback-20261229-201432.log`（--print-logs 完整日誌）
- `factory/evidence/realjson-20261229-201444.log`
- `factory/evidence/multihop-20261229-201504.log`
- `factory/evidence/npm-audit-azumag.txt`

## 6.5 預設模型設為 deepseek-v4.1-flash-free（依指示）＋真實驗證
- `~/.config/opencode/opencode.json` 新增根層 `model`：
  ```json
  { "$schema": "https://opencode.ai/config.json",
    "model": "opencode/deepseek-v4.1-flash-free",
    "plugins": ["@azumag/opencode-rate-limit-fallback@2.2.0"] }
  ```
- OpenCode 實際解析後（`GET /api/config`）：
  ```json
  {"model":{"providerID":"opencode","model":"deepseek-v4.1-flash-free"},
   "plugins":["@azumag/opencode-rate-limit-fallback@2.2.0"]}
  ```
- 真實驗證（**不指定 -m，直接用預設模型**）：
  ```
  $ opencode run --standalone --format json "Reply with exactly: OK"
  RETRY attempt=2 error=provider.free-limit status=429 providerSuggests=3770000ms retryAt=+1000ms
  TEXT: OK
  session: MODEL-SWITCHED  =>  openrouter/qwen/qwen3.8-flash
  ASSISTANT ran on: openrouter/qwen/qwen3.8-flash | text: ["OK"]
  ```
- 證據：`factory/evidence/default-model-realtrigger-20261229-201813/`

## 7. 備註（誠實）
- 外掛 v2 版（dist/v2.js）不輸出 metrics 檔（metrics/circuit breaker 屬 v1 版功能），故證據以 OpenCode 會話紀錄與日誌為準。
- `z-ai/glm-5.3:free` 實測不穩（Provider returned error），故 GLM 鏈結改用穩定的 `z-ai/glm-5.3`。
- 預設模型已依指示設為 `opencode/deepseek-v4.1-flash-free`（即鏈頭）。注意：該模型目前免費額度已滿，新會話會真實 429 後自動切到付費備援（Qwen／GLM），可能產生費用。
