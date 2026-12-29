# 規格變更：前端硬性技術棧（Next.js + React + TypeScript + Tailwind，缺一退回）

- 日期：2026-12-29（Asia/Taipei）
- 類型：工廠規格修改 + 新增程式檢查 + 實跑證據

## 1. 規格修改（檔案）
- `factory/TECH-STACK.md`：前端預設組合改為**硬性**「Next.js + React + TypeScript + Tailwind CSS（缺一退回）」；模組 A 新增硬性技術棧與程式檢查。
- `AGENTS.md`：全廠硬閘門清單加入「前端技術棧」；新增硬閘門「**前端技術棧（硬閘門）**：缺任一項＝程式擋下，自動退回」。
- `factory/DELIVERY.md`：新增交付項 9「前端技術棧（硬性，缺一退回）」。
- `factory/templates/HANDOVER-TEMPLATE.md`：總帳硬閘門新增前端技術棧勾選項。

## 2. 新增程式
- `factory/frontend_stack_check.py`（前端技術棧閘門）
  - 檢查：`next` 依賴、`react` 依賴、`typescript` 依賴 + `tsconfig.json`、`tailwindcss` 依賴 + 設定／使用、TS/TSX 原始碼、`app/`|`pages/`|`src/` 目錄。
  - 用法：`python3 factory/frontend_stack_check.py --project projects/<名稱>` 或 `--dir <前端目錄>`。
- `factory/full_factory_gate.py`：新增 `S9-前端技術棧` 階段（同一邏輯，缺一則 `[STAGE FAIL]`）。

## 3. 實跑證據

### 3.1 前端技術棧閘門
```
# 合規 fixture（next+react+ts+tailwind）
$ python3 factory/frontend_stack_check.py --dir /tmp/fe-ok
[PASS] Next.js / React / TypeScript / Tailwind CSS / TS/TSX 原始碼 / app 目錄
[PASS] 前端技術棧完整（Next.js + React + TypeScript + Tailwind）。      EXIT=0

# 缺 TypeScript + Tailwind → 退回
$ python3 factory/frontend_stack_check.py --dir /tmp/fe-bad
[FAIL] TypeScript（typescript 依賴 + tsconfig.json）
[FAIL] Tailwind CSS（tailwindcss 依賴 + 設定/使用）
[BLOCKED] 前端技術棧缺漏（2 項），缺一退回：                          EXIT=1

# 既有專案 projects/3d-office（有 next/react 但無 tsconfig/ tailwind）→ 退回
$ python3 factory/frontend_stack_check.py --project projects/3d-office
[FAIL] TypeScript（typescript 依賴 + tsconfig.json）
[FAIL] Tailwind CSS（tailwindcss 依賴 + 設定/使用）
[BLOCKED] 前端技術棧缺漏（2 項），缺一退回：                          EXIT=1
```

### 3.2 全廠硬閘門 S9 階段
```
$ python3 factory/full_factory_gate.py --repo-root . --project /tmp/fe-ok
[PASS] [S9-前端技術棧] frontend_next / frontend_react / frontend_typescript+tsconfig / frontend_tailwind / frontend_ts_tsx_sources / frontend_app_or_src_dir

$ python3 factory/full_factory_gate.py --repo-root . --project /tmp/fe-bad
[FAIL] [S9-前端技術棧] frontend_typescript+tsconfig
[FAIL] [S9-前端技術棧] frontend_tailwind
[STAGE FAIL] S9-前端技術棧 count=2
```

### 3.3 完工手機通知
```
$ python3 factory/notify_phone.py --title "工廠規格更新完成" --message "..."
http_status: 200  message_id: 60E16UHdPLdN  → [PASS]
```

## 4. 證據檔
- `factory/evidence/spec-20261229-frontend-stack/`（fe_PASS_fixture.txt、fe_FAIL_missing_ts_tailwind.txt、fe_FAIL_3d_office.txt、full_factory_gate_S9.txt）
- `factory/evidence/phone-notify.log`

## 5. 備註（誠實）
- 既有專案 `projects/3d-office`（Next+React，缺 tsconfig 與 Tailwind）與 `projects/kukuwow`（純文件）在新規則下**未達標**。新規則適用往後專案；是否回頭改既有專案，由你決定（可依你的指示補上 TypeScript/Tailwind 或維持並記錄豁免）。
