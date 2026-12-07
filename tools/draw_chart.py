from PIL import Image,ImageDraw,ImageFilter,ImageFont
import numpy as np,math,random
from pathlib import Path
rng=np.random.default_rng(881)
random.seed(881)
w,h=1500,940
y,x=np.mgrid[0:h,0:w]
def noise(scale):
    small=Image.fromarray(rng.integers(0,255,(int(h/scale)+2,int(w/scale)+2),dtype=np.uint8))
    return np.asarray(small.resize((w,h),Image.Resampling.BICUBIC)).astype(float)/255
t=noise(130)*.54+noise(52)*.22+noise(300)*.24
light=np.exp(-((x-w*.34)/(w*.65))**2-((y-h*.36)/(h*.77))**2)
v=(t-.5)*14+light*13+rng.normal(0,1.9,(h,w))
im=Image.fromarray(np.uint8(np.clip(np.array([12,30,32])+v[...,None]*np.array([.78,1.1,1.1]),0,255))).convert('RGBA')
ov=Image.new('RGBA',(w,h));d=ImageDraw.Draw(ov)
# Survey lines, offset sounding contours and graticule.
for i in range(0,w,64): d.line((i,0,i,h),fill=(163,174,137,18),width=1)
for i in range(0,h,64): d.line((0,i,w,i),fill=(163,174,137,18),width=1)
for cx,cy,rx,ry,seed in [(-140,290,445,255,1),(1470,145,340,210,6),(220,948,430,160,27),(1460,810,235,210,8)]:
    rnd=random.Random(seed); phases=[rnd.uniform(0,6.28) for _ in range(8)]
    for k in range(27):
        points=[]
        for i in range(721):
            a=i*math.pi/360
            wave=sum(math.sin(a*f+phases[f-2])*.25/f for f in range(2,10))
            level=1-k*.027
            z=level+wave+.018*math.sin(21*a+level*2)+.011*math.sin(39*a+level*3)
            points.append((cx+rx*z*math.cos(a),cy+ry*z*math.sin(a)))
        if k==11:d.polygon(points,fill=(132,150,121,13))
        d.line(points,fill=(173,179,133,78 if k==11 else (39 if k%4==0 else 21)),width=2 if k==11 else 1)
for o in [(74,135),(1335,810),(1175,162)]:
    for a in range(0,360,22):
        rad=math.radians(a);d.line([o,(o[0]+1700*math.cos(rad),o[1]+1700*math.sin(rad))],fill=(182,182,139,17),width=1)
cx,cy=w//2,h//2
for r in [134,140,182,189,211]:
    d.ellipse((cx-r,cy-r,cx+r,cy+r),outline=(207,184,127,58 if r<211 else 26),width=2 if r in [140,189] else 1)
for i in range(120):
    a=i*math.pi/60;b=181 if i%5==0 else 186
    d.line((cx+b*math.sin(a),cy+b*math.cos(a),cx+194*math.sin(a),cy+194*math.cos(a)),fill=(214,189,128,72),width=2)
for i in range(16):
    a=i*math.pi/8;L=144 if i%4==0 else 104 if i%2==0 else 70
    def polar(a,r):return (cx+r*math.sin(a),cy-r*math.cos(a))
    A,B,C,D=polar(a,L),polar(a-.21,24),polar(a+.21,24),(cx,cy)
    d.polygon([A,B,D],fill=(193,173,117,65),outline=(208,186,127,65))
    d.polygon([A,C,D],fill=(5,21,25,95),outline=(208,186,127,65))
d.ellipse((cx-14,cy-14,cx+14,cy+14),fill=(33,52,50,255),outline=(205,179,124,90),width=2)
im=Image.alpha_composite(im,ov).convert('RGB')
out=Path(__file__).resolve().parents[1] / 'assets';out.mkdir(exist_ok=True,parents=True)
im.save(out/'chart.webp',quality=87,method=6)
