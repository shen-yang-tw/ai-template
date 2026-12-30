#!/usr/bin/env python3
"""把 AI 生成的原圖整理成網站用素材。

- room.webp  -> public/assets/room.webp（1600x900，品質 78，目標 <250KB）
- sprite.webp（純黑底）-> public/assets/sprite.webp（480px RGBA 透明底，保留發光邊）
- 同時輸出 public/icon.png（128）與 icon-192.png／icon-512.png（PWA manifest）

用法：python3 scripts/prepare_assets.py（在專案目錄執行）
"""
from __future__ import annotations

from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-src"
PUB = ROOT / "public" / "assets"
PUB.mkdir(parents=True, exist_ok=True)


def prepare_room() -> None:
    im = Image.open(SRC / "room.webp").convert("RGB")
    im = im.resize((1600, 900), Image.LANCZOS)
    out = PUB / "room.webp"
    im.save(out, "WEBP", quality=78, method=6)
    print(f"room.webp -> {out.stat().st_size} bytes, {im.size}")


def prepare_sprite() -> None:
    from PIL import ImageFilter

    im = Image.open(SRC / "sprite.webp").convert("RGB")
    w, h = im.size
    px = im.load()
    TH = 95  # 主體亮度門檻；封閉暗部（眼睛、工具腰帶）由補洞保留

    def bright(x: int, y: int) -> int:
        r, g, b = px[x, y]
        return max(r, g, b)

    core = [[bright(x, y) > TH for x in range(w)] for y in range(h)]

    # 從四邊穿過「非主體」像素 flood fill，沒有被走到的封閉區域＝主體內部
    outside = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if not core[y][x] and not outside[y][x]:
                outside[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not core[y][x] and not outside[y][x]:
                outside[y][x] = True
                q.append((x, y))
    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not core[ny][nx] and not outside[ny][nx]:
                outside[ny][nx] = True
                q.append((nx, ny))

    # 只保留最大連通主體，移除黑底殘留的星屑／雜點（避免邊緣方形或碎屑殘影）
    seen = [[False] * w for _ in range(h)]
    best: list[tuple[int, int]] = []
    for sy in range(h):
        for sx in range(w):
            if outside[sy][sx] or seen[sy][sx]:
                continue
            comp: list[tuple[int, int]] = []
            dq: deque[tuple[int, int]] = deque([(sx, sy)])
            seen[sy][sx] = True
            while dq:
                cx, cy = dq.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not outside[ny][nx] and not seen[ny][nx]:
                        seen[ny][nx] = True
                        dq.append((nx, ny))
            if len(comp) > len(best):
                best = comp

    alpha = Image.new("L", (w, h), 0)
    ap = alpha.load()
    for x, y in best:
        ap[x, y] = 255
    # 內縮 2px 去掉黑底抗鋸齒邊與殘留暗邊，再柔化避免硬邊
    alpha = alpha.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.3))

    out = im.convert("RGBA")
    out.putalpha(alpha)

    # 裁掉透明邊保留 44px 呼吸空間，再縮到 640 寬
    bbox = out.getbbox()
    if bbox:
        pad = 44
        x0 = max(0, bbox[0] - pad)
        y0 = max(0, bbox[1] - pad)
        x1 = min(w, bbox[2] + pad)
        y1 = min(h, bbox[3] + pad)
        out = out.crop((x0, y0, x1, y1))
    side = max(out.size)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(out, ((side - out.width) // 2, (side - out.height) // 2))
    canvas = canvas.resize((400, 400), Image.LANCZOS)
    out_path = PUB / "sprite.webp"
    canvas.save(out_path, "WEBP", quality=88, method=6)
    print(f"sprite.webp -> {out_path.stat().st_size} bytes, {canvas.size}")
    old_png = PUB / "sprite.png"
    if old_png.exists():
        old_png.unlink()

    # App 圖示：把透明小精靈放在溫暖的底色上（128 / 192 / 512）
    for size in (128, 192, 512):
        icon_bg = Image.new("RGB", (size, size), (255, 238, 205))
        inner = int(size * 0.9)
        sprite = canvas.resize((inner, inner), Image.LANCZOS)
        offset = (size - inner) // 2
        icon_bg.paste(sprite, (offset, offset + int(size * 0.01)), sprite)
        name = "icon.png" if size == 128 else f"icon-{size}.png"
        icon_path = ROOT / "public" / name
        icon_bg.save(icon_path, "PNG", optimize=True)
        print(f"{name} -> {icon_path.stat().st_size} bytes")


def chroma_green(im_in: Image.Image, out_size: tuple[int, int], out_path: Path, pad: int = 22) -> None:
    """純綠底去背（characters / pets）：只保留最大連通主體、去綠邊、內縮柔化，輸出透明 WebP。"""
    from collections import deque as _deque
    from PIL import ImageFilter

    im = im_in.convert("RGB")
    w, h = im.size
    px = im.load()
    # 1) 以綠色強度標記背景（綠明顯高於紅藍）
    is_bg = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if g > 110 and g - max(r, b) > 22:
                is_bg[y][x] = True
    # 2) 從四邊 flood fill 背景
    outside = [[False] * w for _ in range(h)]
    dq = _deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg[y][x] and not outside[y][x]:
                outside[y][x] = True
                dq.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg[y][x] and not outside[y][x]:
                outside[y][x] = True
                dq.append((x, y))
    while dq:
        x, y = dq.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and is_bg[ny][nx] and not outside[ny][nx]:
                outside[ny][nx] = True
                dq.append((nx, ny))
    # 3) 前景（非 outside、非封閉綠塊）只留最大連通主體
    fg = [[(not outside[y][x]) and (not is_bg[y][x]) for x in range(w)] for y in range(h)]
    # 封閉的綠色小區塊（眼睛/飾品）視為前景：把沒被 outside 走到的 is_bg 也當前景
    for y in range(h):
        for x in range(w):
            if is_bg[y][x] and not outside[y][x]:
                fg[y][x] = True
    seen = [[False] * w for _ in range(h)]
    best: list[tuple[int, int]] = []
    for sy in range(h):
        for sx in range(w):
            if not fg[sy][sx] or seen[sy][sx]:
                continue
            comp = []
            q = _deque([(sx, sy)])
            seen[sy][sx] = True
            while q:
                cx, cy = q.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and fg[ny][nx] and not seen[ny][nx]:
                        seen[ny][nx] = True
                        q.append((nx, ny))
            if len(comp) > len(best):
                best = comp
    alpha = Image.new("L", (w, h), 0)
    ap = alpha.load()
    for x, y in best:
        ap[x, y] = 255
    alpha = alpha.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.9))
    # 4) 去綠邊（despill）：邊緣綠色過高時壓低
    out = im.convert("RGBA")
    op = out.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = op[x, y]
            if a > 0 and g > max(r, b) + 8:
                g = max(r, b) + 8
            op[x, y] = (r, g, b, a)
    out.putalpha(alpha)
    bbox = out.getbbox()
    if bbox:
        x0 = max(0, bbox[0] - pad)
        y0 = max(0, bbox[1] - pad)
        x1 = min(w, bbox[2] + pad)
        y1 = min(h, bbox[3] + pad)
        out = out.crop((x0, y0, x1, y1))
    out.thumbnail(out_size, Image.LANCZOS)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out.save(out_path, "WEBP", quality=78, method=6)
    print(f"{out_path.name} -> {out_path.stat().st_size} bytes, {out.size}")


