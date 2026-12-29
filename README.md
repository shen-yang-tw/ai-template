# AI 開發工廠 + 專案工作區

AI 助手請先完整閱讀根目錄 [`AGENTS.md`](AGENTS.md)，並照其中的順序與 `factory/supervisor-registry.md` 執行。

## 目錄結構

- `factory/`：企業級模組化工廠方法（目前版號見 [`factory/VERSION`](factory/VERSION)）
  - 治理與派工：`SUPERVISOR.md`、`DISPATCH.md`、`supervisor-registry.md`、`supervisor-benchmark/`
  - 資安、資源與自動化：`SECURITY-AND-MODELS.md`、`QUOTA.md`、`AUTOMATION.md`
  - 全流程與技術模組：`SDLC-DEVSECOPS.md`、`TECH-STACK.md`、`SCORING.md`、`DELIVERY.md`
  - 流程、在地化、接續與升級：`IDEA-TO-SPEC.md`、`ZERO-TECH-TEST.md`、`LOCALE.md`、`LOCALE-TERMS.md`、`HANDOVER.md`、`UPGRADE.md`
  - `factory/templates/`：開新專案或流程用的通用空白範本（`PROJECT-BRIEF`、`SDD`、`TDD`、`WORKFLOW`、`HANDOVER`）
- `projects/`：各個獨立專案資料夾（互相隔離；新需求一律建立新資料夾，自動忽略既有專案）

## 快速上手

1. 對 AI 直接說一句需求即可開工，例如：

```text
照 AGENTS.md，我需要做一個＿＿＿＿，請開始規劃並做到可預覽完成。
```

2. 若要接續某個既有專案，請明確指定資料夾名稱。

## 變更紀錄

見 [`CHANGELOG.md`](CHANGELOG.md)。
