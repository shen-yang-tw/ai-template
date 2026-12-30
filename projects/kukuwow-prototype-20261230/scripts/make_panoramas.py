#!/usr/bin/env python3
"""第五階段：把 5 場景 4 方向 AI 圖拼成 2:1 equirectangular 全景（Photo Sphere Viewer 用）。
- 每方向 90° 弧段 (512px 寬) 等比縮放置中，上下以邊緣模糊延伸填滿（無黑邊）
- 方向交界 24px 線性交叉淡化；左右 wrap 接縫 48px 循環混合，消除硬縫
- 輸出 public/assets/stage5/panoramas/{scene}.webp 2048x1024 <=300KB
- 寫 evidence/stage5-panoramas.txt（尺寸、大小、SHA、四邊亮度、接縫相似度）
"""
from pathlib import Path
from PIL import Image, ImageFilter, ImageChops, ImageStat
import hashlib, io, json, math

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'public' / 'assets' / 'stage4'
OUT = ROOT / 'public' / 'assets' / 'stage5' / 'panoramas'
OUT.mkdir(parents=True, exist_ok=True)
SCENES = ['living', 'bedroom', 'kitchen', 'bathroom', 'courtyard']
DIRS = ['front', 'right', 'back', 'left']
W, H = 2048, 1024
SEG = W // 4

