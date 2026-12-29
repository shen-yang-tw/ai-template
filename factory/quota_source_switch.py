#!/usr/bin/env python3
"""Quota source auto-switch helper (3-way).

Rule: OpenCode / OpenRouter / Antigravity must auto-switch mutually.
- if current source quota exhausted/unavailable -> switch to next available source.
- if all exhausted/unavailable -> block and require alarm/wait with evidence.

Usage:
  python3 factory/quota_source_switch.py --current opencode --status quota_exhausted --openrouter-status ok --antigravity-status ok
  python3 factory/quota_source_switch.py --current openrouter --status 429 --opencode-status ok --antigravity-status quota_exhausted
"""
from __future__ import annotations
import argparse, json

SOURCES = ["opencode", "openrouter", "antigravity"]
EXHAUSTED = {"quota_exhausted","429","rate_limited","provider.free-limit","freeusagelimiterror","insufficient_quota","resource_exhausted","limit_reached","credits_exhausted","unavailable","timeout","low_quota"}


def norm(s: str) -> str:
    return s.strip().lower()


def is_exhausted(status: str) -> bool:
    return norm(status) in EXHAUSTED


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--current", required=True, choices=SOURCES)
    ap.add_argument("--status", required=True)
    ap.add_argument("--opencode-status", default="unknown")
    ap.add_argument("--openrouter-status", default="unknown")
    ap.add_argument("--antigravity-status", default="unknown")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()

    status_map = {
        "opencode": norm(args.opencode_status),
        "openrouter": norm(args.openrouter_status),
        "antigravity": norm(args.antigravity_status),
    }
    current = norm(args.current)
    status_map[current] = norm(args.status)  # explicit current status wins

    current_exhausted = is_exhausted(status_map[current])
    # priority: prefer the other two in stable order, skipping current
    candidates = [s for s in SOURCES if s != current]
    next_source = None
    for c in candidates:
        if not is_exhausted(status_map[c]):
            next_source = c
            break

    if not current_exhausted:
        action, reason, exit_code = "stay", "current source still usable", 0
        next_source = current
    elif next_source:
        action, reason, exit_code = "switch", f"{current} exhausted/unavailable; auto-switch to {next_source}", 0
    else:
        action, reason, exit_code = "block", "all sources exhausted/unavailable; record evidence and wait for alarm/recovery", 2

    out = {
        "current": current,
        "status": status_map[current],
        "statuses": status_map,
        "action": action,
        "next": next_source,
        "reason": reason,
    }
    if args.json:
        print(json.dumps(out, ensure_ascii=False))
    else:
        print("=== 額度來源自動切換檢查（OpenCode / OpenRouter / Antigravity）===")
        for k,v in status_map.items():
            print(f"status.{k}: {v}")
        print(f"current: {current}")
        print(f"action: {action}")
        print(f"next: {next_source}")
        print(f"reason: {reason}")
        print("RESULT:", "STAY" if action=="stay" else ("AUTO_SWITCH_REQUIRED" if action=="switch" else "BLOCKED_ALL_EXHAUSTED"))
    return exit_code

if __name__ == "__main__":
    raise SystemExit(main())
