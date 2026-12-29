#!/usr/bin/env python3
"""Preflight hard gate: supervisor registry must exist and be read before work starts.

Usage:
  python3 factory/preflight_registry_check.py [--handover path/to/HANDOVER-STATE.md]

Exit codes:
  0 = pass (registry exists/readable; optional handover checks passed)
  1 = blocked (missing registry / unreadable / missing handover evidence)
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path


def fail(msg: str) -> None:
    print(f"[BLOCKED] {msg}")
    sys.exit(1)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--handover", help="Project HANDOVER-STATE.md to verify preflight evidence")
    parser.add_argument("--repo-root", default=".", help="Repo/workspace root (default: .)")
    args = parser.parse_args()

    root = Path(args.repo_root).resolve()
    registry = root / "factory" / "supervisor-registry.md"

    print("=== 開工前監督者登記程式檢查 ===")
    print(f"workspace: {root}")
    print(f"registry:  {registry}")

    if not registry.exists():
        fail("找不到 factory/supervisor-registry.md。沒讀登記，不准開工。")
    if not registry.is_file():
        fail("factory/supervisor-registry.md 不是可讀取檔案。沒讀登記，不准開工。")

    text = registry.read_text(encoding="utf-8", errors="replace").strip()
    if not text:
        fail("factory/supervisor-registry.md 是空的。沒讀登記，不准開工。")

    # Basic content checks
    required_markers = ["工廠監督者", "專案監督者", "工人"]
    missing = [m for m in required_markers if m not in text]
    if missing:
        fail(f"登記檔缺少必要角色欄位：{missing}。沒讀登記，不准開工。")

    # Extract last-updated line
    m = re.search(r"最後更新：([^\n|]+)", text)
    last_updated = m.group(1).strip() if m else "未查到（需補）"
    print(f"registry_last_updated: {last_updated}")

    # Show role lines (evidence of read)
    print("--- 登記角色摘要（已讀取） ---")
    for line in text.splitlines():
        if "| **工廠監督者** |" in line or "| **專案監督者** |" in line or "| **工人" in line:
            print(line.strip())

    if args.handover:
        handover = (root / args.handover).resolve() if not Path(args.handover).is_absolute() else Path(args.handover)
        print(f"handover:  {handover}")
        if not handover.exists():
            fail(f"找不到 HANDOVER-STATE：{handover}。沒讀登記，不准開工。")
        h = handover.read_text(encoding="utf-8", errors="replace")
        checks = [
            ("registry_checked_box", re.search(r"- \[[xX]\] .*監督者登記程式檢查", h)),
            ("registry_read_box", re.search(r"- \[[xX]\] .*supervisor-registry\.md", h)),
            ("identity_recorded", re.search(r"本次身分.*[:：].*\S", h)),
        ]
        missing_checks = [name for name, ok in checks if not ok]
        for name, ok in checks:
            print(f"handover_{name}: {'PASS' if ok else 'FAIL'}")
        if missing_checks:
            fail(f"HANDOVER-STATE 缺少開工登記證據：{missing_checks}。沒讀登記，不准開工。")

    print("[PASS] 監督者登記檢查通過，可以開工。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
