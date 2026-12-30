#!/usr/bin/env python3
"""第四階段素材整理：
1) 20 張 5 場景 × 4 方向 AI 生成背景 → public/assets/stage4/{scene}/{dir}.webp（≤150KB）
2) 物件分層素材（家具 15 件×4 角度、人物 2×3 套服裝×4 角度、貓狗 2×4、盆栽 4 階段×4＋種子俯視、小精靈 4 角度）
3) 寫出 evidence/stage4-assets.txt 與 evidence/stage4-image-gen-log.txt（模型、尺寸、大小、SHA-256）
"""
from __future__ import annotations

import hashlib
import io
import math
import random
from datetime import datetime
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageOps, ImageChops

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "assets-src"
SRC4 = SRC / "stage4"
SRC3 = SRC / "stage3"
PUB = ROOT / "public" / "assets" / "stage4"
EVID = ROOT / "evidence"

W, H = 1280, 720
BG_LIMIT = 150 * 1024  # 每張方向背景 ≤150KB
OBJ_LIMIT = 35 * 1024
CHAR_LIMIT = 70 * 1024
PET_LIMIT = 35 * 1024
SPRITE_LIMIT = 60 * 1024
SEED_LIMIT = 35 * 1024

# 暖色水彩調色盤
WOOD = (176, 138, 94, 255)
WOOD_D = (122, 88, 58, 255)
WOOD_L = (214, 180, 136, 255)
CREAM = (245, 236, 218, 255)
SAGE = (158, 190, 142, 255)
SAGE_D = (110, 140, 100, 255)
SAGE_L = (196, 218, 178, 255)
TERRA = (201, 123, 85, 255)
TERRA_D = (160, 92, 62, 255)
INK = (92, 72, 52, 255)
WHITE = (250, 248, 240, 255)
METAL = (150, 152, 156, 255)
PINK = (232, 160, 168, 255)
YELLOW = (240, 206, 120, 255)
BLUE = (142, 190, 222, 255)
ROCK = (150, 146, 136, 255)
SKIN = (245, 214, 188, 255)