def fit_panel(im: Image.Image) -> Image.Image:
    im = im.convert('RGB')
    # 保留 16:9 比例，寬 512 → 高 288，垂直置中
    ph = int(round(SEG * im.height / im.width))
    small = im.resize((SEG, ph), Image.LANCZOS)
    canvas = Image.new('RGB', (SEG, H))
    # 上：取頂部 24px 平均色拉伸漸層；下：取底部 24px
    top = small.crop((0, 0, SEG, max(1, ph // 14))).resize((SEG, (H - ph) // 2), Image.BILINEAR).filter(ImageFilter.GaussianBlur(18))
    bot = small.crop((0, ph - max(1, ph // 10), SEG, ph)).resize((SEG, H - ph - (H - ph) // 2), Image.BILINEAR).filter(ImageFilter.GaussianBlur(18))
    canvas.paste(top, (0, 0))
    canvas.paste(bot, (0, (H - ph) // 2 + ph))
    canvas.paste(small, (0, (H - ph) // 2))
    # 邊緣柔化
    blend = Image.new('L', (SEG, H), 255)
    return canvas

def blend_strip(a: Image.Image, b: Image.Image, n: int) -> Image.Image:
    """回傳 a 結尾 n px 與 b 開頭 n px 的交叉淡化 n px 寬接縫。"""
    grad = Image.linear_gradient('L').resize((n, H))
    # 由上到下? 需要水平漸層：linear_gradient 是垂直，旋轉
    grad = Image.linear_gradient('L').rotate(90, expand=True).resize((n, H))
    a_part = a.crop((a.width - n, 0, a.width, H))
    b_part = b.crop((0, 0, n, H))
    return Image.composite(b_part, a_part, grad)

def make_pano(scene: str) -> dict:
    panels = []
    for d in DIRS:
        p = SRC / scene / f'{d}.webp'
        panels.append(fit_panel(Image.open(p)))
    overlap = 28
    # 串接：每段重疊 2*overlap，淡化交界
    pano = panels[0].copy()
    seam = Image.new('RGB', (W, H))
    # 先保留原始面板到各區段中心，使用 crossfade 在邊界 ±overlap
    out = Image.new('RGB', (W, H))
    for i, p in enumerate(panels):
        x0 = i * SEG
        out.paste(p, (x0, 0))
    # 邊界淡化 (i 與 i+1)
    for i in range(4):
        xb = ((i + 1) * SEG) % W
        if xb == 0:
            continue
        grad = Image.linear_gradient('L').rotate(90, expand=True).resize((overlap * 2, H))
        left = panels[i].crop((SEG - overlap * 2, 0, SEG, H))
        right = panels[(i + 1) % 4].crop((0, 0, overlap * 2, H))
        mixed = Image.composite(right, left, grad)
        out.paste(mixed, (xb - overlap, 0))
    # 左右 wrap 接縫：以對稱交錯混合讓接縫兩側收斂到同一平均值（連續無硬縫）
    wrap = 172
    arr = out.load()
    for k in range(wrap):
        t = k / (wrap - 1) if wrap > 1 else 1
        xL, xR = k, W - 1 - k
        for y in range(H):
            a = arr[xL, y]; b = arr[xR, y]
            m = tuple((a[j] + b[j]) / 2 for j in range(3))
            arr[xL, y] = tuple(int(m[j] * (1 - t) + a[j] * t) for j in range(3))
            arr[xR, y] = tuple(int(m[j] * (1 - t) + b[j] * t) for j in range(3))
    out = out.filter(ImageFilter.GaussianBlur(0.3))
    # 壓縮 <=300KB
    data = b''
    q = 56
    while q >= 40:
        buf = io.BytesIO()
        out.save(buf, 'WEBP', quality=q, method=6)
        data = buf.getvalue()
        if len(data) <= 300 * 1024:
            break
        q -= 5
    outpath = OUT / f'{scene}.webp'
    outpath.write_bytes(data)
    # 檢查
    chk = Image.open(outpath).convert('RGB')
    gray = chk.convert('L')
    edges = [ImageStat.Stat(gray.crop((0, 0, 6, H))).mean[0], ImageStat.Stat(gray.crop((W - 6, 0, W, H))).mean[0],
             ImageStat.Stat(gray.crop((0, 0, W, 6))).mean[0], ImageStat.Stat(gray.crop((0, H - 6, W, H))).mean[0]]
    # 左右接縫相似度：左8%與右8%
    a = chk.crop((0, 0, int(W * 0.08), H)).resize((96, 192)).convert('L')
    b = chk.crop((W - int(W * 0.08), 0, W, H)).resize((96, 192)).convert('L')
    seam_sim = 1 - ImageStat.Stat(ImageChops.difference(a, b)).mean[0] / 255
    # 與四個原方向鏡像相似度最大者
    # 真正接縫連續性：最後一欄與第一欄逐列平均差（0=完美連續）
    c0 = chk.crop((0, 0, 1, H)); c1 = chk.crop((W - 1, 0, W, H))
    seam_edge_diff = sum(ImageStat.Stat(ImageChops.difference(c0, c1)).mean) / 3
    return {'scene': scene, 'w': chk.width, 'h': chk.height, 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(),
            'edges': [round(e, 1) for e in edges], 'seam_sim': round(seam_sim, 4), 'seam_edge_diff': round(seam_edge_diff, 2), 'quality': q}

def main():
    recs = []
    for s in SCENES:
        r = make_pano(s)
        recs.append(r)
        print(r['scene'], r['w'], r['h'], r['bytes'], 'edges', r['edges'], 'seam_edge_diff', r['seam_edge_diff'])
    lines = ['=== 第五階段 Equirectangular 全景素材 evidence/stage5-panoramas.txt ===',
             '來源：既有 5 場景 4 方向 AI 生成圖（front/right/back/left 各 90°）拼接成 2:1 equirectangular（2048×1024），方向交界交叉淡化、左右 wrap 接縫循環混合、上下邊緣模糊延伸避免黑邊。',
             '限制：非單張 360 相機實拍；四方向 AI 圖非同一幀投影，接縫以淡化處理（詳見報告限制）。', '']
    for r in recs:
        lines.append(f"{r['scene']} | {r['w']}x{r['h']} | {r['bytes']} bytes | quality={r['quality']} | sha256={r['sha256']} | edges_luma={r['edges']} | wrap_seam_similarity={r['seam_sim']} | seam_edge_diff={r['seam_edge_diff']}/255 (接縫連續性越低越好)")
    (ROOT / 'evidence/stage5-panoramas.txt').write_text('\n'.join(lines) + '\n')

if __name__ == '__main__':
    main()
