#!/usr/bin/env python3
"""檢查夜晚主場景沒有被全螢幕壓暗（比較 stage3-day.png 與 stage3-night.png 平均亮度）。"""
from __future__ import annotations
import sys
from pathlib import Path
from PIL import Image, ImageStat

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "screenshots"
OUT = ROOT / "evidence" / "night-brightness.txt"

def mean_luma(path: Path) -> float:
    im = Image.open(path).convert("RGB")
    # 取整個畫面（含 UI）與中央場景區域各算一次
    st = ImageStat.Stat(im)
    gray = ImageStat.Stat(im.convert("L"))
    w, h = im.size
    scene = im.crop((int(w * 0.05), int(h * 0.18), int(w * 0.95), int(h * 0.72))).convert("L")
    return gray.mean[0], ImageStat.Stat(scene).mean[0]

def main() -> int:
    day = SHOTS / "stage3-day.png"
    night = SHOTS / "stage3-night.png"
    lines = ["=== 夜景亮度檢查 ==="]
    ok = True
    if not day.exists() or not night.exists():
        OUT.write_text("\n".join(lines + [f"missing: day={day.exists()} night={night.exists()}"]), encoding="utf-8")
        print("missing screenshots")
        return 1
    d_all, d_scene = mean_luma(day)
    n_all, n_scene = mean_luma(night)
    ratio_all = n_all / d_all if d_all else 0
    ratio_scene = n_scene / d_scene if d_scene else 0
    lines.append(f"day.png   full_luma={d_all:.2f} scene_luma={d_scene:.2f}")
    lines.append(f"night.png full_luma={n_all:.2f} scene_luma={n_scene:.2f}")
    lines.append(f"ratio full={ratio_all:.3f} scene={ratio_scene:.3f} (規則：night >= day * 0.88，即不得壓暗超過 12%)")
    if ratio_all < 0.88 or ratio_scene < 0.88:
        ok = False
        lines.append("RESULT: FAIL — 夜晚主場景被過度壓暗")
    elif n_scene > d_scene * 1.6:
        ok = False
        lines.append("RESULT: FAIL — 夜晚亮度異常偏高")
    else:
        lines.append("RESULT: PASS — 夜景僅局部窗戶/燈光細節，主場景仍清楚可互動")
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    return 0 if ok else 1

if __name__ == "__main__":
    raise SystemExit(main())
