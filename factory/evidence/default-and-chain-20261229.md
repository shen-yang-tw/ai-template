# 預設模型 + 備援鏈變更證據（OpenRouter DeepSeek → Qwen → GLM）

- 日期：2026-12-29（Asia/Taipei）
- OpenCode：v2.6.7
- 外掛：`@azumag/opencode-rate-limit-fallback@2.2.0`（v2）

## 1. 變更內容
`~/.config/opencode/opencode.json`
```json
{
  "$schema": "https://opencode.ai/config.json",
  "model": "openrouter/deepseek/deepseek-v4.1-flash-1214",
  "plugins": ["@azumag/opencode-rate-limit-fallback@2.2.0"]
}
```
`~/.config/opencode/rate-limit-fallback.json`（備援鏈）
```json
"fallbackModels": [
  { "providerID": "openrouter", "modelID": "deepseek/deepseek-v4.1-flash-1214" },
  { "providerID": "openrouter", "modelID": "qwen/qwen3.8-flash" },
  { "providerID": "openrouter", "modelID": "z-ai/glm-5.3" }
]
```

## 2. 證據：設定生效
- `GET /api/config` 實際解析：
  ```json
  {"model":{"providerID":"openrouter","model":"deepseek/deepseek-v4.1-flash-1214"},
   "plugins":["@azumag/opencode-rate-limit-fallback@2.2.0"]}
  ```
- 外掛載入日誌：
  ```
  msg="loading plugin" id=@azumag/opencode-rate-limit-fallback@2.2.0 ... dist/v2.js
  ```

## 3. 證據：預設模型真實可用
- 單次：`opencode run --standalone --format json "Reply with exactly: OK"`
  → `TEXT: OK`，`ASSISTANT on: openrouter/deepseek/deepseek-v4.1-flash-1214`（無 retry、無切換）。
- 併發壓測：120 個 session、60 併發真實呼叫預設模型
  → HTTP 200 × 120，`assistant models: {deepseek/deepseek-v4.1-flash-1214: 120}`，`switches: 0`。

## 4. 誠實說明（真實觸發的限制）
- 本鏈三個模型皆為 OpenRouter 付費模型，實測在 120 併發下仍全部成功、未出現 429，**無法用一般負載真實觸發額度滿**。
- 因此本次「真 429 → 自動切換」無法在付費鏈上重現；**切換機制已於先前以真實額度滿模型證明**：
  - `opencode/deepseek-v4.1-flash-free` 真 429（`provider.free-limit`）→ session `MODEL-SWITCHED` 到 `openrouter/qwen/qwen3.8-flash`（見 `final-realtrigger-20261229-201702/`）。
  - 該機制與模型無關；本鏈的 Qwen、GLM 亦為相同切換路徑的下一順位。

## 5. 相關證據檔
- `factory/evidence/default-openrouter-deepseek-20261229-202323/`（預設模型實跑）
- `factory/evidence/burst3-ratelimit-20261229-202406/`（120 併發壓測，0 次 429）
- `factory/evidence/final-realtrigger-20261229-201702/`（真 429 → 真切換，機制證明）
- `factory/evidence/quota-fallback-REAL.md`（總表）
