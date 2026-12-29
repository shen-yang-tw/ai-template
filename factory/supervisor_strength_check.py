#!/usr/bin/env python3
"""Supervisor strength gate.

Policy: the two supervisors (factory + project) must be the STRONGEST tier.
Weak models must never hold or substitute a supervisor role; weak models may
only be workers.

Classification comes from factory/model-strength.json:
  weak   -> matches weak_patterns or listed in weak_models
  strong -> listed in strong_tier or matches strong_patterns (and not weak)
  unknown-> anything else (not allowed as a supervisor)

Usage:
  python3 factory/supervisor_strength_check.py [--repo-root .] [--registry factory/supervisor-registry.md]
Exit 1 = blocked.
"""
from __future__ import annotations
import argparse, json, re
from pathlib import Path

HERE = Path(__file__).resolve().parent


def load_strength(path: Path) -> dict:
    return json.loads(path.read_text(encoding='utf-8'))


def classify(ref: str, s: dict) -> str:
    low = ref.lower()
    strong_models = s.get('strong_models') or s.get('strong_tier', [])
    if ref in strong_models:
        return 'strong'
    if ref in s.get('weak_models', []) or any(p in low for p in s.get('weak_patterns', [])):
        return 'weak'
    if ref in s.get('strong_tier', []) or any(p in low for p in s.get('strong_patterns', [])):
        return 'strong'
    return 'unknown'


def extract_models(text: str) -> dict:
    """Pull the model column from the assignment table rows."""
    out = {}
    for line in text.splitlines():
        m = re.match(r'\|\s*\*\*(工廠監督者|專案監督者|工人[^*]*)\*\*\s*\|\s*([^|]+)\|', line)
        if not m:
            continue
        role = '工人' if m.group(1).startswith('工人') else m.group(1)
        raw = m.group(2).strip()
        # first backticked token, else first token before family separator
        bt = re.search(r'`([^`]+)`', raw)
        model = bt.group(1) if bt else raw.split()[0] if raw else ''
        out[role] = model
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--repo-root', default='.')
    ap.add_argument('--registry')
    ap.add_argument('--strength', default=str(HERE / 'model-strength.json'))
    args = ap.parse_args()
    root = Path(args.repo_root).resolve()
    reg = Path(args.registry) if args.registry else root / 'factory/supervisor-registry.md'

    print('=== 監督者「最強模型」程式檢查 ===')
    print(f'registry: {reg}')
    fails = []

    def ok(name, cond, detail=''):
        print(f"[{'PASS' if cond else 'FAIL'}] {name} {detail}".strip())
        if not cond:
            fails.append(name)

    if not reg.exists():
        print('[BLOCKED] 找不到監督者登記檔。')
        return 1
    s = load_strength(Path(args.strength))
    text = reg.read_text(encoding='utf-8', errors='replace')
    models = extract_models(text)
    print(f'parsed: {models}')

    for role in ('工廠監督者', '專案監督者'):
        model = models.get(role, '')
        tier = classify(model, s) if model else 'missing'
        print(f'  {role}: {model or "(未設定)"} -> {tier}')
        ok(f'{role}_present', bool(model) and model not in ('—', '待定'))
        ok(f'{role}_is_strong', tier == 'strong', f'tier={tier}')

    worker = models.get('工人', '')
    if worker:
        wt = classify(worker, s)
        print(f'  工人: {worker} -> {wt}（weak 當工人＝允許）')
        ok('worker_role_allows_weak', True, f'tier={wt}')

    # A weak model must not be recorded as a substitute supervisor (暫代/頂替).
    # Only supervisor table rows count, so rule/說明 prose is ignored.
    for line in text.splitlines():
        if not line.strip().startswith('|'):
            continue
        if '監督者' not in line or ('暫代' not in line and '頂替' not in line):
            continue
        cands = re.findall(r'`([^`]+)`', line) + re.findall(r'\b([a-z0-9][\w.-]*/[\w:./-]+)', line, re.I)
        weak_cands = [c for c in cands if '/' in c and classify(c, s) == 'weak']
        if weak_cands:
            print(f'[FAIL] 疑似以弱模型暫代監督者：{" ".join(weak_cands)[:120]}')
            fails.append('weak_model_substituting_supervisor')

    if fails:
        print(f'[BLOCKED] 監督者強度檢查失敗：{len(fails)} 項。弱模型不得頂替監督者，弱模型只能當工人。')
        for f in fails:
            print(' -', f)
        return 1
    print('[PASS] 兩位監督者皆為最強（strong）等級；弱模型僅用於工人。')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
