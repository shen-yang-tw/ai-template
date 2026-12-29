#!/usr/bin/env python3
"""Spec gate: project supervisor must write detailed spec; factory supervisor must score pass before dispatch.

Usage:
  python3 factory/spec_gate_check.py --handover projects/<name>/HANDOVER-STATE.md --sdd projects/<name>/SDD.md
Exit 1 = blocked.
"""
from __future__ import annotations
import argparse, re
from pathlib import Path

def read(p:Path)->str:
    return p.read_text(encoding='utf-8', errors='replace') if p.exists() else ''

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('--handover', required=True)
    ap.add_argument('--sdd', required=True)
    ap.add_argument('--min-score', type=int, default=95)
    args=ap.parse_args()
    hpath=Path(args.handover); sdd=Path(args.sdd)
    h=read(hpath); s=read(sdd)
    failures=[]
    def ok(name,cond,detail=''):
        print(f"[{'PASS' if cond else 'FAIL'}] {name} {detail}".strip())
        if not cond: failures.append(name)

    print('=== 規格閘門檢查（先規格後派工）===')
    ok('sdd_exists', sdd.exists(), str(sdd))
    ok('handover_exists', hpath.exists(), str(hpath))

    # detailed spec checks
    required_sections = ['需求','目標','功能','驗收','隱私','部署','測試','規格']
    found=[k for k in required_sections if re.search(k, s)]
    ok('sdd_has_required_sections', len(found) >= 5, f'found={found}')
    ok('sdd_min_length', len(s.strip()) >= 200, f'chars={len(s.strip())}')

    # project supervisor wrote spec
    ok('handover_has_project_supervisor', bool(re.search(r'專案監督者', h)))
    ok('handover_has_spec_author', bool(re.search(r'規格撰寫|SDD 撰寫|專案監督者.*規格|spec author', h, re.I)))

    # factory supervisor scoring
    ok('handover_has_factory_supervisor', bool(re.search(r'工廠監督者', h)))
    m=re.search(r'規格閘門評分[^\n]*?(\d{1,3})', h)
    score=int(m.group(1)) if m else None
    ok('handover_has_spec_gate_score', score is not None, f'score={score}')
    if score is not None:
        ok('spec_gate_score_meets_standard', score >= args.min_score, f'score={score} min={args.min_score}')
    ok('handover_has_spec_gate_pass', bool(re.search(r'規格閘門.*PASS|規格閘門評分.*PASS|spec gate.*pass', h, re.I)))

    # dispatch allowed only after pass
    ok('handover_has_dispatch_allowed_field', bool(re.search(r'可派工|可動工|dispatch allowed', h, re.I)))
    if score is not None and score < args.min_score:
        ok('dispatch_blocked_when_score_low', bool(re.search(r'可派工[：: ]*否|可動工[：: ]*否|dispatch allowed[：: ]*no', h, re.I)))

    print('---')
    if failures:
        print(f'[BLOCKED] spec gate failed: {len(failures)} issue(s). 工廠監督未高標準通過前，不准派工動工。')
        for f in failures: print(' -',f)
        return 1
    print('[PASS] 規格閘門通過，可派工動工。')
    return 0

if __name__=='__main__':
    raise SystemExit(main())
