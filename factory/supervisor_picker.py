#!/usr/bin/env python3
"""Select two supervisors from candidate test results.

Criteria: strongest (score), highest quota, stable, different family, real-test passed.
Input JSON format: [{"name":..., "family":..., "source":..., "quota_pct":90, "stable":true, "smoke_ok":true, "score":95}, ...]
Usage:
  python3 factory/supervisor_picker.py --input candidates.json
  cat candidates.json | python3 factory/supervisor_picker.py --input -
"""
from __future__ import annotations
import argparse, json, sys
from pathlib import Path

def load(path:str):
    if path=='-':
        return json.load(sys.stdin)
    return json.loads(Path(path).read_text(encoding='utf-8'))

def ok(c):
    return bool(c.get('smoke_ok')) and bool(c.get('stable')) and float(c.get('quota_pct',0)) > 0

def rank_key(c):
    # higher is better: score, quota, stable, smoke
    return (float(c.get('score',0)), float(c.get('quota_pct',0)), 1 if c.get('stable') else 0, 1 if c.get('smoke_ok') else 0)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--input', required=True)
    args=ap.parse_args()
    candidates=load(args.input)
    eligible=[c for c in candidates if ok(c)]
    eligible.sort(key=rank_key, reverse=True)
    print('=== 監督者選擇程式（排行榜/額度/實測）===')
    print(f'candidates={len(candidates)} eligible={len(eligible)}')
    for c in eligible:
        print(f"- {c.get('name')} family={c.get('family')} source={c.get('source')} score={c.get('score')} quota={c.get('quota_pct')}% stable={c.get('stable')} smoke_ok={c.get('smoke_ok')}")
    if len(eligible) < 2:
        print('[BLOCKED] eligible supervisors < 2')
        return 1
    first=eligible[0]
    second=None
    for c in eligible[1:]:
        if str(c.get('family')).lower() != str(first.get('family')).lower():
            second=c; break
    if not second:
        print('[BLOCKED] cannot find two supervisors with different family')
        return 1
    result={
        'factory_supervisor': first['name'],
        'project_supervisor': second['name'],
        'reason': 'selected by strongest score, highest quota, stable, different family, smoke_ok',
    }
    print('SELECTED_FACTORY_SUPERVISOR=', first['name'])
    print('SELECTED_PROJECT_SUPERVISOR=', second['name'])
    print('DIFFERENT_FAMILY=', first.get('family'), 'vs', second.get('family'))
    print('[PASS] selection complete')
    return 0

if __name__=='__main__':
    raise SystemExit(main())
