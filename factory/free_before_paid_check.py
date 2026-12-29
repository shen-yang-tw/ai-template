#!/usr/bin/env python3
"""Free-before-paid gate.

Policy (QUOTA.md): use free models until they are exhausted, only then fall back
to paid models. A fallback chain that puts a paid model before a still-available
free model is blocked.

Free classification:
- providerID == "opencode" (built-in free pool), or
- the model reference contains "free" / ":free" / "-free".
Overridable with --free and --paid.

Usage:
  python3 factory/free_before_paid_check.py --config ~/.config/opencode/rate-limit-fallback.json
  python3 factory/free_before_paid_check.py --config <c> --exhausted opencode/deepseek-v4.1-flash-free
  python3 factory/free_before_paid_check.py --config <c> --free-candidates opencode/iceman-free,openrouter/z-ai/glm-5.3:free
"""
from __future__ import annotations
import argparse, json
from pathlib import Path


def ref_of(m: dict) -> str:
    return f"{m.get('providerID','?')}/{m.get('modelID','?')}"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--config', default=str(Path.home() / '.config/opencode/rate-limit-fallback.json'))
    ap.add_argument('--exhausted', default='', help='comma list of model refs currently used up (free ones here are OK to skip)')
    ap.add_argument('--free-candidates', default='', help='comma list of known free models that should be tried before paying')
    ap.add_argument('--free', default='', help='comma list of refs to force-classify as free')
    ap.add_argument('--paid', default='', help='comma list of refs to force-classify as paid')
    args = ap.parse_args()

    print('=== 免費模型先用完再付費檢查 ===')
    path = Path(args.config).expanduser()
    if not path.exists():
        print(f'[BLOCKED] 找不到鏈設定檔：{path}')
        return 1
    try:
        cfg = json.loads(path.read_text(encoding='utf-8'))
    except Exception as e:
        print(f'[BLOCKED] 鏈設定檔無法解析：{e}')
        return 1

    chain = [ref_of(m) for m in (cfg.get('fallbackModels') or [])]
    print(f'config: {path}')
    print(f'chain : {chain}')

    force_free = {s.strip() for s in args.free.split(',') if s.strip()}
    force_paid = {s.strip() for s in args.paid.split(',') if s.strip()}
    exhausted = [s.strip() for s in args.exhausted.split(',') if s.strip()]
    candidates = [s.strip() for s in args.free_candidates.split(',') if s.strip()]

    def is_free(ref: str) -> bool:
        if ref in force_paid:
            return False
        if ref in force_free:
            return True
        low = ref.lower()
        return ref.startswith('opencode/') or 'free' in low

    def is_exhausted(ref: str) -> bool:
        return any(e and e in ref for e in exhausted)

    free_in_chain = [r for r in chain if is_free(r)]
    paid_in_chain = [r for r in chain if not is_free(r)]
    print(f'free in chain: {free_in_chain}')
    print(f'paid in chain: {paid_in_chain}')

    issues: list[str] = []

    # Rule 1: no paid model may sit before a still-available free model in the chain.
    first_paid = next((i for i, r in enumerate(chain) if not is_free(r)), None)
    if first_paid is not None:
        for r in chain[first_paid + 1:]:
            if is_free(r) and not is_exhausted(r):
                issues.append(f'付費模型 {chain[first_paid]} 排在某個「尚未用完」的免費模型 {r} 之前（違反免費優先）')

    # Rule 2: if known free candidates exist and are available, they must come
    # before the first paid model (or at least appear in the chain).
    avail_candidates = [c for c in candidates if not is_exhausted(c)]
    if avail_candidates and first_paid is not None:
        before_paid = set(chain[:first_paid])
        missing = [c for c in avail_candidates if c not in before_paid]
        if missing:
            issues.append(f'仍有可用免費模型 {missing} 未排在付費模型之前（免費模型應先用完再付費）')

    if not free_in_chain and not paid_in_chain:
        print('[BLOCKED] 鏈為空，無法判定免費/付費順序。')
        return 1

    if issues:
        for it in issues:
            print(f'[FAIL] {it}')
        print(f'[BLOCKED] 免費優先未滿足（{len(issues)} 項）。不准以此鏈派工／交付。')
        return 1
    if not free_in_chain:
        print('[PASS] 鏈內無免費模型；若所有免費模型皆已用完（見 --exhausted 證據），付費優先可接受。')
    else:
        print('[PASS] 免費模型排在付費模型之前（免費先用完再付費）。')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