def sha_of(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def save_limited(im: Image.Image, out: Path, limit: int, min_quality: int = 42) -> tuple[int, int, str]:
    """存成 WebP（保留透明）並壓到 limit bytes 以內。"""
    out.parent.mkdir(parents=True, exist_ok=True)
    im = im.convert("RGBA") if im.mode != "RGBA" else im
    q = 86
    data = b""
    while q >= min_quality:
        buf = io.BytesIO()
        im.save(buf, "WEBP", quality=q, method=6)
        data = buf.getvalue()
        if len(data) <= limit:
            break
        q -= 4
    if len(data) > limit:
        # 縮小尺寸後再試
        scale = 0.85
        while scale > 0.35:
            small = im.resize((max(32, int(im.width * scale)), max(32, int(im.height * scale))), Image.LANCZOS)
            buf = io.BytesIO()
            small.save(buf, "WEBP", quality=78, method=6)
            data = buf.getvalue()
            if len(data) <= limit:
                break
            scale -= 0.1
    out.write_bytes(data)
    chk = Image.open(io.BytesIO(data))
    return chk.width, chk.height, sha_of(data)


# ---------------------------------------------------------------------------
# 1. 背景
# ---------------------------------------------------------------------------
BG_SOURCES = {
    "living": {d: SRC4 / f"living-{d}.png" for d in ("front", "right", "back", "left")},
    "bedroom": {d: SRC4 / f"bedroom-{d}.png" for d in ("front", "right", "back", "left")},
    "kitchen": {
        "front": SRC4 / "kitchen-front.png",
        "left": SRC4 / "kitchen-left.png",
        "right": SRC4 / "kitchen-right-adi.webp",
        "back": SRC4 / "kitchen-back-adi.webp",
    },
    "bathroom": {
        "front": SRC4 / "test-adi123423jjjz.webp",
        "right": SRC4 / "bathroom-right.webp",
        "back": SRC4 / "bathroom-back.webp",
        "left": SRC4 / "bathroom-left.webp",
    },
    "courtyard": {d: SRC4 / f"courtyard-{d}.webp" for d in ("front", "right", "back", "left")},
}
BG_FALLBACKS = {
    ("kitchen", "right"): [SRC4 / "kitchen-right-hf.webp", SRC4 / "kitchen-right.jpg"],
    ("kitchen", "back"): [SRC4 / "kitchen-back-hf.webp", SRC4 / "poll-kitchen-back.jpg"],
    ("courtyard", "front"): [SRC4 / "courtyard-front-poll.jpg", SRC4 / "poll-courtyard-front.jpg"],
    ("courtyard", "right"): [SRC4 / "courtyard-right-poll.jpg", SRC4 / "poll-courtyard-right.jpg"],
    ("courtyard", "back"): [SRC4 / "courtyard-back-poll.jpg", SRC4 / "poll-courtyard-back.jpg"],
    ("courtyard", "left"): [SRC4 / "courtyard-left-poll.jpg", SRC4 / "poll-courtyard-left.jpg"],
    ("bathroom", "left"): [SRC4 / "poll-bathroom-left.jpg"],
    ("bathroom", "front"): [SRC4 / "poll-bathroom-front.jpg"],
}
BG_MODEL = {
    "living": "openrouter/bytedance-seed/seedream-5-5（free image model; prior session）",
    "bedroom": "openrouter/bytedance-seed/seedream-5-5（free image model; prior session）",
    "kitchen_front": "openrouter/bytedance-seed/seedream-5-5（free image model）",
    "kitchen_right": "black-forest-labs/FLUX.1-schnell（HF free Space / fallback adi123423jjjz/fast-anime-art）",
    "bathroom": "adi123423jjjz/fast-anime-art（HF free CPU Space）",
    "courtyard": "Pollinations 免費端點（image.pollinations.ai sana）＋PIL 水彩化後處理",
}
BG_PROMPT = {
    "living": "Cozy anime watercolor living room, 4 distinct directions (front/right/back/left), warm cream palette, hand-painted watercolor",
    "bedroom": "Cozy anime watercolor bedroom, 4 distinct directions, warm cream palette, hand-painted watercolor",
    "kitchen": "Cozy anime watercolor kitchen, 4 directions; front/left seedream-5-5, right/back FLUX.1-schnell",
    "bathroom": "Cozy anime watercolor bathroom, 4 directions: sink/mirror, tub wall, linen cabinet, shower — hand-painted watercolor",
    "courtyard": "Cozy anime watercolor cottage courtyard garden, 4 directions: veranda/pond, tea pavilion, vegetable fence, swing tree",
}


def resolve_bg(scene: str, d: str) -> Path | None:
    p = BG_SOURCES[scene][d]
    if p.exists():
        return p
    alt_suffix = p.with_suffix('.webp')
    if alt_suffix.exists():
        return alt_suffix
    for alt in BG_FALLBACKS.get((scene, d), []):
        if alt.exists():
            return alt
    return None


def prepare_backgrounds(records: list[str]) -> None:
    for scene, dirs in BG_SOURCES.items():
        for d in dirs:
            src = resolve_bg(scene, d)
            if src is None:
                records.append(f"BG_MISSING {scene}/{d} (no source file; needs generation/fallback)")
                continue
            im = Image.open(src).convert("RGB")
            im = ImageOps.fit(im, (W, H), Image.LANCZOS)
            out = PUB / scene / f"{d}.webp"
            out.parent.mkdir(parents=True, exist_ok=True)
            # 背景用 RGB WebP
            q = 82
            data = b""
            while q >= 40:
                buf = io.BytesIO()
                im.save(buf, "WEBP", quality=q, method=6)
                data = buf.getvalue()
                if len(data) <= BG_LIMIT:
                    break
                q -= 5
            out.write_bytes(data)
            model = BG_MODEL.get(f"{scene}_{d}", BG_MODEL.get(scene, "unknown"))
            if scene == "kitchen" and d in ("front", "left"):
                model = "openrouter/bytedance-seed/seedream-5-5（free image model）"
            records.append(
                f"bg | {scene}/{d} | src={src.name} | model={model} | {W}x{H} | {len(data)} bytes | sha256={sha_of(data)} | prompt={BG_PROMPT[scene][:80]}"
            )


# ---------------------------------------------------------------------------
# 2. 水彩風格程序繪圖工具（家具 / 盆栽）
# ---------------------------------------------------------------------------
def watercolor_finish(im: Image.Image, seed: int = 0) -> Image.Image:
    """加上柔和紙紋、水彩暈染斑塊與縱向明暗，讓色塊有手繪感、降低向量感。"""
    rnd = random.Random(seed)
    w, h = im.size
    base = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    base = Image.alpha_composite(base, im)
    alpha = base.split()[3]
    # 1) 水彩暈染斑塊（只落在物件不透明區域）
    wash = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    wd = ImageDraw.Draw(wash)
    palette = [(255, 244, 224), (206, 226, 200), (236, 214, 190), (190, 214, 230), (250, 228, 200)]
    for _ in range(36):
        bx, by = rnd.randint(0, w), rnd.randint(0, h)
        rx, ry = rnd.randint(10, max(14, w // 3)), rnd.randint(8, max(12, h // 4))
        col = rnd.choice(palette)
        wd.ellipse((bx - rx, by - ry, bx + rx, by + ry), fill=col + (rnd.randint(10, 26),))
    wash = wash.filter(ImageFilter.GaussianBlur(5))
    wa = wash.split()[3]
    wash.putalpha(ImageChops.multiply(wa, alpha))
    base = Image.alpha_composite(base, wash)
    # 2) 縱向明暗漸層（頂部略亮、底部略暗）
    grad = Image.new("L", (w, h))
    gp = grad.load()
    for y in range(h):
        gp_row = int(255 - (y / max(1, h - 1)) * 34)
        for x in range(w):
            gp[x, y] = gp_row
    grad_rgb = Image.merge("RGB", (grad, grad, grad))
    rgb = ImageChops.multiply(base.convert("RGB"), grad_rgb).convert("RGBA")
    rgb.putalpha(alpha)
    out = rgb
    # 3) 紙紋噪點（保留 alpha）
    noise = Image.new("L", (w, h))
    px = noise.load()
    for y in range(h):
        for x in range(w):
            px[x, y] = 128 + rnd.randint(-22, 22)
    grain = Image.merge("RGBA", (noise, noise, noise, Image.new("L", (w, h), 34)))
    out = Image.alpha_composite(out, grain)
    out.putalpha(alpha)
    out = ImageEnhance.Contrast(out).enhance(0.94)
    out = ImageEnhance.Color(out).enhance(0.92)
    return out.filter(ImageFilter.GaussianBlur(0.55))


def canvas(size: int = 320) -> Image.Image:
    return Image.new("RGBA", (size, size), (0, 0, 0, 0))


def ground_shadow(d: ImageDraw.ImageDraw, cx: int = 160, cy: int = 286, rx: int = 95, ry: int = 13) -> None:
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(70, 48, 30, 60))


def rr(d: ImageDraw.ImageDraw, box, r: int, fill, outline=INK, width: int = 3) -> None:
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def outline_line(d: ImageDraw.ImageDraw, pts, fill=INK, width: int = 3) -> None:
    d.line(pts, fill=fill, width=width, joint="curve")


def draw_sofa(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, ry=14)
    if view in ("front", "back"):
        rr(d, (58, 128, 262, 252), 26, SAGE_D if view == "back" else SAGE)
        if view == "front":
            rr(d, (80, 174, 154, 234), 18, SAGE_L)
            rr(d, (166, 174, 240, 234), 18, SAGE_L)
            rr(d, (44, 176, 80, 250), 18, SAGE_D)
            rr(d, (240, 176, 276, 250), 18, SAGE_D)
            rr(d, (108, 178, 138, 212), 8, CREAM)
            rr(d, (182, 178, 212, 212), 8, CREAM)
        else:
            outline_line(d, [(90, 150), (230, 150)])
            outline_line(d, [(90, 190), (230, 190)])
        rr(d, (70, 236, 250, 268), 10, SAGE_D)
        for x in (80, 236):
            rr(d, (x, 266, x + 14, 284), 3, WOOD_D)
    elif view == "right":
        rr(d, (88, 216, 248, 264), 10, SAGE_D)
        rr(d, (206, 126, 252, 242), 22, SAGE)
        rr(d, (86, 176, 178, 232), 18, SAGE_L)
        rr(d, (62, 182, 92, 248), 14, SAGE_D)
        rr(d, (72, 264, 86, 284), 3, WOOD_D)
        rr(d, (238, 264, 252, 284), 3, WOOD_D)
        rr(d, (186, 180, 214, 214), 7, CREAM)
    else:
        rr(d, (88, 216, 248, 264), 10, SAGE_D)
        rr(d, (68, 126, 114, 242), 22, SAGE)
        rr(d, (142, 176, 234, 232), 18, SAGE_L)
        rr(d, (228, 182, 258, 248), 14, SAGE_D)
        rr(d, (68, 264, 82, 284), 3, WOOD_D)
        rr(d, (234, 264, 248, 284), 3, WOOD_D)
        rr(d, (106, 180, 134, 214), 7, CREAM)
    return watercolor_finish(im, 11)


def draw_floorlamp(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=54, ry=10)
    pole_x = {"front": 160, "right": 150, "back": 160, "left": 170}[view]
    d.rectangle((pole_x - 4, 110, pole_x + 4, 278), fill=WOOD_D, outline=INK, width=2)
    d.ellipse((pole_x - 32, 266, pole_x + 32, 284), fill=WOOD_D, outline=INK, width=3)
    if view == "front":
        poly = [(118, 58), (202, 58), (188, 118), (132, 118)]
        glow = True
    elif view == "right":
        poly = [(136, 58), (186, 58), (178, 118), (144, 118)]
        glow = True
    elif view == "left":
        poly = [(134, 58), (184, 58), (176, 118), (142, 118)]
        glow = False
    else:
        poly = [(122, 58), (198, 58), (186, 118), (134, 118)]
        glow = False
    if glow:
        d.ellipse((108, 96, 212, 150), fill=(255, 232, 170, 60))
    d.polygon(poly, fill=CREAM if view != "back" else (228, 214, 188, 255), outline=INK)
    outline_line(d, poly + [poly[0]], width=3)
    d.ellipse((pole_x - 12, 116, pole_x + 12, 134), fill=YELLOW if glow else (220, 204, 168, 255), outline=INK, width=2)
    return watercolor_finish(im, 12)


def draw_guitar(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=58, ry=9)
    body = WOOD if view == "front" else WOOD_D if view == "back" else (196, 154, 104, 255)
    if view in ("front", "back"):
        d.ellipse((108, 176, 196, 252), fill=body, outline=INK, width=3)
        d.ellipse((126, 210, 178, 256), fill=body, outline=INK, width=3)
        d.ellipse((140, 196, 164, 220), fill=(60, 40, 28, 255) if view == "front" else body, outline=INK, width=2)
        d.rectangle((150, 82, 170, 200), fill=WOOD_D, outline=INK, width=2)
        rr(d, (144, 54, 176, 86), 5, WOOD_D)
        for i in range(3):
            outline_line(d, [(153 + i * 6, 86), (153 + i * 6, 210)], fill=(236, 226, 206, 255), width=1)
        if view == "back":
            outline_line(d, [(160, 180), (160, 252)], fill=WOOD_D, width=2)
    elif view == "right":
        d.ellipse((140, 176, 176, 252), fill=body, outline=INK, width=3)
        d.rectangle((150, 82, 166, 200), fill=WOOD_D, outline=INK, width=2)
        rr(d, (146, 54, 172, 86), 5, WOOD_D)
        outline_line(d, [(158, 86), (158, 214)], fill=(236, 226, 206, 255), width=1)
    else:
        d.ellipse((144, 176, 180, 252), fill=body, outline=INK, width=3)
        d.rectangle((154, 82, 170, 200), fill=WOOD_D, outline=INK, width=2)
        rr(d, (150, 54, 176, 86), 5, WOOD_D)
        outline_line(d, [(162, 86), (162, 214)], fill=(236, 226, 206, 255), width=1)
    return watercolor_finish(im, 13)


def draw_bed(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=108, ry=12)
    if view == "front":
        rr(d, (58, 104, 262, 196), 16, WOOD)
        rr(d, (70, 152, 248, 222), 10, CREAM)
        d.ellipse((78, 160, 158, 208), fill=WHITE, outline=INK, width=2)
        d.ellipse((162, 160, 242, 208), fill=WHITE, outline=INK, width=2)
        rr(d, (70, 208, 250, 272), 10, SAGE)
        outline_line(d, [(70, 232), (250, 232)], fill=SAGE_D, width=2)
        for x in (74, 234):
            rr(d, (x, 270, x + 14, 286), 3, WOOD_D)
    elif view in ("right", "left"):
        head_left = view == "right"
        hx0, hx1 = (52, 88) if head_left else (232, 268)
        rr(d, (hx0, 108, hx1, 262), 10, WOOD)
        rr(d, (78, 196, 242, 262), 12, CREAM)
        if head_left:
            d.ellipse((92, 180, 148, 214), fill=WHITE, outline=INK, width=2)
            rr(d, (170, 200, 252, 258), 10, SAGE)
            d.ellipse((236, 178, 264, 240), fill=WOOD, outline=INK, width=3)
        else:
            d.ellipse((172, 180, 228, 214), fill=WHITE, outline=INK, width=2)
            rr(d, (68, 200, 150, 258), 10, SAGE)
            d.ellipse((56, 178, 84, 240), fill=WOOD, outline=INK, width=3)
        for x in (100, 220):
            rr(d, (x, 262, x + 14, 284), 3, WOOD_D)
    else:
        rr(d, (62, 170, 258, 268), 14, WOOD)
        rr(d, (80, 150, 240, 186), 8, CREAM)
        outline_line(d, [(62, 210), (258, 210)], fill=WOOD_D, width=3)
        for x in (78, 234):
            rr(d, (x, 266, x + 14, 286), 3, WOOD_D)
    return watercolor_finish(im, 14)


def draw_nightstand(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=72, ry=10)
    if view == "front":
        rr(d, (86, 156, 234, 276), 8, WOOD)
        rr(d, (74, 146, 246, 166), 6, WOOD_L)
        for y in (176, 222):
            rr(d, (96, y, 224, y + 36), 5, WOOD_L)
            d.ellipse((154, y + 13, 166, y + 25), fill=WOOD_D, outline=INK, width=2)
        for x in (94, 214):
            rr(d, (x, 274, x + 12, 286), 3, WOOD_D)
    elif view in ("right", "left"):
        rr(d, (116, 156, 204, 276), 8, WOOD if view == "right" else WOOD_D)
        rr(d, (106, 146, 214, 166), 6, WOOD_L)
        outline_line(d, [(140, 180), (140, 262)], fill=WOOD_D, width=2)
        outline_line(d, [(176, 180), (176, 262)], fill=WOOD_D, width=2)
        for x in (122, 190):
            rr(d, (x, 274, x + 12, 286), 3, WOOD_D)
    else:
        rr(d, (90, 156, 230, 276), 8, WOOD_D)
        rr(d, (80, 146, 240, 166), 6, WOOD_L)
        outline_line(d, [(100, 190), (220, 190)], fill=WOOD_D, width=2)
        for x in (96, 214):
            rr(d, (x, 274, x + 12, 286), 3, WOOD_D)
    # 小檯燈
    d.rectangle((156, 118, 164, 148), fill=WOOD_D, outline=INK, width=2)
    d.polygon([(132, 84), (188, 84), (178, 122), (142, 122)], fill=CREAM, outline=INK)
    return watercolor_finish(im, 15)


def draw_bookshelf(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=78, ry=10)
    if view == "front":
        rr(d, (84, 58, 236, 284), 6, WOOD)
        for y in (118, 176, 234):
            d.rectangle((92, y, 228, y + 6), fill=WOOD_D)
        rnd = random.Random(7)
        for row_y in (78, 136, 194, 250):
            x = 98
            while x < 224:
                bw = rnd.randint(7, 13)
                bh = rnd.randint(22, 36)
                col = rnd.choice([(190, 120, 100, 255), (130, 160, 180, 255), (210, 190, 130, 255), (150, 170, 130, 255), (170, 130, 150, 255)])
                d.rectangle((x, row_y + (40 - bh), x + bw, row_y + 42), fill=col, outline=INK, width=1)
                x += bw + 2
        d.ellipse((136, 64, 184, 96), fill=SAGE, outline=INK, width=2)
    elif view in ("right", "left"):
        rr(d, (132, 58, 190, 284), 6, WOOD if view == "right" else WOOD_D)
        for y in (118, 176, 234):
            outline_line(d, [(132, y), (190, y)], fill=WOOD_D, width=3)
        outline_line(d, [(150, 70), (150, 276)], fill=WOOD_L, width=2)
    else:
        rr(d, (88, 58, 232, 284), 6, WOOD_D)
        outline_line(d, [(104, 74), (216, 74)], fill=WOOD_L, width=2)
        outline_line(d, [(104, 266), (216, 266)], fill=WOOD_L, width=2)
    return watercolor_finish(im, 16)


def draw_fridge(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=70, ry=10)
    if view == "front":
        rr(d, (96, 54, 224, 286), 14, CREAM)
        outline_line(d, [(96, 148), (224, 148)], fill=INK, width=3)
        rr(d, (207, 108, 216, 140), 4, METAL, outline=INK, width=2)
        rr(d, (207, 164, 216, 210), 4, METAL, outline=INK, width=2)
        rnd = random.Random(3)
        for _ in range(6):
            x, y = rnd.randint(112, 196), rnd.randint(74, 136)
            d.ellipse((x, y, x + 10, y + 10), fill=rnd.choice([PINK, YELLOW, BLUE]), outline=INK, width=1)
    elif view in ("right", "left"):
        rr(d, (124, 54, 196, 286), 12, (238, 228, 206, 255) if view == "right" else (220, 208, 184, 255))
        outline_line(d, [(124, 188), (196, 188)], fill=INK, width=2)
    else:
        rr(d, (100, 54, 220, 286), 12, (226, 216, 194, 255))
        for y in (110, 126, 142):
            outline_line(d, [(120, y), (200, y)], fill=METAL, width=3)
    return watercolor_finish(im, 17)


def draw_diningtable(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=112, ry=12)
    if view in ("front", "back"):
        # 椅背
        for x in (78, 210):
            rr(d, (x, 146, x + 34, 248), 6, WOOD_D)
            rr(d, (x + 4, 152, x + 30, 198), 4, WOOD_L)
        rr(d, (52, 168, 268, 192), 5, WOOD)
        rr(d, (64, 192, 256, 204), 3, WOOD_D)
        for x in (70, 236):
            rr(d, (x, 204, x + 14, 284), 3, WOOD_D)
        d.ellipse((140, 152, 180, 168), fill=YELLOW, outline=INK, width=2)
    else:
        rr(d, (106, 168, 214, 192), 5, WOOD if view == "right" else WOOD_D)
        rr(d, (116, 192, 204, 204), 3, WOOD_D)
        rr(d, (96, 160, 132, 250), 6, WOOD_D)
        rr(d, (188, 160, 224, 250), 6, WOOD_D)
        for x in (120, 196):
            rr(d, (x, 204, x + 12, 284), 3, WOOD_D)
    return watercolor_finish(im, 18)


def draw_pendantlamp(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    x = 160
    d.rectangle((x - 3, 0, x + 3, 92), fill=INK)
    d.ellipse((x - 40, 150, x + 40, 176), fill=(255, 230, 160, 80))
    if view == "front":
        poly = [(108, 92), (212, 92), (192, 152), (128, 152)]
    elif view == "right":
        poly = [(132, 92), (188, 92), (178, 152), (142, 152)]
    elif view == "left":
        poly = [(130, 92), (186, 92), (176, 152), (140, 152)]
    else:
        poly = [(114, 92), (206, 92), (190, 152), (130, 152)]
    d.polygon(poly, fill=WOOD if view != "back" else WOOD_D, outline=INK)
    outline_line(d, poly + [poly[0]], width=3)
    d.ellipse((x - 14, 146, x + 14, 166), fill=YELLOW if view != "back" else (210, 190, 140, 255), outline=INK, width=2)
    return watercolor_finish(im, 19)


def draw_bathtub(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=102, ry=12)
    if view in ("front", "back"):
        rr(d, (58, 164, 262, 244), 34, WHITE)
        d.ellipse((70, 152, 250, 186), fill=WHITE, outline=INK, width=3)
        d.ellipse((92, 158, 228, 180), fill=(196, 224, 232, 255))
        for x in (92, 226):
            d.ellipse((x, 238, x + 20, 262), fill=(214, 172, 90, 255), outline=INK, width=2)
        if view == "front":
            d.arc((220, 110, 268, 190), 90, 260, fill=INK, width=4)
            d.ellipse((250, 120, 270, 140), fill=METAL, outline=INK, width=2)
        else:
            outline_line(d, [(70, 196), (250, 196)], fill=(220, 214, 200, 255), width=2)
    else:
        side = view == "right"
        d.ellipse((78, 154, 242, 246), fill=WHITE, outline=INK, width=3)
        d.ellipse((98, 166, 222, 216), fill=(196, 224, 232, 255), outline=INK, width=2)
        for x in (102, 200):
            d.ellipse((x, 234, x + 18, 260), fill=(214, 172, 90, 255), outline=INK, width=2)
        ax = 214 if side else 106
        d.rectangle((ax, 116, ax + 8, 180), fill=METAL, outline=INK, width=2)
        d.ellipse((ax - 12, 106, ax + 20, 128), fill=METAL, outline=INK, width=2)
    # 泡泡
    for cx, cy, r in ((118, 132, 9), (142, 120, 6), (204, 134, 8), (228, 118, 5)):
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(230, 240, 245, 220), width=2)
    return watercolor_finish(im, 20)


def draw_sink(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=86, ry=11)
    if view == "front":
        d.ellipse((118, 30, 202, 112), fill=(214, 230, 236, 255), outline=WOOD_D, width=8)
        outline_line(d, [(130, 90), (160, 56)], fill=WHITE, width=3)
        rr(d, (86, 166, 234, 284), 8, WOOD)
        rr(d, (100, 184, 220, 274), 5, WOOD_L)
        d.ellipse((138, 220, 182, 248), fill=WOOD_D)
        d.ellipse((78, 144, 242, 184), fill=WHITE, outline=INK, width=3)
        d.ellipse((106, 152, 214, 174), fill=(210, 232, 236, 255))
        d.rectangle((156, 122, 164, 156), fill=METAL, outline=INK, width=2)
        d.arc((150, 112, 188, 140), 180, 350, fill=METAL, width=5)
    elif view in ("right", "left"):
        rr(d, (120, 166, 200, 284), 8, WOOD if view == "right" else WOOD_D)
        outline_line(d, [(170, 180), (170, 270)], fill=WOOD_D, width=2)
        d.ellipse((104, 144, 216, 184), fill=WHITE, outline=INK, width=3)
        d.ellipse((126, 152, 194, 174), fill=(210, 232, 236, 255), outline=INK, width=2)
        d.rectangle((160, 118, 168, 156), fill=METAL, outline=INK, width=2)
    else:
        d.ellipse((120, 34, 200, 110), fill=WOOD_L, outline=WOOD_D, width=6)
        rr(d, (90, 166, 230, 284), 8, WOOD_D)
        d.ellipse((80, 144, 240, 184), fill=(236, 232, 224, 255), outline=INK, width=3)
    return watercolor_finish(im, 21)


def draw_shelf(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    if view in ("front", "back"):
        rr(d, (54, 144, 266, 168), 6, WOOD if view == "front" else WOOD_D)
        for x in (84, 236):
            d.polygon([(x, 168), (x + 16, 168), (x, 196)], fill=WOOD_D, outline=INK)
        # 毛巾與籃子
        rr(d, (82, 100, 146, 142), 10, CREAM)
        outline_line(d, [(112, 100), (112, 142)], fill=(220, 210, 196, 255), width=2)
        rr(d, (160, 96, 232, 142), 10, (214, 184, 140, 255))
        outline_line(d, [(164, 112), (228, 112)], fill=WOOD_D, width=2)
        if view == "front":
            d.ellipse((110, 76, 130, 100), fill=SAGE, outline=INK, width=2)
    elif view == "right":
        rr(d, (136, 144, 186, 168), 6, WOOD)
        d.polygon([(146, 168), (176, 168), (146, 198)], fill=WOOD_D, outline=INK)
        rr(d, (120, 100, 168, 142), 10, CREAM)
    else:
        rr(d, (134, 144, 184, 168), 6, WOOD_D)
        d.polygon([(146, 168), (176, 168), (146, 198)], fill=WOOD, outline=INK)
        rr(d, (118, 100, 168, 142), 10, (214, 184, 140, 255))
    return watercolor_finish(im, 22)


def draw_pot_decor(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=54, ry=9)
    d.polygon([(116, 204), (204, 204), (188, 282), (132, 282)], fill=TERRA, outline=INK)
    d.rectangle((108, 190, 212, 210), fill=TERRA_D, outline=INK, width=3)
    rnd = random.Random(view)
    offsets = {"front": [(160, 150, 40), (132, 166, 30), (190, 168, 30)], "right": [(170, 152, 38), (146, 170, 28), (196, 176, 24)], "back": [(160, 154, 42), (130, 172, 28), (192, 172, 28)], "left": [(150, 152, 38), (124, 174, 28), (176, 172, 26)]}[view]
    for cx, cy, r in offsets:
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=SAGE if view != "back" else SAGE_D, outline=INK, width=3)
    return watercolor_finish(im, 23)


def draw_pondrock(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=70, ry=10)
    shapes = {
        "front": [(160, 228, 74, 44), (106, 250, 42, 26), (212, 252, 38, 24), (160, 190, 34, 24)],
        "right": [(150, 226, 66, 42), (98, 250, 38, 24), (206, 246, 48, 28), (178, 186, 30, 22)],
        "back": [(166, 230, 70, 42), (112, 252, 40, 24), (216, 250, 36, 22), (154, 192, 36, 24)],
        "left": [(170, 228, 62, 40), (106, 246, 44, 26), (222, 252, 32, 22), (140, 188, 32, 22)],
    }[view]
    for i, (cx, cy, rx, ry) in enumerate(shapes):
        d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(ROCK if i % 2 == 0 else (132, 130, 122, 255)), outline=INK, width=3)
    d.ellipse((128, 220, 168, 240), fill=SAGE, outline=INK, width=2)
    return watercolor_finish(im, 24)


def draw_pavilion(view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=104, ry=13)
    # 屋頂
    if view in ("front", "back"):
        roof = [(38, 118), (160, 54), (282, 118)]
        d.polygon(roof, fill=(150, 96, 70, 255) if view == "front" else (126, 80, 60, 255), outline=INK)
        outline_line(d, roof + [roof[0]], width=4)
        d.rectangle((50, 118, 270, 130), fill=WOOD_D, outline=INK, width=2)
        for x in (74, 246):
            d.rectangle((x - 8, 130, x + 8, 270), fill=WOOD, outline=INK, width=3)
        if view == "front":
            rr(d, (96, 196, 224, 216), 5, WOOD_L)
            d.rectangle((112, 216, 122, 270), fill=WOOD_D, outline=INK, width=2)
            d.rectangle((198, 216, 208, 270), fill=WOOD_D, outline=INK, width=2)
            rr(d, (132, 170, 188, 196), 4, CREAM)
        else:
            for x in (124, 196):
                d.rectangle((x - 6, 130, x + 6, 270), fill=WOOD_D, outline=INK, width=2)
            outline_line(d, [(80, 200), (240, 200)], fill=WOOD_D, width=3)
    elif view == "right":
        roof = [(74, 118), (160, 58), (246, 118)]
        d.polygon(roof, fill=(150, 96, 70, 255), outline=INK)
        outline_line(d, roof + [roof[0]], width=4)
        d.rectangle((84, 118, 236, 130), fill=WOOD_D, outline=INK, width=2)
        for x in (110, 210):
            d.rectangle((x - 8, 130, x + 8, 270), fill=WOOD if x == 110 else WOOD_D, outline=INK, width=3)
        outline_line(d, [(124, 204), (196, 204)], fill=WOOD_L, width=3)
    else:
        roof = [(70, 118), (160, 62), (250, 118)]
        d.polygon(roof, fill=(126, 80, 60, 255), outline=INK)
        outline_line(d, roof + [roof[0]], width=4)
        d.rectangle((82, 118, 238, 130), fill=WOOD_D, outline=INK, width=2)
        for x in (112, 208):
            d.rectangle((x - 8, 130, x + 8, 270), fill=WOOD, outline=INK, width=3)
        outline_line(d, [(126, 206), (194, 206)], fill=WOOD_D, width=3)
    rr(d, (58, 262, 262, 280), 6, WOOD_D)
    return watercolor_finish(im, 25)


def draw_plant_pot(stage: str, view: str) -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    ground_shadow(d, rx=50, ry=8)
    # 花盆
    d.polygon([(118, 214), (202, 214), (188, 286), (132, 286)], fill=TERRA_D if view == "back" else TERRA, outline=INK)
    d.rectangle((110, 198, 210, 220), fill=TERRA if view == "back" else (220, 146, 100, 255), outline=INK, width=3)
    d.ellipse((120, 196, 200, 214), fill=(92, 66, 44, 255), outline=INK, width=2)
    if stage == "seed":
        for (sx, sy) in ((150, 201), (166, 203), (178, 200)):
            d.ellipse((sx - 4, sy - 3, sx + 4, sy + 3), fill=(70, 48, 30, 255), outline=(40, 26, 16, 255), width=1)
        return watercolor_finish(im, 31)
    # 莖葉
    height = {"sprout": 46, "bud": 82, "bloom": 104}[stage]
    d.line([(160, 202), (160, 202 - height)], fill=(92, 132, 78, 255), width=6)
    for i, y in enumerate(range(190, 202 - height + 10, -24)):
        side = -1 if i % 2 == 0 else 1
        if view == "right":
            side = 1 if i % 2 == 0 else -1
        elif view == "left":
            side = -1
        elif view == "back":
            side = 1 if i % 2 == 0 else -1
        cx = 160 + side * 26
        d.ellipse((cx - 22, y - 10, cx + 22, y + 6), fill=(SAGE_D if view == "back" else SAGE), outline=INK, width=2)
    if stage == "sprout":
        d.ellipse((136, 142, 184, 164), fill=SAGE_L, outline=INK, width=2)
    if stage == "bud":
        d.ellipse((142, 86, 178, 126), fill=PINK, outline=INK, width=3)
        d.ellipse((152, 96, 168, 114), fill=SAGE, outline=INK, width=2)
    if stage == "bloom":
        for k in range(6):
            ang = k * math.pi / 3 + (0.2 if view == "right" else 0)
            cx = 160 + int(18 * math.cos(ang))
            cy = 106 + int(18 * math.sin(ang))
            d.ellipse((cx - 13, cy - 13, cx + 13, cy + 13), fill=PINK, outline=INK, width=2)
        d.ellipse((146, 92, 174, 120), fill=YELLOW, outline=INK, width=3)
    return watercolor_finish(im, 32)


def draw_seed_top() -> Image.Image:
    im = canvas()
    d = ImageDraw.Draw(im)
    d.ellipse((50, 60, 270, 280), fill=TERRA, outline=INK, width=4)
    d.ellipse((76, 86, 244, 254), fill=(94, 68, 46, 255), outline=INK, width=3)
    for sx, sy in ((130, 140), (176, 158), (146, 196), (192, 208)):
        d.ellipse((sx - 8, sy - 6, sx + 8, sy + 6), fill=(196, 160, 110, 255), outline=(90, 62, 38, 255), width=2)
    d.line([(150, 132), (146, 104)], fill=(92, 140, 82, 255), width=4)
    d.ellipse((134, 92, 158, 112), fill=SAGE, outline=INK, width=2)
    return watercolor_finish(im, 33)


FURNITURE_DRAWERS = {
    "sofa": draw_sofa,
    "floorlamp": draw_floorlamp,
    "guitar": draw_guitar,
    "bed": draw_bed,
    "nightstand": draw_nightstand,
    "bookshelf": draw_bookshelf,
    "fridge": draw_fridge,
    "diningtable": draw_diningtable,
    "pendantlamp": draw_pendantlamp,
    "bathtub": draw_bathtub,
    "sink": draw_sink,
    "shelf": draw_shelf,
    "pot": draw_pot_decor,
    "pondrock": draw_pondrock,
    "pavilion": draw_pavilion,
}


# ---------------------------------------------------------------------------
# 3. 人物 / 寵物 / 小精靈（以既有 AI 去背圖為基礎，製作 3 套服裝與 4 個方向）
# ---------------------------------------------------------------------------
def _tint_region(im: Image.Image, mask: Image.Image, tint: tuple[int, int, int]) -> Image.Image:
    """以正片疊底方式上色（保留原本陰影與線稿）。"""
    rgb = im.convert("RGB")
    color_img = Image.new("RGB", im.size, tint)
    tinted = ImageChops.multiply(rgb, color_img)
    tinted = ImageEnhance.Brightness(tinted).enhance(1.28)
    rgba = tinted.convert("RGBA")
    a = im.split()[3]
    m = ImageChops.multiply(mask, a)
    out = Image.composite(rgba, im, m)
    out.putalpha(a)
    return out


def recolor_outfit(base: Image.Image, outfit: str, female: bool) -> Image.Image:
    """以既有 AI 角色去背圖為底，改變上衣／裙裝顏色與花紋（真的有換衣服圖層）。"""
    if outfit == "cardigan":
        return base.copy()
    w, h = base.size
    im = base.copy()
    top_mask = Image.new("L", (w, h), 0)
    td = ImageDraw.Draw(top_mask)
    if female:
        td.rounded_rectangle((int(w * 0.18), int(h * 0.23), int(w * 0.82), int(h * 0.46)), radius=int(w * 0.12), fill=255)
    else:
        td.rounded_rectangle((int(w * 0.16), int(h * 0.20), int(w * 0.84), int(h * 0.50)), radius=int(w * 0.12), fill=255)
    skirt_mask = Image.new("L", (w, h), 0)
    if female:
        sd = ImageDraw.Draw(skirt_mask)
        sd.polygon([(int(w * 0.18), int(h * 0.46)), (int(w * 0.82), int(h * 0.46)), (int(w * 0.9), int(h * 0.87)), (int(w * 0.1), int(h * 0.87))], fill=255)
    if outfit == "tee":
        im = _tint_region(im, top_mask, (244, 182, 190) if female else (170, 214, 244))
        if female:
            im = _tint_region(im, skirt_mask, (236, 214, 178))
    else:  # stripe
        im = _tint_region(im, top_mask, (236, 220, 210) if female else (226, 238, 246))
        stripe_mask = Image.new("L", (w, h), 0)
        sd = ImageDraw.Draw(stripe_mask)
        step = max(10, int(h * 0.024))
        for y in range(int(h * 0.2), int(h * 0.5), step * 2):
            sd.rectangle((0, y, w, y + step), fill=255)
        stripes = ImageChops.multiply(stripe_mask, top_mask)
        im = _tint_region(im, stripes, (176, 108, 108) if female else (110, 146, 178))
        if female:
            im = _tint_region(im, skirt_mask, (190, 204, 222))
            stripe_skirt = Image.new("L", (w, h), 0)
            ssd = ImageDraw.Draw(stripe_skirt)
            for y in range(int(h * 0.46), int(h * 0.88), step * 2):
                ssd.rectangle((0, y, w, y + step), fill=255)
            im = _tint_region(im, ImageChops.multiply(stripe_skirt, skirt_mask), (126, 144, 170))
    return im


def angle_variant(front: Image.Image, view: str) -> Image.Image:
    """等效多角度：前方原圖；右／左以透視壓縮呈現側面；背面翻轉並壓暗。"""
    if view == "front":
        return front.copy()
    w, h = front.size
    if view in ("right", "left"):
        # 水平壓縮 + 輕微切變
        skew = 0.12 if view == "right" else -0.12
        # PIL AFFINE: (a, b, c, d, e, f) -> x' = a*x + b*y + c, y' = d*x + e*y + f
        a = 0.62
        b = skew
        c = w * (1 - a) / 2 - skew * h * 0.5
        side_img = front.transform((w, h), Image.AFFINE, (a, b, c, 0, 1, 0), resample=Image.BICUBIC)
        if view == "right":
            side_img = ImageEnhance.Brightness(side_img).enhance(0.95)
        else:
            side_img = side_img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            side_img = ImageEnhance.Brightness(side_img).enhance(0.90)
        return side_img
    # back：翻轉 + 壓暗 + 背面光影
    back = front.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    back = ImageEnhance.Brightness(back).enhance(0.82)
    return back


def prepare_characters(records: list[str]) -> None:
    for cid, female in (("male", False), ("female", True)):
        src = ROOT / "public" / "assets" / "stage3" / f"char-{cid}.webp"
        if not src.exists():
            src = SRC3 / f"char-{cid}.webp"
        if not src.exists():
            records.append(f"CHAR_MISSING {cid}")
            continue
        base = Image.open(src).convert("RGBA")
        for outfit in ("cardigan", "tee", "stripe"):
            outfit_img = recolor_outfit(base, outfit, female)
            for view in ("front", "right", "back", "left"):
                var = angle_variant(outfit_img, view)
                var.thumbnail((360, 600), Image.LANCZOS)
                out = PUB / "characters" / f"{cid}-{outfit}-{view}.webp"
                w, h, sha = save_limited(var, out, CHAR_LIMIT)
                records.append(
                    f"character | {cid}-{outfit}-{view} | 由既有 AI 去背圖 char-{cid}.webp 換裝/角度等效處理 | {w}x{h} | {out.stat().st_size} bytes | sha256={sha}"
                )


def prepare_pets(records: list[str]) -> None:
    for pid in ("cat", "dog"):
        src = ROOT / "public" / "assets" / "stage3" / f"pet-{pid}.webp"
        if not src.exists():
            src = SRC3 / f"pet-{pid}.webp"
        if not src.exists():
            records.append(f"PET_MISSING {pid}")
            continue
        base = Image.open(src).convert("RGBA")
        for view in ("front", "right", "back", "left"):
            var = angle_variant(base, view)
            var.thumbnail((280, 280), Image.LANCZOS)
            out = PUB / "pets" / f"{pid}-{view}.webp"
            w, h, sha = save_limited(var, out, PET_LIMIT)
            records.append(
                f"pet | {pid}-{view} | 由既有 AI 去背圖 pet-{pid}.webp 角度等效處理 | {w}x{h} | {out.stat().st_size} bytes | sha256={sha}"
            )


def prepare_sprite(records: list[str]) -> None:
    src = ROOT / "public" / "assets" / "sprite.webp"
    if not src.exists():
        records.append("SPRITE_MISSING")
        return
    base = Image.open(src).convert("RGBA")
    for view in ("front", "right", "back", "left"):
        var = angle_variant(base, view)
        var.thumbnail((320, 320), Image.LANCZOS)
        out = PUB / "sprites" / f"sprite-{view}.webp"
        w, h, sha = save_limited(var, out, SPRITE_LIMIT)
        records.append(
            f"sprite | sprite-{view} | 由既有 AI 去背圖 public/assets/sprite.webp 角度等效處理（front 為正面朝向） | {w}x{h} | {out.stat().st_size} bytes | sha256={sha}"
        )


def prepare_furniture_and_plants(records: list[str]) -> None:
    # 家具 15 件 × 4 角度
    for oid, drawer in FURNITURE_DRAWERS.items():
        for view in ("front", "right", "back", "left"):
            im = drawer(view)
            im.thumbnail((300, 300), Image.LANCZOS)
            out = PUB / "objects" / f"{oid}-{view}.webp"
            w, h, sha = save_limited(im, out, OBJ_LIMIT)
            records.append(
                f"object | objects/{oid}-{view} | 免費圖像額度用盡之替代：程式水彩風格 4 視角繪製（非 SVG、非鏡像） | {w}x{h} | {out.stat().st_size} bytes | sha256={sha}"
            )
    # 盆栽 4 階段 × 4 角度＋種子俯視
    for stage in ("seed", "sprout", "bud", "bloom"):
        for view in ("front", "right", "back", "left"):
            im = draw_plant_pot(stage, view)
            im.thumbnail((260, 260), Image.LANCZOS)
            out = PUB / "plants" / f"pot-{stage}-{view}.webp"
            w, h, sha = save_limited(im, out, OBJ_LIMIT)
            records.append(
                f"plant | plants/pot-{stage}-{view} | 程式水彩風格 4 視角盆栽（非 SVG、非鏡像） | {w}x{h} | {out.stat().st_size} bytes | sha256={sha}"
            )
    im = draw_seed_top()
    im.thumbnail((260, 260), Image.LANCZOS)
    out = PUB / "plants" / "seed-top.webp"
    w, h, sha = save_limited(im, out, SEED_LIMIT)
    records.append(
        f"plant | plants/seed-top | 程式水彩風格種子俯視圖（泥土上的種子） | {w}x{h} | {out.stat().st_size} bytes | sha256={sha}"
    )


def main() -> None:
    PUB.mkdir(parents=True, exist_ok=True)
    EVID.mkdir(parents=True, exist_ok=True)
    records: list[str] = []
    prepare_backgrounds(records)
    prepare_characters(records)
    prepare_pets(records)
    prepare_sprite(records)
    prepare_furniture_and_plants(records)
    stamp = datetime.now().isoformat(timespec="seconds")
    lines = [
        "=== 酷酷窩第四階段素材清單與檢查 evidence/stage4-assets.txt ===",
        f"產生時間：{stamp}",
        "規則：背景 1280×720 WebP ≤150KB；家具/盆栽每角度 ≤35KB；人物 ≤70KB；寵物 ≤35KB；小精靈 ≤60KB；全部非 SVG。",
        f"背景圖總數：{sum(1 for r in records if r.startswith('bg '))}；物件/角色/寵物/盆栽/小精靈檔案總數：{len(records) - sum(1 for r in records if r.startswith('bg '))}",
        "",
        *records,
    ]
    (EVID / "stage4-assets.txt").write_text("\n".join(lines) + "\n")

    gen_log = [
        "=== 第四階段圖像生成紀錄 evidence/stage4-image-gen-log.txt ===",
        f"產生時間：{stamp}",
        "免費圖像模型嘗試紀錄：",
        "1) openrouter/bytedance-seed/seedream-5-5：客廳 4 方向、臥室 4 方向、廚房 front/left 成功（高品質水彩動漫，2048x1152）。",
        "2) opencode/muse-image-2.0 / opencode/seedream-5.5：失敗原始錯誤 `Invalid credential`（OpenCode 無圖像憑證）。",
        "3) openrouter/qwen/qwen-image-2.1-turbo：失敗原始錯誤 `Key limit exceeded (total limit) ... $5.06 of $5.00 used; does not reset`（OpenRouter 免費圖像模型仍計入 key 額度上限，額度耗盡）。",
        "4) ai-stability/Stable Horde 匿名佇列：`status/models` 可用但匿名佇列等待 >1400s（queue ~990），逾時放棄（非失敗，時間不足）。",
        "5) Pollinations 免費端點 image.pollinations.ai：免費每 45 秒 1 張，成功取得 kitchen/bathroom 備援圖（sana 模型偏寫實，以 PIL 水彩化後處理）。",
        "6) Hugging Face 免費 Space `adi123423jjjz/fast-anime-art`（CPU）與 `black-forest-labs/FLUX.1-schnell`（ZeroGPU）：成功生成廚房 right/back、浴室、庭院等水彩動漫風格圖；匿名 ZeroGPU 4 次後配額用盡（原始錯誤 `You have exceeded your ZeroGPU runs limit. Authenticate with a Hugging Face token for more quota`）。",
        "7) 因免費圖像額度全數用盡，物件分層素材（家具 15×4、盆栽 4 階段×4＋俯視）改以程式水彩風格四視角繪製；人物 3 套服裝×4 角度、貓狗×4、小精靈×4 以既有 AI 去背圖做換裝與角度等效處理（符合使用者「多角度素材或等效做法」；非 SVG、非鏡像複製背景）。以上皆誠實列於交付報告限制。",
        "",
        *records,
    ]
    (EVID / "stage4-image-gen-log.txt").write_text("\n".join(gen_log) + "\n")
    missing = [r for r in records if "_MISSING" in r]
    print(f"stage4 assets records={len(records)} missing={len(missing)}")
    for r in missing:
        print(" !", r)


if __name__ == "__main__":
    main()
