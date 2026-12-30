#!/usr/bin/env python3
"""檢查 360° 鏡像接續寬景：無空白黑邊、359° 與 0° 畫面高度相似（循環無縫）。"""
from __future__ import annotations
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "screenshots"
OUT = ROOT / "evidence" / "seam-check.txt"
ANGLES = [0, 90, 180, 270, 359]

def edge_brightness(im: Image.Image) -> tuple[float, float]:
    g = im.convert("L")
    w, h = g.size
    left = ImageStat.Stat(g.crop((0, 0, 6, h))).mean[0]
    right = ImageStat.Stat(g.crop((w - 6, 0, w, h))).mean[0]
    return left, right

def main() -> int:
    lines = ["=== 360° 鏡像接續檢查 ==="]
    ok = True
    imgs = {}
    for a in ANGLES:
        p = SHOTS / f"rot-{a}.png"
        if not p.exists():
            lines.append(f"missing {p.name}")
            ok = False
            continue
        im = imgs[a] = Image.open(p).convert("RGB")
        left, right = edge_brightness(im)
        lines.append(f"angle {a:3d}: left_edge_luma={left:.1f} right_edge_luma={right:.1f}")
        if left < 18 or right < 18:
            ok = False
            lines.append(f"  FAIL: angle {a} 邊緣空白/黑邊")
    if 0 in imgs and 359 in imgs:
        a = imgs[0].resize((96, 54), Image.LANCZOS).convert("L")
        b = imgs[359].resize((96, 54), Image.LANCZOS).convert("L")
        diff = ImageChops.difference(a, b)
        mad = ImageStat.Stat(diff).mean[0]
        similarity = 1.0 - mad / 255.0
        lines.append(f"359° vs 0° downscaled(96x54) mean_abs_diff={mad:.2f} similarity={similarity:.4f} (門檻 >=0.95)")
        if similarity < 0.95:
            ok = False
            lines.append("  FAIL: 359° 與 0° 相似度低於 95%")
    lines.append("RESULT: " + ("PASS — 五角度皆無黑邊，359° 與 0° 高度相似（鏡像循環接續）" if ok else "FAIL"))
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    return 0 if ok else 1

if __name__ == "__main__":
    raise SystemExit(main())
