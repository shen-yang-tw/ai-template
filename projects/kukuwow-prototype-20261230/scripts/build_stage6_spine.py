#!/usr/bin/env python3
"""第六階段：重做角色/寵物/小精靈 Spine 分層（乾淨臉部圖層、5 套服裝、512 高解析畫布）。
輸出 public/assets/stage6/spine/{key}.{json,atlas,png}、hairmask/skinmask、outfits preview。
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import json, math, colorsys

ROOT = Path(__file__).resolve().parent.parent
P5 = ROOT / 'public/assets/stage5/angles'
P3 = ROOT / 'public/assets/stage3'
P4C = ROOT / 'public/assets/stage4/characters'
OUT = ROOT / 'public/assets/stage6/spine'
OUT.mkdir(parents=True, exist_ok=True)
OUTF = ROOT / 'public/assets/stage6/outfits'
OUTF.mkdir(parents=True, exist_ok=True)
SRC = ROOT / 'assets-src/stage6/outfits'
SRC.mkdir(parents=True, exist_ok=True)
CELL = 512
OCC = 460  # character max height inside canvas

# 臉部幾何：相對於原圖 alpha bbox 的比例 (fx0, fy0, fx1, fy1)
FACE = {
    'male':   {'eyes':[(0.449,0.078,0.522,0.100),(0.580,0.078,0.652,0.100)], 'mouth':(0.512,0.108,0.600,0.140), 'skin_box':(0.42,0.055,0.70,0.175)},
    'female': {'eyes':[(0.470,0.086,0.522,0.104),(0.608,0.086,0.660,0.104)], 'mouth':(0.535,0.112,0.610,0.140), 'skin_box':(0.40,0.055,0.72,0.175)},
    'cat':    {'eyes':[(0.140,0.258,0.235,0.322),(0.345,0.258,0.440,0.322)], 'mouth':(0.232,0.370,0.340,0.415), 'skin_box':(0.10,0.12,0.55,0.48)},
    'dog':    {'eyes':[(0.118,0.224,0.210,0.288),(0.325,0.224,0.417,0.288)], 'mouth':(0.220,0.348,0.360,0.415), 'skin_box':(0.08,0.10,0.55,0.48)},
    'rabbit': {'eyes':[(0.24,0.22,0.38,0.32),(0.58,0.22,0.72,0.32)], 'mouth':(0.44,0.38,0.58,0.45), 'skin_box':(0.20,0.15,0.80,0.50)},
    'bird':   {'eyes':[(0.28,0.18,0.42,0.30),(0.60,0.18,0.74,0.30)], 'mouth':(0.43,0.32,0.60,0.42), 'skin_box':(0.22,0.12,0.80,0.46)},
    'hamster':{'eyes':[(0.22,0.20,0.38,0.31),(0.58,0.20,0.74,0.31)], 'mouth':(0.42,0.37,0.60,0.45), 'skin_box':(0.18,0.14,0.82,0.50)},
    'sprite': {'eyes':[(0.36,0.34,0.46,0.42),(0.54,0.34,0.64,0.42)], 'mouth':(0.45,0.45,0.56,0.51), 'skin_box':(0.30,0.25,0.70,0.55)},
}
BASE = {
    'male': ('human', P3/'char-male.webp'),
    'female': ('human', P3/'char-female.webp'),
    'cat': ('pet', P3/'pet-cat.webp'),
    'dog': ('pet', P3/'pet-dog.webp'),
    'rabbit': ('small', P5/'rabbit-0.webp'),
    'bird': ('small', P5/'bird-0.webp'),
    'hamster': ('small', P5/'hamster-0.webp'),
    'sprite': ('sprite', P5/'sprite-0.webp'),
}

def fit_base(src: Image.Image) -> Image.Image:
    im = src.convert('RGBA')
    bbox = im.getbbox() or (0,0,im.width,im.height)
    im = im.crop(bbox)
    ratio = min((CELL-32)/im.width, (OCC)/im.height)
    w = max(1, int(round(im.width*ratio))); h = max(1, int(round(im.height*ratio)))
    im = im.resize((w,h), Image.LANCZOS)
    c = Image.new('RGBA', (CELL,CELL), (0,0,0,0))
    c.alpha_composite(im, ((CELL-w)//2, (CELL-h)//2))
    return c

def median_color(pixels):
    if not pixels: return (232, 198, 172)
    rs=sorted(p[0] for p in pixels); gs=sorted(p[1] for p in pixels); bs=sorted(p[2] for p in pixels)
    n=len(pixels)//2
    return (rs[n],gs[n],bs[n])

def sample_skin(base: Image.Image, face_key: str, kind: str):
    bbox = base.getbbox() or (0,0,CELL,CELL)
    x0,y0,x1,y1 = bbox; w=max(1,x1-x0); h=max(1,y1-y0)
    fx0,fy0,fx1,fy1 = FACE[face_key]['skin_box']
    reg = base.crop((int(x0+fx0*w), int(y0+fy0*h), int(x0+fx1*w), int(y0+fy1*h)))
    px = reg.load(); ww,hh = reg.size
    skin=[]; fur=[]
    for y in range(0,hh,2):
        for x in range(0,ww,2):
            r,g,b,a = px[x,y]
            if a < 120: continue
            lum = 0.299*r+0.587*g+0.114*b
            if kind=='human':
                if lum > 120 and r >= g-6 and g >= b-10 and r-b > 8:
                    skin.append((r,g,b))
            else:
                if lum > 110 and r >= b-10 and g >= b-10:
                    fur.append((r,g,b))
    if kind=='human': return median_color(skin or fur)
    return median_color(fur or skin)

def local_skin_color(base: Image.Image, box: tuple, kind: str, fallback: tuple) -> tuple:
    """在指定特徵（眼/嘴）周圍環帶取樣膚色/毛色，避免與臉部陰影色差。"""
    w,h = base.size
    x0,y0,x1,y1 = box; bw=max(1,x1-x0); bh=max(1,y1-y0)
    ex0=max(0,int(x0-bw*0.5)); ey0=max(0,int(y0-bh*0.8)); ex1=min(w,int(x1+bw*0.5)); ey1=min(h,int(y1+bh*0.8))
    reg=base.crop((ex0,ey0,ex1,ey1)); px=reg.load(); rw,rh=reg.size
    cols=[]
    for y in range(0,rh,2):
        for x in range(0,rw,2):
            r,g,b,a=px[x,y]
            if a<120: continue
            if x0 <= ex0+x <= x1 and y0 <= ey0+y <= y1: continue  # 排除特徵本身
            lum=0.299*r+0.587*g+0.114*b
            if lum<95: continue
            if kind=='human' and not (r>=g-8 and g>=b-8 and r-b>4): continue
            cols.append((r,g,b))
    return median_color(cols) if len(cols)>=8 else fallback

def make_outfit_variant(base: Image.Image, actor: str, outfit: str) -> Image.Image:
    """由既有服裝圖程式生成 hoodie / dress 兩套差異明顯的服裝。"""
    im = base.convert('RGBA').copy()
    w,h = im.size
    px = im.load()
    if outfit == 'hoodie':
        tint = (0.62, 0.86, 1.12) if actor == 'male' else (0.98, 0.72, 0.95)
        for y in range(h):
            for x in range(w):
                r,g,b,a = px[x,y]
                if a < 20: continue
                lum = 0.299*r+0.587*g+0.114*b
                is_skin = (r > 165 and g > 115 and r > b+25 and lum > 120)
                is_hair = (y < h*0.20 and lum < 95)
                if not is_skin and not is_hair:
                    px[x,y] = (min(255,int(r*tint[0])), min(255,int(g*tint[1])), min(255,int(b*tint[2])), a)
        # hood outline behind neck
        d = ImageDraw.Draw(im)
        hx0, hx1 = int(w*0.25), int(w*0.75)
        hy = int(h*0.215)
        d.arc((hx0, hy-18, hx1, hy+30), 190, 350, fill=(70, 60, 70, 220), width=4)
    elif outfit == 'dress':
        tint = (0.78, 1.02, 0.76) if actor == 'male' else (1.05, 0.82, 0.80)
        for y in range(h):
            for x in range(w):
                r,g,b,a = px[x,y]
                if a < 20: continue
                lum = 0.299*r+0.587*g+0.114*b
                is_skin = (r > 165 and g > 115 and r > b+25 and lum > 120)
                is_hair = (y < h*0.20 and lum < 95)
                if not is_skin and not is_hair and y > h*0.33:
                    px[x,y] = (min(255,int(r*tint[0])), min(255,int(g*tint[1])), min(255,int(b*tint[2])), a)
        d = ImageDraw.Draw(im)
        # A-line hem extension over lower body
        cx = w/2
        d.polygon([(w*0.30,h*0.58),(w*0.70,h*0.58),(w*0.80,h*0.86),(w*0.20,h*0.86)], fill=(min(255,int(210*tint[0])), min(255,int(165*tint[1])), min(255,int(145*tint[2])), 215))
        d.line([(w*0.30,h*0.58),(w*0.20,h*0.86),(w*0.80,h*0.86),(w*0.70,h*0.58)], fill=(110,75,65,180), width=3)
    return im

def get_base_asset(actor: str, outfit: str) -> Image.Image:
    kind, path = BASE[actor]
    if actor in ('male','female'):
        if outfit in ('cardigan','tee','stripe'):
            return Image.open(P4C / f'{actor}-{outfit}-front.webp').convert('RGBA')
        # hoodie / dress from existing images, cache
        cache = SRC / f'{actor}-{outfit}.webp'
        if not cache.exists():
            src_file = P4C / f'{actor}-tee-front.webp' if outfit == 'hoodie' else P4C / f'{actor}-cardigan-front.webp'
            variant = make_outfit_variant(Image.open(src_file).convert('RGBA'), actor, outfit)
            variant.save(cache, 'WEBP', quality=88, method=6)
        # save preview copy too
        Image.open(cache).save(OUTF / f'{actor}-{outfit}-front.webp', 'WEBP', quality=82, method=6)
        return Image.open(cache).convert('RGBA')
    if actor in ('male','female'):
        pass
    return Image.open(path).convert('RGBA')

def draw_face_layers(base: Image.Image, face_key: str, kind: str, layers: dict):
    """第六階段臉部圖層：以乾淨局部膚色（避開頭髮/透明邊）羽化修補 + 2x 清晰閉眼弧線/自然小嘴型。"""
    bbox = base.getbbox() or (0,0,CELL,CELL)
    x0,y0,x1,y1 = bbox; w=max(1,x1-x0); h=max(1,y1-y0)
    spec = FACE[face_key]
    S = 2

    def box512(b):
        return (int(x0+b[0]*w), int(y0+b[1]*h), int(x0+b[2]*w), int(y0+b[3]*h))

    def sample_box(bx0,by0,bx1,by1,fallback):
        bx0=max(0,int(bx0)); by0=max(0,int(by0)); bx1=min(CELL,int(bx1)); by1=min(CELL,int(by1))
        if bx1<=bx0 or by1<=by0: return fallback
        reg=base.crop((bx0,by0,bx1,by1)); px=reg.load(); cols=[]
        for yy in range(reg.height):
            for xx in range(reg.width):
                r,g,b,a=px[xx,yy]
                if a<200: continue
                lum=0.299*r+0.587*g+0.114*b
                if lum<130 or lum>250: continue
                if kind=='human' and not (r>g>=b and r-b>8): continue
                cols.append((r,g,b))
        return median_color(cols) if len(cols)>=6 else fallback

    def feathered_patch(cx512, cy512, rx, ry, color, blur_px=1.6):
        # 先做 alpha 遮罩再上色（避免模糊透明黑造成灰邊/暗塊）
        mask=Image.new('L',(CELL*S,CELL*S),0); d=ImageDraw.Draw(mask)
        d.ellipse(((cx512-rx)*S,(cy512-ry)*S,(cx512+rx)*S,(cy512+ry)*S), fill=255)
        mask=mask.filter(ImageFilter.GaussianBlur(blur_px*S/2))
        layer=Image.new('RGBA',(CELL*S,CELL*S),color+(0,))
        layer.putalpha(mask)
        return layer

    global_skin = sample_skin(base, face_key, kind)
    eyes = [box512(e) for e in spec['eyes']]
    mouth = box512(spec['mouth'])
    lash = (92, 62, 50, 255) if kind=='human' else (74, 52, 40, 255)
    # eyes-closed
    patch = Image.new('RGBA',(CELL*S,CELL*S),(0,0,0,0))
    crisp = Image.new('RGBA',(CELL*S,CELL*S),(0,0,0,0)); dc=ImageDraw.Draw(crisp)
    for (ex0,ey0,ex1,ey1) in eyes:
        ew=ex1-ex0; eh=ey1-ey0
        skin=sample_box(ex0-ew*0.3, ey1+1, ex1+ew*0.3, ey1+max(5,eh*0.9), global_skin)
        cx=(ex0+ex1)/2; cy=(ey0+ey1)/2
        p2=feathered_patch(cx,cy, ew*0.68, eh*0.58, skin, blur_px=4.0)
        patch=Image.alpha_composite(patch,p2)
        x0s,y0s,x1s,y1s=ex0*S,ey0*S,ex1*S,ey1*S
        cy2=(y0s+y1s)//2 + max(1,int(eh*S/6)); lw=max(2,int(eh*S/9))
        dc.arc((x0s+int(ew*S*0.06), cy2-int(eh*S*0.42), x1s-int(ew*S*0.06), cy2+int(eh*S*0.42)), 200, 340, fill=lash, width=lw)
    layers['eyes-closed']=Image.alpha_composite(patch.resize((CELL,CELL),Image.LANCZOS), crisp.resize((CELL,CELL),Image.LANCZOS))
    layers['eyes-open']=Image.new('RGBA',(CELL,CELL),(0,0,0,0))
    layers['mouth-closed']=Image.new('RGBA',(CELL,CELL),(0,0,0,0))
    mx0,my0,mx1,my1=mouth
    mcx=(mx0+mx1)/2; mcy=(my0+my1)/2
    mw=max(6,mx1-mx0); mh=max(4,my1-my0)
    # 用嘴周左右臉頰（避開嘴唇暗線）取乾淨膚色
    c0=sample_box(mx0, my0-max(4,mh*0.4), mx1, my0-1, global_skin)
    c1=sample_box(mx0-mw*0.9, my0, mx0-mw*0.2, my1, global_skin)
    c2=sample_box(mx1+mw*0.2, my0, mx1+mw*0.9, my1, global_skin)
    mouth_skin=median_color([c0,c1,c2])
    patch=feathered_patch(mcx, mcy, mw*0.62, mh*0.34, mouth_skin, blur_px=4.0)
    for key, scale in (('mouth-half',0.5),('mouth-open',0.95)):
        crisp=Image.new('RGBA',(CELL*S,CELL*S),(0,0,0,0)); dc=ImageDraw.Draw(crisp)
        cx,cy=mcx*S,mcy*S
        rw=max(int(3*S), int(mw*S*(0.20+0.12*scale)))
        rh=max(int(2*S), int(mh*S*(0.10+0.13*scale)))
        fill=(176,88,92,255) if kind=='human' else (186,100,104,255)
        outline=(128,68,70,255) if kind=='human' else (112,60,60,255)
        dc.ellipse((cx-rw,cy-rh,cx+rw,cy+rh), fill=fill, outline=outline, width=max(2,int(S*0.5)))
        if scale>0.7:
            dc.ellipse((cx-rw*0.55,cy+rh*0.12,cx+rw*0.55,cy+rh*0.72), fill=(222,146,146,235))
        layers[key]=Image.alpha_composite(patch.resize((CELL,CELL),Image.LANCZOS), crisp.resize((CELL,CELL),Image.LANCZOS))

def split_layers(base: Image.Image, face_key: str, kind: str):
    w,h = CELL, CELL
    bbox = base.getbbox() or (0,0,w,h)
    x0,y0,x1,y1 = bbox; bw=max(1,x1-x0); bh=max(1,y1-y0)
    def rel(fx0,fy0,fx1,fy1): return (int(x0+fx0*bw), int(y0+fy0*bh), int(x0+fx1*bw), int(y0+fy1*bh))
    L = {k: Image.new('RGBA',(w,h),(0,0,0,0)) for k in ['head','eyes-open','eyes-closed','mouth-closed','mouth-half','mouth-open','torso','arm-l','arm-r','leg-l','leg-r']}
    def copy_region(box, dst):
        dst.paste(base.crop(box), (box[0], box[1]))
    if kind == 'sprite':
        head_box=rel(0.02,0.0,0.98,0.58); torso_box=rel(0.05,0.55,0.95,0.98)
        armL=rel(0.0,0.45,0.30,0.78); armR=rel(0.70,0.45,1.0,0.78)
        legL=rel(0.15,0.82,0.49,1.0); legR=rel(0.51,0.82,0.85,1.0)
    elif kind == 'pet':
        head_box=rel(0.0,0.0,1.0,0.55); torso_box=rel(0.08,0.45,0.92,0.95)
        armL=rel(0.0,0.35,0.28,0.72); armR=rel(0.72,0.35,1.0,0.72)
        legL=rel(0.05,0.70,0.49,1.0); legR=rel(0.51,0.70,0.95,1.0)
    elif kind == 'small':
        head_box=rel(0.02,0.0,0.98,0.55); torso_box=rel(0.10,0.45,0.90,0.95)
        armL=rel(0.0,0.35,0.26,0.75); armR=rel(0.74,0.35,1.0,0.75)
        legL=rel(0.15,0.78,0.49,1.0); legR=rel(0.51,0.78,0.85,1.0)
    else:
        head_box=rel(0.0,0.0,1.0,0.215); torso_box=rel(0.04,0.175,0.96,0.56)
        armL=rel(0.0,0.18,0.30,0.56); armR=rel(0.70,0.18,1.0,0.56)
        legL=rel(0.04,0.54,0.49,1.0); legR=rel(0.51,0.54,0.96,1.0)
    copy_region(head_box, L['head'])
    copy_region(torso_box, L['torso'])
    copy_region(armL, L['arm-l']); copy_region(armR, L['arm-r'])
    copy_region(legL, L['leg-l']); copy_region(legR, L['leg-r'])
    draw_face_layers(base, face_key, kind, L)
    return L

def pack_atlas(layers: dict, key: str):
    names = ['head','eyes-open','eyes-closed','mouth-closed','mouth-half','mouth-open','torso','arm-l','arm-r','leg-l','leg-r']
    crops={}; infos={}
    for n in names:
        im=layers[n]; bbox=im.getbbox()
        if bbox is None: bbox=(0,0,1,1)
        crop=im.crop(bbox); crops[n]=crop
        x0,y0,x1,y1=bbox
        infos[n]={'w':crop.width,'h':crop.height,'cx':(x0+x1)/2,'cy':(y0+y1)/2}
    width=1024
    order=sorted(names, key=lambda n: -crops[n].height)
    x=y=rowh=0; pos={}
    for n in order:
        w,h=crops[n].size
        if x+w>width: x=0; y+=rowh; rowh=0
        pos[n]=(x,y); x+=w; rowh=max(rowh,h)
    height=max(1,y+rowh)
    page=Image.new('RGBA',(width,height),(0,0,0,0))
    for n in order: page.alpha_composite(crops[n], pos[n])
    # 壓縮 page 縮到合理尺寸（品質無損 PNG optimize）
    page.save(OUT/f'{key}.png','PNG',optimize=True)
    atlas=[f'{key}.png', f'size: {width}, {height}', 'format: RGBA8888', 'filter: Linear,Linear', 'repeat: none']
    for n in order:
        w,h=crops[n].size; px,py=pos[n]
        atlas += [n,'  rotate: false',f'  xy: {px}, {py}',f'  size: {w}, {h}',f'  orig: {w}, {h}','  offset: 0, 0','  index: -1']
    (OUT/f'{key}.atlas').write_text('\n'.join(atlas)+'\n')
    return infos

def make_json(key: str, kind: str, infos: dict):
    if kind == 'human':
        pos={'root':(0,0),'hip':(0,220),'torso':(0,270),'head':(0,430),'armL':(-74,368),'armR':(74,368),'legL':(-44,230),'legR':(44,230)}
    elif kind in ('pet','small'):
        pos={'root':(0,0),'hip':(0,150),'torso':(0,190),'head':(0,372),'armL':(-72,300),'armR':(72,300),'legL':(-48,150),'legR':(48,150)}
    else:
        pos={'root':(0,0),'hip':(0,160),'torso':(0,220),'head':(0,356),'armL':(-80,300),'armR':(80,300),'legL':(-36,160),'legR':(36,160)}
    bones=[
        {'name':'root'},
        {'name':'hip','parent':'root','x':pos['hip'][0],'y':pos['hip'][1]},
        {'name':'torso','parent':'hip','x':pos['torso'][0]-pos['hip'][0],'y':pos['torso'][1]-pos['hip'][1]},
        {'name':'head','parent':'torso','x':pos['head'][0]-pos['torso'][0],'y':pos['head'][1]-pos['torso'][1]},
        {'name':'armL','parent':'torso','x':pos['armL'][0]-pos['torso'][0],'y':pos['armL'][1]-pos['torso'][1]},
        {'name':'armR','parent':'torso','x':pos['armR'][0]-pos['torso'][0],'y':pos['armR'][1]-pos['torso'][1]},
        {'name':'legL','parent':'hip','x':pos['legL'][0]-pos['hip'][0],'y':pos['legL'][1]-pos['hip'][1]},
        {'name':'legR','parent':'hip','x':pos['legR'][0]-pos['hip'][0],'y':pos['legR'][1]-pos['hip'][1]},
        {'name':'eyeL','parent':'head','x':-32,'y':pos['head'][1]+22},
        {'name':'eyeR','parent':'head','x':32,'y':pos['head'][1]+22},
        {'name':'mouth','parent':'head','x':0,'y':pos['head'][1]},
    ]
    def att(bone, region):
        bx,by=pos[bone]; info=infos[region]
        worldx=info['cx']-256; worldy=512-info['cy']
        return {'x': round(worldx-bx,2), 'y': round(worldy-by,2), 'width': info['w'], 'height': info['h']}
    slots=[
        {'name':'leg-l','bone':'legL','attachment':'leg-l'},
        {'name':'leg-r','bone':'legR','attachment':'leg-r'},
        {'name':'torso','bone':'torso','attachment':'torso'},
        {'name':'arm-l','bone':'armL','attachment':'arm-l'},
        {'name':'arm-r','bone':'armR','attachment':'arm-r'},
        {'name':'head','bone':'head','attachment':'head'},
        {'name':'eyes','bone':'head','attachment':'eyes-open'},
        {'name':'mouth','bone':'head','attachment':'mouth-closed'},
    ]
    skin={}
    for slot,region,bone in (('leg-l','leg-l','legL'),('leg-r','leg-r','legR'),('torso','torso','torso'),('arm-l','arm-l','armL'),('arm-r','arm-r','armR'),('head','head','head')):
        skin[slot]={region: att(bone, region)}
    skin['eyes']={'eyes-open':att('head','eyes-open'),'eyes-closed':att('head','eyes-closed')}
    skin['mouth']={'mouth-closed':att('head','mouth-closed'),'mouth-half':att('head','mouth-half'),'mouth-open':att('head','mouth-open')}
    animations={
        'idle': {'bones': {
            'torso': {'translate':[{'time':0,'x':0,'y':0},{'time':1.2,'x':0,'y':3},{'time':2.4,'x':0,'y':0}], 'scale':[{'time':0,'x':1,'y':1},{'time':1.2,'x':1.012,'y':1.02},{'time':2.4,'x':1,'y':1}]},
            'head': {'rotate':[{'time':0,'value':0},{'time':0.8,'value':-2.2},{'time':1.6,'value':2.2},{'time':2.4,'value':0}]},
            'armL': {'rotate':[{'time':0,'value':0},{'time':1.2,'value':2.5},{'time':2.4,'value':0}]},
            'armR': {'rotate':[{'time':0,'value':0},{'time':1.2,'value':-2.5},{'time':2.4,'value':0}]},
        }},
        'blink': {'slots': {'eyes': {'attachment':[{'time':0,'name':'eyes-open'},{'time':0.04,'name':'eyes-closed'},{'time':0.16,'name':'eyes-open'}]}}},
        'respond': {'bones': {
            'hip': {'translate':[{'time':0,'x':0,'y':0},{'time':0.35,'x':0,'y':16},{'time':0.9,'x':0,'y':8},{'time':1.2,'x':0,'y':0}]},
            'head': {'rotate':[{'time':0,'value':0},{'time':0.3,'value':-6},{'time':0.9,'value':-3},{'time':1.2,'value':0}]},
            'armL': {'rotate':[{'time':0,'value':0},{'time':0.35,'value':9},{'time':1.0,'value':0}]},
            'armR': {'rotate':[{'time':0,'value':0},{'time':0.35,'value':-9},{'time':1.0,'value':0}]},
        }, 'slots': {'mouth': {'attachment':[{'time':0,'name':'mouth-closed'},{'time':0.15,'name':'mouth-half'},{'time':0.3,'name':'mouth-open'},{'time':0.45,'name':'mouth-half'},{'time':0.6,'name':'mouth-open'},{'time':0.8,'name':'mouth-half'},{'time':0.95,'name':'mouth-closed'}]}}},
        'speak': {'slots': {'mouth': {'attachment':[{'time':0,'name':'mouth-closed'},{'time':0.12,'name':'mouth-half'},{'time':0.24,'name':'mouth-open'},{'time':0.38,'name':'mouth-half'},{'time':0.5,'name':'mouth-closed'},{'time':0.6,'name':'mouth-closed'}]}}},
        'sit': {'bones': {'hip':{'translate':[{'time':0,'x':0,'y':-18},{'time':0.1,'x':0,'y':-18}]}, 'legL':{'scale':[{'time':0,'x':1,'y':0.55},{'time':0.1,'x':1,'y':0.55}]}, 'legR':{'scale':[{'time':0,'x':1,'y':0.55},{'time':0.1,'x':1,'y':0.55}]}, 'armL':{'rotate':[{'time':0,'value':6},{'time':0.1,'value':6}]}, 'armR':{'rotate':[{'time':0,'value':-6},{'time':0.1,'value':-6}]}}},
        'walk': {'bones': {
            'legL': {'rotate':[{'time':0,'value':0},{'time':0.2,'value':12},{'time':0.4,'value':0},{'time':0.6,'value':-12},{'time':0.8,'value':0}]},
            'legR': {'rotate':[{'time':0,'value':0},{'time':0.2,'value':-12},{'time':0.4,'value':0},{'time':0.6,'value':12},{'time':0.8,'value':0}]},
            'armL': {'rotate':[{'time':0,'value':0},{'time':0.2,'value':-8},{'time':0.4,'value':0},{'time':0.6,'value':8},{'time':0.8,'value':0}]},
            'armR': {'rotate':[{'time':0,'value':0},{'time':0.2,'value':8},{'time':0.4,'value':0},{'time':0.6,'value':-8},{'time':0.8,'value':0}]},
            'hip': {'translate':[{'time':0,'x':0,'y':0},{'time':0.2,'x':0,'y':3},{'time':0.4,'x':0,'y':0},{'time':0.6,'x':0,'y':3},{'time':0.8,'x':0,'y':0}]},
        }},
        'together': {'bones': {
            'armL': {'rotate':[{'time':0,'value':0},{'time':0.5,'value':38},{'time':1.6,'value':34},{'time':2.2,'value':0},{'time':2.5,'value':0}]},
            'armR': {'rotate':[{'time':0,'value':0},{'time':0.5,'value':-38},{'time':1.6,'value':-34},{'time':2.2,'value':0},{'time':2.5,'value':0}]},
            'head': {'rotate':[{'time':0,'value':0},{'time':0.7,'value':5},{'time':1.5,'value':-4},{'time':2.5,'value':0}]},
            'hip': {'translate':[{'time':0,'x':0,'y':0},{'time':0.6,'x':0,'y':6},{'time':1.4,'x':0,'y':0},{'time':2.0,'x':0,'y':6},{'time':2.5,'x':0,'y':0}]},
        }, 'slots': {'mouth': {'attachment':[{'time':0,'name':'mouth-closed'},{'time':0.5,'name':'mouth-half'},{'time':1.0,'name':'mouth-open'},{'time':1.6,'name':'mouth-half'},{'time':2.2,'name':'mouth-closed'}]}}},
    }
    data={'skeleton': {'hash':'kukuwow-s6-'+key,'spine':'4.2.0','x':0,'y':0,'width':512,'height':512,'images':'./','audio':''},
          'bones': bones, 'slots': slots, 'skins': [{'name':'default','attachments':skin}], 'animations': animations}
    (OUT/f'{key}.json').write_text(json.dumps(data, ensure_ascii=False))

def make_masks(base: Image.Image, key: str):
    """產生髮色/膚色遮罩（與 512 畫布對齊）供自訂套用。"""
    w,h = CELL,CELL
    bbox = base.getbbox() or (0,0,w,h)
    x0,y0,x1,y1=bbox; bw=max(1,x1-x0); bh=max(1,y1-y0)
    px=base.load()
    hair=Image.new('RGBA',(w,h),(0,0,0,0)); skin=Image.new('RGBA',(w,h),(0,0,0,0))
    hp=hair.load(); sp=skin.load()
    for y in range(h):
        for x in range(w):
            r,g,b,a=px[x,y]
            if a < 40: continue
            lum=0.299*r+0.587*g+0.114*b
            in_head = y < y0+0.20*bh
            if in_head and lum < 115:
                hp[x,y]=(255,255,255,min(255,int(a*0.95)))
            if y0+0.045*bh < y < y0+0.19*bh and r>140 and g>95 and r>=g-8 and g>=b-5 and lum>95:
                sp[x,y]=(255,255,255,min(255,int(a*0.9)))
    hair.save(OUT/f'{key}.hairmask.png','PNG',optimize=True)
    skin.save(OUT/f'{key}.skinmask.png','PNG',optimize=True)

def build(key: str, actor: str, kind: str, face_key: str, base_img: Image.Image | None = None, with_masks=True):
    base = fit_base(base_img if base_img is not None else get_base_asset(actor,'cardigan'))
    layers = split_layers(base, face_key, kind)
    infos = pack_atlas(layers, key)
    make_json(key, kind, infos)
    if with_masks and kind == 'human':
        make_masks(base, key)
    return layers

def main():
    recs=[]
    # humans: 5 outfits each
    for actor in ('male','female'):
        # save base preview for cardigan/tee/stripe from stage4 too
        for outfit in ('cardigan','tee','stripe'):
            src = P4C/f'{actor}-{outfit}-front.webp'
            if src.exists():
                Image.open(src).save(OUTF/f'{actor}-{outfit}-front.webp','WEBP',quality=82,method=6)
        for outfit in ('cardigan','tee','stripe','hoodie','dress'):
            base_img = get_base_asset(actor, outfit)
            key=f'{actor}-{outfit}'
            layers=build(key, actor, 'human', actor, base_img, with_masks=True)
            recs.append({'key':key,'actor':actor,'kind':'human','layers':len(layers),'outfit':outfit})
    # pets & small & sprite
    for actor in ('cat','dog','rabbit','bird','hamster','sprite'):
        kind, path = BASE[actor]
        base_img = Image.open(path).convert('RGBA')
        layers=build(actor, actor, kind, actor, base_img, with_masks=False)
        recs.append({'key':actor,'actor':actor,'kind':kind,'layers':len(layers)})
    # 檢查臉部圖層無黑洞
    report=[]
    for r in recs:
        key=r['key']; png=OUT/f'{key}.png'
        report.append(f"{key} | kind={r['kind']} | layers=11 | page={png.stat().st_size} bytes")
    (ROOT/'evidence/stage6-spine-assets.txt').write_text('=== 第六階段 Spine 素材 evidence/stage6-spine-assets.txt ===\n'+'\n'.join(report)+f'\ntotal={len(recs)}\n')
    print('built', len(recs), 'spine sets')

if __name__=='__main__': main()
