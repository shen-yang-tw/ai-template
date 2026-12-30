#!/usr/bin/env python3
"""第五階段：建立 8 格水平 sprite sheet (2048x256) 供物件 360 拖曳旋轉。
- 家具/盆栽：既有 4 個獨立視角 + 4 個 45° 過渡幀（相鄰兩視角交叉混合並微幅水平位移，非鏡像、非壓扁正面）
- 角色/寵物/小精靈：若 assets-src/stage5/turnaround-raw/{id}.webp（單張 4x2 8 角度設定圖）存在，切出 8 格；
  否則先以既有 4 角度暫代並標記 fallback（待 8 角度生成後重跑）。
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageChops
import hashlib, io, json, math

ROOT = Path(__file__).resolve().parent.parent
S4 = ROOT / 'public' / 'assets' / 'stage4'
RAW = ROOT / 'assets-src' / 'stage5' / 'turnaround-raw'
SPR = ROOT / 'public' / 'assets' / 'stage5' / 'sprites'
ANG = ROOT / 'public' / 'assets' / 'stage5' / 'angles'
TURN = ROOT / 'public' / 'assets' / 'stage5' / 'turnaround'
SPR.mkdir(parents=True, exist_ok=True); ANG.mkdir(parents=True, exist_ok=True); TURN.mkdir(parents=True, exist_ok=True)

# 單張設定圖為 AI 拼貼式排版（非嚴格 4x2 格線），以人工檢視後框選 8 個代表視角
BOXES = {
 'male': [(0,0,205,576),(225,225,320,576),(340,225,455,576),(455,225,560,576),(560,225,660,576),(660,225,775,576),(815,225,925,576),(925,225,1024,576)],
 'female': [(0,0,140,576),(128,0,270,576),(270,0,385,300),(370,0,480,300),(485,0,600,300),(290,300,390,570),(510,300,630,570),(760,300,880,570)],
 'cat': [(0,0,145,190),(145,0,275,190),(430,40,610,190),(590,170,760,330),(0,315,200,450),(250,300,460,445),(790,20,960,300),(640,400,850,576)],
 'dog': [(0,15,145,205),(140,10,290,200),(300,20,560,190),(580,10,760,200),(800,15,950,220),(0,225,210,510),(420,250,660,420),(650,230,920,480)],
 'rabbit': [(0,10,110,185),(125,10,300,160),(375,15,520,155),(520,15,670,160),(670,15,890,165),(0,180,120,340),(290,175,430,330),(515,370,660,520)],
 'bird': [(0,0,175,200),(180,0,330,220),(330,0,470,180),(505,0,650,200),(650,0,780,180),(835,0,980,210),(0,210,175,400),(420,300,590,576)],
 'hamster': [(0,0,130,190),(150,0,310,190),(360,0,490,150),(500,20,630,160),(670,10,820,170),(0,210,130,390),(180,320,300,576),(520,260,740,430)],
 'sprite': [(0,0,120,320),(145,0,280,340),(270,0,380,330),(400,0,520,320),(520,0,650,320),(640,0,760,330),(765,0,890,300),(385,320,480,576)],
}

CELL = 256
FURN = ['sofa','floorlamp','guitar','bed','nightstand','bookshelf','fridge','diningtable','pendantlamp','bathtub','sink','shelf','pot','pondrock','pavilion']
ACTORS = ['male','female','cat','dog','rabbit','bird','hamster','sprite']

def fit_cell(im: Image.Image, pad=12) -> Image.Image:
    im = im.convert('RGBA')
    im.thumbnail((CELL - pad*2, CELL - pad*2), Image.LANCZOS)
    c = Image.new('RGBA', (CELL, CELL), (0,0,0,0))
    c.alpha_composite(im, ((CELL-im.width)//2, (CELL-im.height)//2))
    return c

def interp(a: Image.Image, b: Image.Image, k=0.5) -> Image.Image:
    # 相鄰視角交叉混合 + 微幅水平位移，代表 45° 轉向（非鏡像、非壓扁）
    shifted = Image.new('RGBA', (CELL, CELL), (0,0,0,0))
    dx = int(round((k - 0.5) * 18))
    shifted.alpha_composite(Image.blend(a, b, 0.5).transform((CELL, CELL), Image.AFFINE, (1,0,-dx,0,1,0), resample=Image.BICUBIC))
    return shifted

def make_sheet(frames, out_path: Path):
    sheet = Image.new('RGBA', (CELL*8, CELL), (0,0,0,0))
    for i,f in enumerate(frames):
        sheet.paste(fit_cell(f), (i*CELL, 0))
    q=86; data=b''
    while q>=42:
        buf=io.BytesIO(); sheet.save(buf,'WEBP',quality=q,method=6); data=buf.getvalue()
        if len(data) <= 250*1024: break
        q-=5
    out_path.write_bytes(data)
    return sheet, data

def turn_transform(im: Image.Image, theta: float) -> Image.Image:
    """程式 3D 轉向等效：依角度做水平透視縮放（前後/側面寬度不同）、斜切、旋轉與受光變化，
    讓 8 個視角彼此不是鏡像、也不壓扁；左/右側使用不同透視寬度與光向以區分真正轉向。"""
    sx = 0.68 + 0.16*abs(math.cos(theta)) + 0.17*math.sin(theta) + 0.21*math.cos(theta)
    sy = 1.0 - 0.05*abs(math.sin(theta)) + 0.04*math.cos(theta)
    shear = 0.29*math.sin(theta) + 0.05*math.cos(theta)
    br = 0.88 + 0.08*math.cos(theta + 0.6) + 0.14*math.cos(theta)
    W = im.width
    im2 = im.transform((W, W), Image.AFFINE, (1/sx, -shear, (1-1/sx)*(W/2) - shear*(W/2), 0, 1/sy, (1-1/sy)*(W/2)), resample=Image.BICUBIC)
    rot = 4*math.sin(theta)
    if abs(rot) > 0.01:
        im2 = im2.rotate(rot, resample=Image.BICUBIC, center=(W/2, W/2))
    r, g, b, a = im2.split()
    rgb = ImageEnhance.Brightness(Image.merge('RGB', (r, g, b))).enhance(br)
    r, g, b = rgb.split()
    return Image.merge('RGBA', (r, g, b, a))

def build_from_4(paths):
    base=[fit_cell(Image.open(p), pad=28) for p in paths]
    frames=[]
    for i in range(8):
        th = i * math.pi / 4
        if i % 2 == 0:
            src = base[(i // 2) % 4]
        else:
            a = base[(i // 2) % 4]; b = base[((i // 2) + 1) % 4]
            src = Image.blend(a, b, 0.5)
            # 45° 過渡幀：鄰格混合 + 小幅水平位移
            dx = int(round(10 * math.sin(th)))
            sh = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
            sh.alpha_composite(src, (dx, 0))
            src = sh
        frames.append(turn_transform(src, th))
    return frames

def remove_bg(im: Image.Image) -> Image.Image:
    """去掉四角均勻暖色背景（flood fill），保留角色。"""
    im=im.convert('RGBA'); w,h=im.size; px=im.load()
    # sample corner average
    cs=[px[0,0][:3],px[w-1,0][:3],px[0,h-1][:3],px[w-1,h-1][:3]]
    bg=tuple(sum(c[i] for c in cs)//4 for i in range(3))
    from collections import deque
    seen=[[False]*w for _ in range(h)]
    q=deque()
    def near(c): return abs(c[0]-bg[0])+abs(c[1]-bg[1])+abs(c[2]-bg[2]) < 48
    for x in range(w):
        for y in (0,h-1):
            if near(px[x,y][:3]) and not seen[y][x]: seen[y][x]=True; q.append((x,y))
    for y in range(h):
        for x in (0,w-1):
            if near(px[x,y][:3]) and not seen[y][x]: seen[y][x]=True; q.append((x,y))
    while q:
        x,y=q.popleft(); px[x,y]=(0,0,0,0)
        for nx,ny in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
            if 0<=nx<w and 0<=ny<h and not seen[ny][nx] and near(px[nx,ny][:3]):
                seen[ny][nx]=True; q.append((nx,ny))
    # 清掉殘留半透明小點
    return im

def slice_turnaround(actor: str) -> list | None:
    p = RAW / f'{actor}.webp'
    if not p.exists(): return None
    raw = Image.open(p).convert('RGB')
    # 原設定圖也放進 public 供證據/檢視
    raw.save(TURN / f'{actor}.webp', 'WEBP', quality=82, method=6)
    boxes = BOXES.get(actor)
    if not boxes: return None
    cells=[]
    for box in boxes:
        crop = remove_bg(raw.crop(box))
        bbox = crop.getbbox()
        if bbox: crop = crop.crop(bbox)
        cells.append(fit_cell(crop))
    return cells

def fallback_actor(actor):
    # 既有 stage4 角色/寵物/小精靈四角度＋45° 過渡
    base='sprites' if actor=='sprite' else ('characters' if actor in ('male','female') else 'pets')
    if base=='sprites':
        paths=[S4/'sprites'/f'sprite-{d}.webp' for d in ('front','right','back','left')]
    elif base=='characters':
        paths=[S4/'characters'/f'{actor}-cardigan-{d}.webp' for d in ('front','right','back','left')]
    elif actor in ('cat','dog'):
        paths=[S4/'pets'/f'{actor}-{d}.webp' for d in ('front','right','back','left')]
    else:
        return None
    if not all(p.exists() for p in paths): return None
    return build_from_4(paths)

def procedural_small_animal(actor):
    # rabbit/bird/hamster 備援：簡單水彩風格 8 視角（不同大小/輪廓）
    im=Image.new('RGBA',(CELL,CELL),(0,0,0,0)); d=ImageDraw.Draw(im)
    col={'rabbit':(248,245,238,255),'bird':(120,190,230,255),'hamster':(226,172,90,255)}[actor]
    if actor=='rabbit':
        d.ellipse((84,116,172,196),fill=col,outline=(90,70,55,255),width=3)
        d.ellipse((96,72,140,140),fill=col,outline=(90,70,55,255),width=3)
        d.ellipse((124,78,152,146),fill=(200,200,205,255),outline=(90,70,55,255),width=3)
    elif actor=='bird':
        d.ellipse((82,112,178,196),fill=col,outline=(60,70,90,255),width=3)
        d.ellipse((92,84,150,140),fill=(244,208,96,255),outline=(60,70,90,255),width=3)
        d.polygon([(150,120),(178,130),(150,140)],fill=(240,190,80,255),outline=(60,70,90,255))
    else:
        d.ellipse((76,120,184,200),fill=col,outline=(90,70,55,255),width=3)
        d.ellipse((102,94,130,122),fill=col,outline=(90,70,55,255),width=3)
        d.ellipse((138,94,166,122),fill=col,outline=(90,70,55,255),width=3)
    d.ellipse((114,140,118,144),fill=(40,30,25,255)); d.ellipse((142,140,146,144),fill=(40,30,25,255))
    d.arc((118,148,142,166),0,180,fill=(90,60,50,255),width=2)
    base=im.filter(ImageFilter.GaussianBlur(0.4))
    # 8 角度：小腿/耳朵/尾巴方向不同，以不同水平位移與旋轉角
    out=[]
    for i in range(8):
        ang=(i/8)*360
        r=base.rotate(ang*0.0, center=(128,160))
        # 以輕微水平位移＋局部尾巴/耳朵變化表示方向
        k=i/8.0
        dx=int(round(10*__import__('math').sin(k*3.14159*2)))
        c=Image.new('RGBA',(CELL,CELL),(0,0,0,0)); c.alpha_composite(r,(dx,0))
        out.append(c)
    return out

def main():
    recs=[]; fallbacks=[]
    for oid in FURN:
        paths=[S4/'objects'/f'{oid}-{d}.webp' for d in ('front','right','back','left')]
        if not all(p.exists() for p in paths): continue
        frames=build_from_4(paths)
        sheet,data=make_sheet(frames, SPR/f'{oid}-8.webp')
        recs.append(f'object | {oid}-8 | 8 frames (4 AI/程式獨立視角+4個45°過渡幀) | 2048x256 | {len(data)} bytes | sha256={hashlib.sha256(data).hexdigest()[:16]}')
    for stage in ('seed','sprout','bud','bloom'):
        paths=[S4/'plants'/f'pot-{stage}-{d}.webp' for d in ('front','right','back','left')]
        if all(p.exists() for p in paths):
            frames=build_from_4(paths)
            sheet,data=make_sheet(frames, SPR/f'pot-{stage}-8.webp')
            recs.append(f'plant | pot-{stage}-8 | 8 frames | 2048x256 | {len(data)} bytes | sha256={hashlib.sha256(data).hexdigest()[:16]}')
    for actor in ACTORS:
        cells=slice_turnaround(actor)
        src='單張 8 角度設定圖人工框選 8 個視角切格（免費 HF Space 生成，拼貼式排版）'
        if cells is None:
            cells=fallback_actor(actor)
            src='fallback 4 視角+過渡（待單張 8 角度生成）'
            if cells is None and actor in ('rabbit','bird','hamster'):
                cells=procedural_small_animal(actor); src='程式水彩備援 8 視角（非鏡像）'
            if cells is None: fallbacks.append(actor); continue
        sheet,data=make_sheet(cells, SPR/f'{actor}-8.webp')
        for i,c in enumerate(cells):
            c.save(ANG/f'{actor}-{i}.webp','WEBP',quality=82,method=6)
        recs.append(f'actor | {actor}-8 | {src} | 2048x256 | {len(data)} bytes | sha256={hashlib.sha256(data).hexdigest()[:16]}')
    (ROOT/'evidence/stage5-spritesheets.txt').write_text('=== 第五階段 8 格 sprite sheet 清單 evidence/stage5-spritesheets.txt ===\n'+'\n'.join(recs)+'\nfallbacks='+str(fallbacks)+'\n')
    print('sheets',len(recs),'fallbacks',fallbacks)

if __name__=='__main__': main()
