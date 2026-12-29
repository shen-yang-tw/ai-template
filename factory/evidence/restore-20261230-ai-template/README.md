# 還原 ai-template 到橘貓專案開始前（只保留工廠模板）

- 日期：2026-12-30（Asia/Taipei）
- 對象：工作區 repo `shen-yang-tw/ai-template`（公開）
- 決策：改寫歷史只留工廠模板並強制推送；`ai-template` 排除 `projects/`，專案各自推到自己 repo。

## 1. 還原前（問題）
- `ai-template` 的第一個 commit 就是橘貓專案；整個 repo 共有 10 個 commit，全部與專案有關，且含：
  - `projects/orange-cat-stars-catch-20261229/`（21 檔）
  - `.github/workflows/deploy.yml`（把專案資料夾部署到 `ai-template` 的 GitHub Pages）
- 遠端 `origin/main` = `8a654b9`（公開可見專案內容）。
- 還原前紀錄：`before_log.txt`（10 個 commit）、`before_heads.txt`。

## 2. 備份（可完整回復）
- `.backups/restore-20261230-001134/ai-template-before-restore.bundle`（`git bundle --all`）
- `.backups/restore-20261230-001134/dot-git-copy`（完整 `.git` 複本）
- `.backups/restore-20261230-001134/workspace-tree-before.tar.gz`（工作區檔案快照）
- 回復方式：`git clone .backups/restore-20261230-001134/ai-template-before-restore.bundle` 或還原 bundle／dot-git-copy。

## 3. 做了什麼
1. `.gitignore` 加入 `projects/`（`ai-template` 不含任何專案；專案各自推到自己 repo）。
2. 重寫 `ai-template` 歷史為**單一 commit**，內容只保留工廠模板：
   - 保留：`AGENTS.md`、`CHANGELOG.md`、`CLAUDE.md`、`GEMINI.md`、`README.md`、`.gitignore`、`.github/copilot-instructions.md`、`factory/`。
   - 移除：`projects/`（含橘貓專案）與 `.github/workflows/deploy.yml`（專案專用 Pages 部署）。
3. 以 `--force-with-lease` 強制推送覆蓋遠端 `ai-template`。
4. 更新 repo 描述（移除遊戲字樣）。
5. 本機 `projects/orange-cat-stars-catch-20261229/` **檔案保留在磁碟**（僅不再納入 `ai-template`），可照常推到專案自己的 repo。

## 4. 還原後（證據）
```
$ git log --oneline
75f6c12 chore: 還原到橘貓專案開始前（ai-template 僅保留工廠模板；移除 projects/ 與專案專用 deploy.yml）

$ git ls-remote origin main
75f6c1230ec79e857160e83f9e1f0891a157b08d  refs/heads/main

$ gh api repos/shen-yang-tw/ai-template/contents --jq '.[].name'
.github  .gitignore  AGENTS.md  CHANGELOG.md  CLAUDE.md  GEMINI.md  README.md  factory

$ gh api repos/shen-yang-tw/ai-template/contents/projects
HTTP 404 Not Found        # 專案已不在 ai-template

$ gh api repos/shen-yang-tw/orange-cat-stars-catcher/contents --jq '.[].name'
.github  .gitignore  HANDOVER-STATE.md  ...  index.html  src  tests   # 專案 repo 內容完整保留
```

推送輸出：
```
To https://github.com/shen-yang-tw/ai-template.git
 + 8a654b9...75f6c12 main -> main (forced update)
```

## 5. 後續規則（本次落實）
- `ai-template`（工作區 repo）**只放工廠模板，不含 `projects/`**（已用 `.gitignore` 排除）。
- 每個專案**只把該專案資料夾**推送到專案自己的 GitHub repo（例：`projects/orange-cat-stars-catch-20261229/` → `shen-yang-tw/orange-cat-stars-catcher`）。

## 6. 證據檔
- `before_log.txt`、`before_heads.txt`、`after_log.txt`、`after_top_level.txt`
- `remote_main_ref.txt`、`remote_top_level.txt`、`remote_projects_404.txt`、`project_repo_intact.txt`、`repo_meta.txt`
- 備份：`.backups/restore-20261230-001134/`
