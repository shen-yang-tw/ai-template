#!/usr/bin/env python3
"""第四階段 360° 檢查：
- 五場景各 4 張方向圖（front/right/back/left）存在、非 SVG、互不相同（SHA-256）
- 0/90/180/270 截圖兩兩平均像素差 > 20（真不同方向）
- 任一方向水平鏡像後與其他方向相似度 < 0.90（證明非鏡像複製）
- 359° 與 0° 相似度 >= 0.90（循環接續）
- 無黑邊
- 原始碼無 scene-tile-mirror
"""
from __future__ import annotations

import hashlib
import re
from pathlib import Path
from PIL import Image, ImageChops, ImageOps, ImageStat

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "screenshots"
PUB = ROOT / "public" / "assets" / "stage4"
OUT = ROOT / "evidence" / "seam-check.txt"
ANGLES = [0, 90, 180, 270, 359]
SCENES = ["living", "bedroom", "kitchen", "bathroom", "courtyard"]
DIRS = ["front", "right", "back", "left"]


def edge_brightness(im: Image.Image) -> tuple[float, float]:
    g = im.convert("L")
    w, h = g.size
    left = ImageStat.Stat(g.crop((0, 0, 6, h))).mean[0]
    right = ImageStat.Stat(g.crop((w - 6, 0, w, h))).mean[0]
    return left, right


def similarity(a: Image.Image, b: Image.Image) -> float:
    a = a.resize((96, 54), Image.LANCZOS).convert("L")
    b = b.resize((96, 54), Image.LANCZOS).convert("L")
    mad = ImageStat.Stat(ImageChops.difference(a, b)).mean[0]
    return 1.0 - mad / 255.0


def mad(a: Image.Image, b: Image.Image) -> float:
    a = a.resize((96, 54), Image.LANCZOS).convert("RGB")
    b = b.resize((96, 54), Image.LANCZOS).convert("RGB")
    return sum(ImageStat.Stat(ImageChops.difference(a, b)).mean) / 3.0


def main() -> int:
    lines = ["=== 第四階段 360° 真四方向檢查 ==="]
    ok = True

    # 1) assets
    for scene in SCENES:
        hashes = {}
        for d in DIRS:
            p = PUB / scene / f"{d}.webp"
            if not p.exists():
                lines.append(f"FAIL asset missing {p.relative_to(ROOT)}")
                ok = False
                continue
            if p.suffix.lower() == ".svg" or p.read_bytes()[:5] in (b"<svg ", b"<?xml"):
                lines.append(f"FAIL SVG asset {p}")
                ok = False
            if p.stat().st_size > 150 * 1024:
                lines.append(f"FAIL asset >150KB {p} {p.stat().st_size}")
                ok = False
            hashes[d] = hashlib.sha256(p.read_bytes()).hexdigest()
        if len(set(hashes.values())) != 4:
            lines.append(f"FAIL {scene}: direction images are not all distinct")
            ok = False
        else:
            lines.append(f"OK {scene}: 4 distinct direction files (sha distinct)")

    # 2) source no mirror
    src = (ROOT / "src" / "components" / "GameWorld.tsx").read_text(encoding="utf-8")
    if "scene-tile-mirror" in src or "scaleX(-1)" in src:
        lines.append("FAIL GameWorld.tsx still has mirror CSS")
        ok = False
    else:
        lines.append("OK GameWorld.tsx has no scene-tile-mirror / scaleX(-1)")

    # 3) screenshots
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

    quad = [0, 90, 180, 270]
    if all(a in imgs for a in quad):
        for i in range(len(quad)):
            for j in range(i + 1, len(quad)):
                a, b = quad[i], quad[j]
                diff = mad(imgs[a], imgs[b])
                sim = similarity(imgs[a], imgs[b])
                lines.append(f"diff {a} vs {b}: mean_abs_diff={diff:.1f} (需 >20), similarity={sim:.3f}")
                if diff <= 20:
                    ok = False
                    lines.append(f"  FAIL: {a} 與 {b} 方向圖幾乎相同")
                # mirror check: mirror a compared to b
                mir_sim = similarity(ImageOps.mirror(imgs[a]), imgs[b])
                if mir_sim >= 0.90:
                    ok = False
                    lines.append(f"  FAIL: {a} 鏡像與 {b} 過於相似 ({mir_sim:.3f}) — 疑似鏡像複製")

    if 0 in imgs and 359 in imgs:
        sim = similarity(imgs[0], imgs[359])
        lines.append(f"359° vs 0° similarity={sim:.4f} (門檻 >=0.90)")
        if sim < 0.90:
            ok = False
            lines.append("  FAIL: 359° 與 0° 相似度低於 90%")

    lines.append("RESULT: " + ("PASS — 真四方向互異、非鏡像、無黑邊、循環接續" if ok else "FAIL"))
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