def prepare_stage3() -> None:
    src3 = SRC / "stage3"
    if not src3.exists():
        return
    pub3 = ROOT / "public" / "assets" / "stage3"
    pub3.mkdir(parents=True, exist_ok=True)
    # 房間背景：AI 生成圖壓縮成 1600x900 ≤300KB
    for name in ("living", "kitchen"):
        f = src3 / f"{name}.webp"
        if not f.exists():
            continue
        im = Image.open(f).convert("RGB").resize((1440, 810), Image.LANCZOS)
        out = pub3 / f"{name}.webp"
        im.save(out, "WEBP", quality=64, method=6)
        print(f"stage3 {name}.webp -> {out.stat().st_size} bytes")
    # 角色與寵物去背
    for name, size in (("char-male", (400, 600)), ("char-female", (400, 600)), ("pet-cat", (280, 280)), ("pet-dog", (280, 280))):
        f = src3 / f"{name}.webp"
        if f.exists():
            chroma_green(Image.open(f), size, pub3 / f"{name}.webp")


if __name__ == "__main__":
    prepare_room()
    prepare_sprite()
    prepare_stage3()
    try:
        import prepare_stage4_assets
        prepare_stage4_assets.main()
    except Exception as exc:  # noqa: BLE001
        print("stage4 assets skipped:", exc)
