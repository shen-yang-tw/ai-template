#!/usr/bin/env python3
"""Supervisor preference gate.

Rule (DISPATCH.md / registry):
  1. Test Gemini (free) first. If available -> factory supervisor must be Gemini.
     If unavailable -> factory supervisor must be Qwen.
  2. Project supervisor must be DeepSeek.
  3. Subsequent workers: free models first, then paid.

Usage:
  python3 factory/supervisor_preference_check.py [--repo-root .]
  python3 factory/supervisor_preference_check.py --gemini-status unavailable
Exit 1 = blocked.
"""
from __future__ import annotations
import argparse, json, re, shutil, subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent


def gemini_status(override: str | None):
    if override in ('available', 'unavailable'):
        return override, f'override={override}'
    if not shutil.which('agy'):
        return 'unavailable', 'agy CLI 未安裝'
    try:
        out = subprocess.run(['agy', 'usage'], capture_output=True, text=True, timeout=60).stdout
    except Exception as e:
        return 'unavailable', f'agy usage 失敗：{e}'
    m = re.search(r'Weekly Limit Remaining\s+(\d+)%', out)
    if m:
        pct = int(m.group(1))
        return ('available' if pct > 0 else 'unavailable'), f'agy usage 每週剩餘 {pct}%'
    return 'unavailable', (out.strip()[:160] or '難以判定，保守視為不可用')


def extract(text: str, role_marker: str) -> str:
    for line in text.splitlines():
        if role_marker in line and line.strip().startswith('|'):
            cols = [c.strip() for c in line.strip().strip('|').split('|')]
            if len(cols) > 1:
                bt = re.search(r'`([^`]+)`', cols[1])
                return bt.group(1) if bt else cols[1]
    return ''


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo-root', default='.')
    ap.add_argument('--registry')
    ap.add_argument('--gemini-status', choices=['available', 'unavailable'])
    args = ap.parse_args()
    root = Path(args.repo_root).resolve()
    reg = Path(args.registry) if args.registry else root / 'factory/supervisor-registry.md'

    print('=== 監督者偏好檢查（Gemini 免費 → Qwen／專案 DeepSeek／工人先免費再付費）===')
    fails = []

    def ok(name, cond, detail=''):
        print(f"[{'PASS' if cond else 'FAIL'}] {name} {detail}".strip())
        if not cond:
            fails.append(name)

    if not reg.exists():
        print('[BLOCKED] 找不到監督者登記檔。')
        return 1
    text = reg.read_text(encoding='utf-8', errors='replace')
    fac = extract(text, '**工廠監督者**')
    proj = extract(text, '**專案監督者**')
    worker_line = next((l for l in text.splitlines() if '**工人' in l and l.strip().startswith('|')), '')
    print(f'factory_supervisor: {fac}')
    print(f'project_supervisor: {proj}')

    gstat, greason = gemini_status(args.gemini_status)
    print(f'gemini_free: {gstat} ({greason})')
    ok('gemini_status_determined', gstat in ('available', 'unavailable'))

    override_no_qwen = 'USER_SUPERVISOR_OVERRIDE_NO_QWEN=1' in text
    if override_no_qwen and 'deepseek-v4.1' in fac.lower():
        ok('factory_supervisor_is_deepseek_v41_override', True, f'使用者明確指定工廠監督者 DeepSeek V4.1、不用 Qwen（覆蓋舊偏好規則）；實際={fac}')
    elif gstat == 'available':
        ok('factory_supervisor_is_gemini', 'gemini' in fac.lower(), f'Gemini 免費可用，工廠監督者須為 Gemini；實際={fac}')
    else:
        ok('factory_supervisor_is_qwen', 'qwen' in fac.lower(), f'Gemini 免費不可用，工廠監督者須為 Qwen；實際={fac}')

    ok('project_supervisor_is_deepseek', 'deepseek' in proj.lower(), f'專案監督者須為 DeepSeek；實際={proj}')

    # workers free first
    weak = json.loads((HERE / 'model-strength.json').read_text(encoding='utf-8'))
    worker_primary = ''
    bt = re.search(r'`([^`]+)`', worker_line)
    if bt:
        worker_primary = bt.group(1)
    wlow = worker_line.lower()
    free_first_recorded = ('免費' in worker_line and ('先' in worker_line or '優先' in worker_line)) or 'free' in wlow
    primary_is_free = ('free' in worker_primary.lower()) or worker_primary in weak.get('weak_models', [])
    ok('worker_free_first', bool(worker_line) and (free_first_recorded or primary_is_free),
       f'工人須先免費再付費；實際 primary={worker_primary or "(未設定)"}')

    if fails:
        print(f'[BLOCKED] 監督者偏好檢查失敗：{len(fails)} 項。')
        for f in fails:
            print(' -', f)
        return 1
    print('[PASS] 監督者偏好符合：工廠＝Gemini/Qwen（依 Gemini 可用性）、專案＝DeepSeek、工人先免費再付費。')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
