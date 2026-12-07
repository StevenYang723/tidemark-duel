"""Hand-drawn digital marine engravings. Coordinates are art-space units."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageColor, ImageFilter, ImageEnhance
import numpy as np
import math, random, re

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'assets'
S, W, H = 2.5, 1000, 1250
GOLD, PALE, INK = '#e8bb6d', '#f4e8ba', '#102f3a'
r = random.Random(718)
def col(s): return np.array(ImageColor.getrgb(s) if isinstance(s,str) else s,float)
def mix(a,b,k): return tuple(int(round(v)) for v in col(a)*(1-k)+col(b)*k)
def px(v): return int(round(v*S))
def line(points, color, thick=1):
    if len(points)>1: d.line([(px(x),px(y)) for x,y in points],fill=color,width=max(1,px(thick)),joint='curve')
def ellipse(x,y,rx,ry,fill=None,outline=None,thick=1):
    d.ellipse((px(x-rx),px(y-ry),px(x+rx),px(y+ry)),fill=fill,outline=outline,width=max(1,px(thick)))
def paths(data):
    t=re.findall(r'[MLCQZ]|-?\d*\.?\d+',data)
    g=[]; p=None; prev=None; i=0
    while i<len(t):
        c=t[i];i+=1
        if c=='Z':
            p.append(p[0]);prev=p[0];continue
        n={'M':1,'L':1,'C':3,'Q':2}[c];v=[(float(t[i+2*j]),float(t[i+2*j+1])) for j in range(n)];i+=2*n
        if c=='M': p=[v[0]];g.append(p)
        elif c=='L':p.append(v[0])
        elif c in ['C','Q']:
            vs=[prev]+v
            for k in range(1,27):
                q=k/26;qq=1-q
                if c=='C': a,b,e,f=[qq**3,3*q*qq*qq,3*q*q*qq,q**3];weights=[a,b,e,f]
                else: weights=[qq*qq,2*q*qq,q*q]
                p.append(tuple(sum(w*z[h] for w,z in zip(weights,vs)) for h in [0,1]))
        prev=v[-1]
    return g
def path(data, color, thick=1):
    for p in paths(data):line(p,color,thick)
def shape(data, fill, outline=INK, thick=1.3, hatch=0, angle=.33):
    for p in paths(data):
        points=[(px(x),px(y)) for x,y in p]
        d.polygon(points,fill=fill)
        if hatch:
            mask=Image.new('L',(W,H)); md=ImageDraw.Draw(mask);md.polygon(points,fill=255)
            layer=Image.new('RGB',(W,H),fill);ld=ImageDraw.Draw(layer)
            light=mix(fill,'#ffe5b1',.26);dark=mix(fill,'#10282a',.36)
            for yy in np.arange(-270,710,hatch):
                pp=[]
                for xx in range(-4,409,6):
                    y=yy+angle*xx+4.7*math.sin(xx/53+yy/100)+1.5*math.sin(xx/20+yy/80)
                    pp.append((px(xx),px(y)))
                ld.line(pp,fill=dark,width=px(.48))
                if int(yy/hatch)%3==0:ld.line([(a,b+2)for a,b in pp],fill=light,width=1)
            box=mask.getbbox()
            if box:
                # Split the ink into a softly lit middle and a denser engraved perimeter.
                l,t,rr,b=box
                u=np.linspace(0,1,rr-l)[None,:];v=np.linspace(0,1,b-t)[:,None]
                amp=np.exp(-((u-.30)**2*5.1+(v-.23)**2*4.8))*.24+.018*np.sin(u*12+v*7)-.14*v-.11*u
                grade=np.asarray(layer.crop(box),dtype=np.float32)*(1+amp[...,None])
                grade+=np.maximum(amp,0)[...,None]*np.array([20,11,0])
                layer.paste(Image.fromarray(np.clip(grade,0,255).astype('uint8')),box[:2])
            im.paste(layer,mask=mask)
        if outline:line(p+[p[0]],outline,thick)
def star(x,y,s,color):
    line([(x-s,y),(x+s,y)],color,.55);line([(x,y-s*1.45),(x,y+s*1.45)],color,.65)
    ellipse(x,y,s*.24,s*.24,color)
def eye(x,y,sz):
    ellipse(x,y,sz*1.35,sz*.95,INK,GOLD,.8);ellipse(x+.12*sz,y,sz*.70,sz*.73,'#eebd68');ellipse(x+.34*sz,y,sz*.32,sz*.53,INK);ellipse(x+.37*sz,y-.28*sz,.55,.55,PALE)
def disk(x,y,sz,fill,edge):
    ellipse(x,y,sz+5,sz+5,None,edge,.7);ellipse(x,y,sz+8,sz+8,None,edge,.4);ellipse(x,y,sz,sz,fill,edge,1)
    for k in range(115):
        a=r.uniform(0,6.283); rr=math.sqrt(r.random())*sz*.97
        u,v=x+rr*math.cos(a),y+rr*math.sin(a); w=(1-rr/sz)*r.uniform(.4,6)+.3
        line([(u-w,v),(u+w*.3,v-.2)],mix(fill,edge,.32),.35)
    for k in range(84):
        a=k*math.tau/84;rr=sz+(10 if k%7 else 14)
        line([(x+math.cos(a)*(sz+6),y+math.sin(a)*(sz+6)),(x+math.cos(a)*rr,y+math.sin(a)*rr)],edge,.45)
    for ox,oy,rx,ry in [(-.28,-.33,.14,.11),(-.45,-.15,.10,.08),(.37,.23,.13,.095),(.23,.37,.07,.045),(.54,-.29,.08,.065),(-.21,.47,.12,.065)]:
        for n in range(5):
            pp=[]
            for a in np.linspace(-1.8,2.4,30):
                wob=1+.16*math.sin(3*a+ox*6)+.045*math.sin(6*a)
                pp.append((x+sz*(ox+rx*(1-n*.12)*wob*math.cos(a)),y+sz*(oy+ry*(1-n*.12)*wob*math.sin(a))))
            line(pp,mix(fill,edge,.47),.36)
def waves(y,color,amp,space,sw=1,phase=0,n=1):
    for j in range(n):
        yy=y+j*space
        pp=[]
        for x in range(-5,408,2):
            z=amp*(.56*math.sin(x/21+yy/18+phase)+.40*math.sin(x/11-yy/21+phase)+.64*math.sin(x/49+yy/35))
            pp.append((x,yy+z))
        line(pp,color,sw)
def tiny_fish(x,y,s,c):
    line([(x-1.6*s,y+.1*s),(x-.65*s,y-.42*s),(x+.15*s,y-.4*s),(x+.8*s,y),(x+.15*s,y+.32*s),(x-.65*s,y+.4*s),(x-1.6*s,y+.1*s)],c,.65)
    line([(x+.8*s,y),(x+1.5*s,y-.42*s),(x+1.45*s,y+.47*s),(x+.8*s,y)],c,.65)
def reef(x,y,sz,c,slant=0):
    def sprig(xx,yy,ln,a,depth):
        if depth<=0:return
        x2,y2=xx+math.sin(a)*ln,yy-math.cos(a)*ln
        line([(xx,yy),(x2,y2)],c,max(.5,depth*.55*sz))
        sprig(x2,y2,ln*.70,a+r.uniform(-.35,.25),depth-1)
        if depth>=2:sprig(x2,y2,ln*.65,a+r.choice((-1,1))*r.uniform(.45,.97),depth-1)
    sprig(x,y,15*sz,slant,5)
def bg(top,btm,sun,water,tag,xy=(226,128,81),space=False):
    global im,d
    a=np.zeros((H,W,3),dtype='uint8');X=np.arange(W)/W
    for j in range(H):
        k=j/H; base=col(top)*(1-k)+col(btm)*k
        a[j]=np.clip(base[None,:]+(4*np.sin(X*4+k*3)+3*np.sin(X*7-k*4))[:,None],0,255)
    im=Image.fromarray(a);d=ImageDraw.Draw(im)
    for j in range(350):
        y=r.uniform(0,328);x=r.uniform(-20,400);ln=r.uniform(3,33)
        pp=[(x+i*ln/9,y+math.sin(i/3)*.85)for i in range(10)]
        line(pp,mix(top,btm,r.uniform(.25,.75)),r.uniform(.31,.60))
    x,y,sz=xy
    disk(x,y,sz,sun,mix(sun,top,.3))
    for j in range(88):
        x=r.uniform(0,400);y=r.uniform(0,278);s=r.choice([.4,.6,1.0,1.2,2.3])
        if (x-xy[0])**2+(y-xy[1])**2>(sz+5)**2:star(x,y,s,mix(sun,top,r.uniform(.2,.7)))
    # Overlapping low islands and windswept engraved clouds.
    for basey in [298,316]:
        pts=[(x,basey+11*math.sin(x/83+.4)+6*math.sin(x/23+2.2)+3*math.sin(x/8)) for x in range(-3,405,3)]
        d.polygon([(px(x),px(y))for x,y in pts+[(403,505),(-3,505)]],fill=mix(btm,water,.44 if basey==298 else .7))
        line(pts,mix(sun,water,.55),.6)
    d.rectangle((0,px(328),W,H),fill=water)
    for j in range(60):
        yy=327+j*3.2; waves(yy,mix(water,tag,r.uniform(.18,.6)),2+(yy-320)/38,0,r.uniform(.4,1),phase=.2)
    for j in range(90):
        x=r.uniform(-15,415);y=r.uniform(332,499); sz=r.uniform(1,7)
        line([(x-sz,y+.3),(x+sz,y-.2)],mix(tag,water,r.uniform(.29,.75)),.65)
    if space:
        for u in range(6):
            x,y=r.uniform(6,394),r.uniform(40,280)
            tiny_fish(x,y,1.3,mix(sun,top,.35))
    # Small layered windbanks with finely separated plate lines.
    for cx,cy,sz in [(20,79,1.13),(370,128,.90),(-8,246,1.30),(346,268,.91),(54,30,.53)]:
        for j in range(10):
            pp=[]
            for z in np.arange(-52,54,1.7):
                env=max(0,1-(z/54)**2)
                wave=(8*math.sin(z/13)+3*math.sin(z/5.5)+j*1.13-9.2)*env
                pp.append((cx+z*sz,cy+(j*.21+wave)*sz))
            line(pp,mix(top,sun,.22+j*.012),.47)
def foam(cx,cy,sz,flip=1,color='#90b9ae',body='#285460'):
    def cv(p):
        for a in paths(p):
            yield [(cx+flip*x*sz,cy+y*sz)for x,y in a]
    for p in cv('M -56 21 C -26 15 -34 -17 -14 -34 C -2 -43 11 -33 13 -21 C 13 -13 4 -7 -1 -13 C 2 -12 8 -15 7 -21 C 3 -34 -11 -27 -9 -14 C -7 2 16 18 48 23 L -58 26 Z'):
        d.polygon([(px(x),px(y))for x,y in p],fill=body);line(p,color,.72)
    for k in range(5):
        for p in cv(f'M {-45+k*3} {18+k} C -24 10 {-31+k*3} {-20+k} {-13+k*.8} {-30+k*1.6}'):line(p,color,.55)
    for k in range(16):
        x=cx+flip*r.uniform(-25,14)*sz;y=cy-r.uniform(22,44)*sz
        ellipse(x,y,.63*sz,.9*sz,color)
def scenery_foreground(palette='#416f70',foamcolor='#b3cbc0',scale=.85):
    for x,y,s,flip in [(-5,393,1.55,1),(398,377,1.22,-1),(34,465,.93,1),(350,459,1.3,-1),(120,499,.82,-1),(244,514,1.35,1)]:
        foam(x,y,s*scale,flip,foamcolor,palette)
def finish(name):
    rng=np.random.default_rng(340); a=np.array(im,dtype='float32')
    noise=rng.normal(0,2.6,(H,W,1)).astype('float32')
    xx=np.linspace(-1,1,W)[None,:];yy=np.linspace(-1,1,H)[:,None]
    vignette=(xx**2+yy**2)*.034
    a=a*(1-vignette[:,:,None])+noise
    out=Image.fromarray(np.clip(a,0,255).astype('uint8')).resize((720,900),Image.Resampling.LANCZOS)
    out=ImageEnhance.Color(out).enhance(1.19)
    out.save(DEST/(name+'.webp'),quality=88,method=6)

def whale():
    bg('#143344','#699a9b','#f5d99d','#214752','#a8bfb2',(244,123,88))
    scenery_foreground('#275664','#afc4bc')
    # Deep crescent flukes and dorsal fin.
    shape('M 94 277 C 61 283 27 279 13 254 C 35 273 35 247 67 261 C 54 246 55 225 59 209 C 68 224 95 233 103 254 Q 106 268 94 277 Z','#476d76','#133946',1.6,3.6)
    path('M 16 255 Q 44 274 77 269 M 62 218 Q 72 244 95 260',GOLD,.85)
    shape('M 141 243 Q 158 234 158 204 Q 176 211 175 231 Z','#3a626d',INK,1.4,3)
    shape('M 78 262 C 112 265 122 241 158 227 C 198 208 220 192 258 179 C 289 168 333 160 353 170 C 374 182 365 208 351 230 C 328 268 294 296 242 315 C 197 330 158 329 129 310 C 106 295 85 283 78 269 Z','#527782','#142f41',2,3.15,.16)
    shape('M 89 275 C 158 325 233 289 288 248 C 316 226 354 194 365 179 Q 374 204 345 240 C 317 281 264 315 204 324 C 151 331 123 307 89 275 Z','#c3bd9c','#274650',1.2,3.4,-.28)
    for j in range(11):
        path(f'M {124+j*6.3} {301+j*1.5} Q {247+j*4.0} {340-j*1.7} {354+j*1.0} {207-j*2.4}',mix('#2a5560','#92967e',j/17),.83)
    path('M 89 265 C 150 262 170 225 244 197 C 268 188 317 169 349 170','#afbab0',1.6)
    path('M 140 263 Q 166 256 178 243 M 166 253 Q 187 241 197 231 M 231 208 C 270 188 317 174 344 174',GOLD,.8)
    for j in range(7):
        path(f'M {102+j*2} {271+j*.7} C {144+j*2} {276+j*2.8} {191+j*4} {249+j*3.1} {215+j*7.3} {226+j*1.64}',mix('#567882','#c2c5a6',.42-j*.031),.55)
    path('M 210 291 C 243 282 267 262 280 249 C 315 226 350 196 365 178','#292e36',2.8)
    shape('M 214 267 C 193 277 174 282 165 301 C 153 325 128 359 117 362 C 142 371 186 339 205 320 C 221 303 226 286 227 273 Z','#3e6979',INK,1.4,2.9,-.67)
    path('M 122 361 C 150 351 190 315 214 278','#b8c8b6',1.45)
    for j in range(6):
        path(f'M {143+j*3} {349-j*1.8} Q {185+j*2} {324-j*2} {207+j*2.3} {287-j*1.2}',mix('#a2aea1','#537481',j*.097),.58)
    eye(277,234,3.65)
    path('M 270 232 Q 277 226 284 229 M 278 241 Q 287 240 293 234','#e2cc95',.9)
    for j in range(34):
        x=r.uniform(251,352); y=199-(x-251)*.22+r.uniform(-6,9)
        ellipse(x,y,r.uniform(.45,1.25),.65,'#cabd99')
    # Seven delicate moon-spires growing from the head ridge.
    for x,y,w,h in [(256,184,10,23),(274,178,10,32),(293,174,11,39),(313,170,10,30),(329,170,8,23)]:
        shape(f'M {x-w} {y+3} Q {x-2} {y-8} {x+2} {y-h} Q {x+4} {y-6} {x+w} {y-3} Z','#b88c54','#4b5350',.95,2.5)
        ellipse(x+2,y-h,1.5,1.5,PALE)
    path('M 243 192 Q 294 166 342 169',GOLD,1.7)
    for j in range(13):
        x=245+j*7.2;y=191-(x-245)*.36+(x-245)**2*.0014
        path(f'M {x} {y+1} Q {x+5} {y+6} {x+8.2} {y-1}',GOLD,.65)
    for x,y,s in [(324,181,2.7),(334,177,1.8),(337,184,1.6),(345,179,2.2),(320,188,1.35),(328,187,1.6)]:
        ellipse(x,y,s*1.22,s*.7,'#647f83','#e9d3a4',.50);line([(x-s*.7,y+.4),(x+s*.5,y-.3)],'#536770',.65)
    for k in range(22):
        a=r.uniform(0,math.tau);z=r.uniform(95,127);x=233+z*math.cos(a);y=231+z*.65*math.sin(a)
        if y<183 or y>318:star(x,y,r.uniform(.7,2.2),GOLD)
    finish('whale')

def fox():
    bg('#36474f','#d8b481','#edd3a1','#425454','#c5ba9e', (146,150,88))
    shape('M -3 407 Q 61 372 117 352 L 143 335 Q 181 337 211 350 L 280 350 L 307 369 L 400 404 L 405 460 L -2 460 Z','#586161','#293d42',1.2,4.6,-.40)
    # The tail curls around the rock in an oversized sweep.
    shape('M 222 322 C 260 324 292 298 311 270 C 347 217 328 197 317 184 C 349 203 366 238 351 278 C 339 320 323 335 287 351 C 306 353 331 340 345 330 C 322 362 270 390 213 374 C 179 366 173 342 185 331 Z','#ba6847',INK,1.8,3.5,-.7)
    shape('M 311 270 C 347 217 328 197 317 184 C 349 203 366 238 351 278 L 349 265 L 337 281 L 340 268 L 330 281 L 329 271 L 317 282 Z','#e3cd9d','#6c5e53',.7,2.6,-.8)
    shape('M 170 239 C 204 230 255 259 272 296 C 289 334 259 356 229 360 L 173 359 C 157 357 147 347 150 337 C 146 314 152 277 156 254 Z','#c17d4f',INK,1.6,3,-.29)
    shape('M 151 236 Q 186 238 193 255 Q 171 283 165 323 L 157 350 L 167 353 Q 172 360 157 361 L 142 359 Q 137 355 140 347 L 140 284 Q 124 269 126 254 Z','#d6a774',INK,1.3,2.9)
    shape('M 128 245 Q 155 239 181 246 Q 164 262 161 285 L 151 282 L 146 297 L 141 280 L 135 289 L 133 271 L 124 276 Z','#edcf9b','#605343',.78,2.4,-.72)
    shape('M 141 219 L 130 152 L 167 184 L 195 171 L 212 133 L 211 205 C 214 229 204 246 187 253 Q 166 265 143 251 L 109 237 L 130 225 Z','#ce8350','#403e3d',1.9,3,-.38)
    shape('M 136 163 L 143 197 L 158 184 Z','#683e39','#483d39',.9,1.9)
    shape('M 208 144 L 194 179 L 206 193 Z','#6f403a','#413c39',.8,2.0)
    shape('M 109 236 Q 141 228 150 218 L 154 225 L 159 217 Q 163 233 181 239 Q 193 243 204 232 Q 195 253 173 256 L 145 249 Z','#efd2a3','#755845',.6,2.3)
    shape('M 108 235 Q 114 232 120 235 L 115 239 Z','#242f34',INK,.6)
    eye(149.5,219,3.4)
    path('M 143 217 Q 151 208 159 213 M 124 241 Q 142 249 150 245','#674738',1.2)
    for j in range(26):
        x=r.uniform(163,199);y=r.uniform(202,231)
        path(f'M {x} {y} Q {x+1} {y-4} {x+4} {y-8}',mix('#92523b','#f1b878',r.random()),.55)
    for j in range(11):
        path(f'M {222+j*.9} {352+j*.7} Q {266+j*2.8} {373-j*.6} {306+j*2.1} {321-j*2.0}',mix('#9b563c','#e7a469',j*.066),.7)
    for j in range(3):
        path(f'M {131+j} {241+j*.6} Q {115-j*2} {234+j*3} {98-j*2} {238+j*3.5}','#e5cb9b',.50)
    for j in range(42):
        x=r.uniform(182,250);y=r.uniform(275,321);ln=r.uniform(3,9)
        path(f'M {x} {y} Q {x-2} {y+ln} {x-5} {y+ln+2}',mix('#764636','#e8b477',r.random()),.65)
    path('M 234 302 C 209 305 197 333 205 347 L 188 351 Q 182 356 199 358 L 229 357','#724b3b',1.9)
    path('M 199 357 Q 196 353 194 355 M 206 357 Q 201 352 200 354','#8e6850',.8)
    # Small brass lantern suspended from a curved reed.
    path('M 58 365 Q 69 266 68 195 Q 75 169 92 188 Q 96 197 87 198','#473c36',2.1)
    line([(89,195),(88,215)],GOLD,1.3)
    shape('M 75 219 L 87 210 L 100 219 L 97 242 L 86 251 L 77 241 Z','#e5a756','#4c493b',1.4,3.7)
    shape('M 81 222 L 94 222 L 91 239 L 84 239 Z','#ffdda0','#98703d',.75)
    line([(69,219),(102,219)],INK,1.5)
    for x,y in [(56,238),(102,218),(70,202),(92,264),(101,199)]:star(x,y,2.3,GOLD)
    for x in [2,19,33,370,391]:reef(x,429,r.uniform(.6,1.2),'#344c46',r.uniform(-.6,.6))
    finish('fox')

def turtle():
    bg('#285860','#97b7a4','#e0ce94','#365f61','#b2c1a3',(226,160,94),True)
    for x in [0,8,18,33,377,391,397]:reef(x,430,r.uniform(.8,1.55),'#5d796b',r.uniform(-.6,.6))
    shape('M 112 278 C 83 294 71 327 74 359 C 82 351 111 339 139 301 Z','#798f77',INK,1.6,3)
    shape('M 221 294 Q 245 316 263 343 Q 241 345 217 327 L 201 307 Z','#799180',INK,1.2,3)
    shape('M 89 275 Q 126 218 195 215 Q 248 213 287 251 Q 304 249 318 236 Q 337 221 352 231 Q 364 236 363 250 Q 358 262 342 268 L 294 290 C 243 318 150 333 89 288 Z','#b1aa7e',INK,1.8,3.1,.17)
    shape('M 69 274 C 95 233 118 206 167 194 C 213 181 264 202 284 237 L 301 255 L 285 270 C 237 287 180 302 93 291 Z','#496d69',INK,1.9,3.2,-.26)
    for cx,cy,rad in [(107,257,19),(141,252,26),(183,245,27),(228,239,25),(264,237,15),(149,214,13),(190,209,14),(224,214,12)]:
        pts=[(cx+rad*math.cos(a*math.pi/3),cy+rad*.72*math.sin(a*math.pi/3))for a in range(6)]
        line(pts+[pts[0]],'#c5b581',1.3)
        for s in [.79,.60,.42]:
            g=[(cx+(x-cx)*s,cy+(y-cy)*s) for x,y in pts];line(g+[g[0]],mix('#5b877a','#b9b887',1-s),.65)
    path('M 72 279 C 139 305 236 279 292 257',GOLD,2)
    shape('M 250 275 C 230 286 230 321 216 348 C 207 368 187 379 173 383 Q 212 393 245 364 C 267 342 281 300 271 274 Z','#78978b',INK,1.8,2.95,-.57)
    path('M 181 381 Q 225 380 257 299','#ddd2a5',1.2)
    eye(345,242,2.9)
    path('M 337 258 Q 349 253 362 250 M 329 249 Q 335 246 338 246','#435249',1)
    for j in range(24):
        x=r.uniform(308,348);y=259-(x-308)*.37+r.uniform(-3,4);ellipse(x,y,1.4,1,'#7d876a','#424f48',.45)
    # Tiny reef citadel, with buttresses, roofs and apertures at different depths.
    for x,base,h,w in [(128,206,34,10),(155,201,51,14),(203,196,58,15),(229,201,45,12),(246,212,31,9),(176,198,67,12)]:
        shape(f'M {x-w} {base} L {x-w*.75} {base-h} L {x+w*.75} {base-h} L {x+w} {base} Z','#c5af81','#536158',.85,2.5)
        shape(f'M {x-w-2} {base-h+2} L {x} {base-h-19} L {x+w+2} {base-h+2} Z','#8c8f6e','#555c50',.9,2)
        line([(x,base-h-19),(x,base-h-26)],GOLD,1.1)
        for i in [-.32,.32]:
            a=x+i*w;path(f'M {a-1.3} {base-11} L {a-1.3} {base-22} Q {a} {base-27} {a+1.3} {base-22} L {a+1.3} {base-11}',INK,.85)
    for x,y in [(107,225),(116,218),(140,212),(222,211),(251,221),(266,229)]:reef(x,y,.50,'#ae815e',r.uniform(-.6,.6))
    for x,y,s in [(49,184,2.3),(75,178,2.1),(44,167,1.5),(322,324,2.4),(337,319,1.8),(355,314,1.4)]:tiny_fish(x,y,s,'#bec4a6')
    finish('turtle')

def ray():
    bg('#303c5b','#7894a5','#e8d4b0','#394d6b','#aabac5',(162,122,70),True)
    # Star charts spread across the upper sky.
    for pts in [[(19,85),(39,72),(64,78),(83,46),(91,31)],[(271,61),(293,86),(326,77),(351,98),(374,88)],[(266,303),(286,315),(307,297),(326,311)]]:
        line(pts,'#a6acb0',.55)
        for x,y in pts:star(x,y,2.5,GOLD)
    path('M 202 257 C 156 326 193 341 214 366 C 236 393 219 419 196 429 C 207 418 224 400 212 378','#2b455b',3.5)
    path('M 203 258 C 158 321 196 347 215 368 C 236 393 217 416 203 423','#c9c2ac',.83)
    shape('M 198 201 C 167 216 148 222 121 205 C 85 181 59 144 30 121 C 40 168 24 209 49 244 C 71 275 100 284 141 276 L 126 295 Q 162 285 187 260 Q 197 253 205 247 Q 214 259 229 269 L 222 253 C 259 270 288 272 317 263 C 358 248 371 225 381 181 C 355 195 313 207 284 202 C 263 201 243 194 226 192 Q 219 177 228 167 Q 215 166 207 182 Q 199 168 191 171 Q 196 180 189 191 Z','#526e88','#263d52',1.9,3.05,-.18)
    shape('M 30 121 C 59 155 86 181 117 200 C 143 217 162 217 184 202 Q 167 234 143 243 C 96 262 62 228 49 195 Q 52 167 30 121 Z','#7194a6','#344c60',1.05,3.8,.38)
    shape('M 224 200 Q 257 199 281 204 Q 327 213 381 181 Q 338 233 303 243 Q 266 250 224 225 Z','#7a9bac','#3b536b',1,3.8,-.32)
    for i in range(8):
        path(f'M {43+i*.9} {153+i*8} Q {95+i*3} {236+i*6} {153+i*3.1} {230+i*1.6}','#bcc6bc',.65)
        path(f'M {239+i*2} {213+i*3.8} Q {299+i*2} {250+i*1.8} {363-i*3.5} {202+i*4.7}','#bdcbd0',.65)
    path('M 191 195 Q 196 223 200 248 M 213 194 Q 219 213 211 234','#c4cbd0',1.05)
    for pts in [[(55,185),(82,205),(112,204),(135,223),(161,214)],[(250,219),(272,230),(300,220),(318,228),(354,211)],[(103,258),(132,262),(151,248)],[(260,247),(287,257),(311,248)]]:
        line(pts,GOLD,.86)
        for x,y in pts:star(x,y,r.uniform(1.4,3.4),PALE)
    eye(196,194,2.25);eye(218,191,2.25)
    for x,y,s in [(77,313,2.5),(90,321,1.75),(58,321,1.35),(83,333,1.3)]:tiny_fish(x,y,s,'#c2bdaf')
    finish('ray')

def heron():
    bg('#888f86','#d8c8a0','#ca7157','#728275','#c2bca1',(224,142,75))
    # Ink reeds in the shallows.
    for j in range(74):
        x=r.choice((r.uniform(-10,105),r.uniform(302,416)));h=r.uniform(22,138);y=r.uniform(386,463)
        a=r.uniform(-20,17)
        path(f'M {x} {y} Q {x+8} {y-h/2} {x+a} {y-h}','#52675e',.8)
        if j%2:line([(x+a,y-h),(x+a-1.8,y-h-10)],'#657268',1.9)
    path('M 155 298 L 156 346 L 130 383 L 142 384 M 129 383 L 118 387 M 129 383 L 132 389','#554f49',2)
    path('M 172 293 L 178 341 L 168 386 L 184 389 M 168 386 L 156 390 M 167 386 L 160 393','#5d5348',2)
    # Raised wing, drawn from primary feathers upward.
    shape('M 173 274 C 135 252 104 214 88 168 Q 78 134 77 112 Q 92 133 110 152 Q 89 116 96 84 Q 113 111 132 135 Q 121 98 124 69 Q 145 107 162 129 Q 160 101 168 86 C 185 138 211 164 209 205 Q 207 241 191 265 Z','#d6d0b5','#485958',1.65,3.1,-.38)
    for a,b,c,e,f,g in [(80,124,123,214,169,259),(96,99,139,180,174,246),(125,83,153,161,181,237),(167,101,168,160,191,218),(91,161,122,234,167,263)]:
        path(f'M {a} {b} Q {c} {e} {f} {g}','#738481',1.3)
        path(f'M {a+2} {b+2} Q {c+3} {e+2} {f-1} {g-1}','#efdfb9',.75)
    shape('M 118 283 Q 135 269 152 254 Q 176 231 199 234 L 219 241 Q 217 253 206 262 Q 182 294 157 305 L 163 294 L 145 304 L 151 294 L 131 302 L 139 292 L 118 296 Z','#e8ddbd','#525f58',1.6,3.1,.3)
    # Elongated S-neck, head and lance beak.
    shape('M 182 260 C 196 258 214 249 224 236 C 240 217 237 204 226 196 C 214 188 202 181 204 164 C 206 148 220 140 238 140 Q 247 133 258 138 Q 271 141 269 149 Q 263 156 249 157 Q 234 156 227 162 C 216 170 219 177 234 185 C 259 198 262 218 248 244 C 235 268 216 280 189 284 Z','#e9dfbf','#516263',1.5,3.2,-.18)
    shape('M 263 141 L 317 141 L 266 152 L 257 152 Z','#bea772','#515a51',.95)
    path('M 265 148 L 314 142','#6a6855',.87)
    eye(255,144,2.45)
    path('M 246 141 C 233 136 214 132 194 138 C 210 129 226 130 246 137','#36484e',1.9)
    path('M 246 144 Q 221 141 201 148','#405559',1.3)
    # Sweeping mantle feathers.
    for j in range(12):
        x=199-j*1.1;y=246+j*.7
        path(f'M {x} {y} Q {172-j*1.3} {263+j*1.4} {129+j*.72} {288+j*.6}','#a19f8a',.68)
    finish('heron')

def serpent():
    bg('#50474b','#be9d7f','#e7c390','#37535b','#bdc2a9',(237,128,83))
    # Sculpted serpentine coil with taper and hand-inscribed scales.
    center=paths('M 334 343 C 271 352 297 298 249 293 C 199 289 180 355 127 344 C 66 331 70 269 108 253 C 146 233 174 295 210 287 C 237 282 231 249 213 235 C 187 212 189 197 215 177 C 233 163 257 165 267 160')[0]
    p=np.asarray(center);dl=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))];run=dl[-1]
    us=np.linspace(0,1,240)
    X=np.interp(us*run,dl,p[:,0]);Y=np.interp(us*run,dl,p[:,1]); tang=np.gradient(np.array([X,Y]),axis=1)
    tang/=np.linalg.norm(tang,axis=0);nx=-tang[1];ny=tang[0]
    def params(t):
        width=1+15*math.sin(min(1,t/.56)*math.pi/2)+3*math.sin(t*math.pi)
        return width
    for i,(x,y) in enumerate(zip(X,Y)):
        w=params(us[i]);ellipse(x,y,w,w,'#593e37')
        ellipse(x,y,w-1,w-1,'#bb7857')
    for i in range(2,len(us)-1):
        w=params(us[i]);x,y=X[i],Y[i];nnx,nny=nx[i],ny[i]
        line([(x+nnx*(w-1),y+nny*(w-1)),(x+nnx*(w*.55),y+nny*(w*.55))],'#d4aa77',3.1)
    for i in range(8,len(us)-4,3):
        x,y=X[i],Y[i]; w=params(us[i]);nnx,nny=nx[i],ny[i];vx,vy=tang[:,i]
        for j in [-.69,-.17,.33]:
            ofs=w*j;gap=w*.28
            g=[(x+nnx*(ofs-gap),y+nny*(ofs-gap)),(x+nnx*ofs+vx*3.1,y+nny*ofs+vy*3.1),(x+nnx*(ofs+gap),y+nny*(ofs+gap))]
            line(g,'#835347',.72);line(g[:2],'#e7b97a',.7)
        line([(x+nnx*w*.62,y+nny*w*.62),(x+nnx*w*.94+vx*2,y+nny*w*.94+vy*2)],'#8b6e55',.7)
        if i%6==2 and us[i]>.18:
            ax=x-nnx*(w-.9);ay=y-nny*(w-.9)
            d.polygon([(px(ax-vx*2.4),px(ay-vy*2.4)),(px(ax-nnx*(w*.43)-vx*3),px(ay-nny*(w*.43)-vy*3)),(px(ax+vx*3),px(ay+vy*3))],fill='#e1a168')
    # Crown spines and jaw.
    shape('M 230 176 Q 232 163 222 149 L 236 153 Q 223 141 225 131 L 244 145 Q 238 128 243 119 Q 252 139 263 144 L 278 145 Q 289 151 306 149 L 325 153 L 321 161 L 307 164 L 316 171 L 302 178 Q 290 180 281 178 L 264 188 Q 246 199 228 194 Q 238 187 230 176 Z','#c58359','#513e39',1.6,2.75,-.29)
    shape('M 254 182 Q 272 164 286 165 Q 297 162 319 157 L 306 166 L 314 170 L 302 175 L 281 174 Q 265 188 249 190 Z','#ddb785','#754f40',.85,2.4)
    eye(283,154,3.0)
    path('M 274 151 Q 282 144 289 149 M 292 170 Q 303 170 308 165 M 262 157 Q 250 149 252 137','#76503e',1.2)
    path('M 301 174 C 330 198 345 179 337 170 C 334 166 328 170 333 174','#c39b60',1.2)
    path('M 264 179 C 247 210 225 202 221 213','#c39b60',1.2)
    for x,y,s,f in [(35,346,.9,1),(132,364,.65,1),(326,352,.95,-1)]:foam(x,y,s,f,'#bfcec0','#537675')
    scenery_foreground('#406969','#acbab0',.83)
    finish('serpent')

def surge():
    bg('#407d86','#acc5ad','#e7c993','#336f79','#c9cfab',(231,133,84))
    # A deep curling breaker; inner curls are reverse flowlines.
    shape('M -6 203 C 18 222 36 215 76 178 C 114 145 142 131 176 139 C 205 147 216 169 213 191 Q 209 215 187 217 Q 198 207 195 196 Q 186 205 178 200 Q 186 194 179 184 C 169 173 148 179 141 197 C 126 234 173 277 219 289 C 254 299 292 295 336 280 C 304 335 249 362 172 375 C 97 386 29 357 -7 375 Z','#43808a','#295464',1.8,3.9,.13)
    shape('M -2 209 C 52 238 85 164 142 145 C 179 132 211 151 213 182 Q 212 207 188 214 Q 199 203 195 194 Q 184 203 176 198 Q 189 185 174 179 Q 166 175 152 180 Q 157 169 164 166 Q 145 167 132 178 L 134 170 Q 106 179 78 203 C 46 234 22 241 -2 230 Z','#deceaa','#4e8082',1.0,2.7,-.24)
    for j in range(13):
        x=-7+j*4;y=230+j*8.7
        path(f'M {x} {y} C {90+j*2} {223+j*2} {85+j*1.1} {177+j*2.8} {147-j*.5} {164+j*1.5} Q {129-j*1.25} {186+j*4} {138-j*.7} {203+j*7.2}',mix('#bccead','#32717c',j*.048),1.0)
    for j in range(10):
        path(f'M {137-j*2.1} {207+j*4} C {143-j} {257+j*6} {207+j} {312+j*3.4} {278+j*4} {302+j*2.2}',mix('#c4ccb0','#357785',j*.055),1.05)
    for j in range(104):
        a=r.uniform(-3,-.02);rad=r.uniform(49,82)
        x=157+math.cos(a)*rad;y=196+math.sin(a)*rad
        if y<152 or x<132:ellipse(x,y,r.uniform(.4,1.6),r.uniform(.6,2.1),'#e6d4b0')
    # A suspended triangular spectral splitter edged with cut-crystal facets.
    line([(210,212),(288,223)],'#f3dfab',2)
    for j,c in enumerate(['#ce816d','#d59e71','#d7c18a','#9ebba1','#74b9bd','#9d9bb5']):
        shape(f'M 287 227 L 400 {179+j*10} L 400 {184+j*10} Z',c,None)
    shape('M 270 179 L 314 262 L 239 248 Z','#acc6bb','#e6dfbd',1.7,4.1,-.6)
    shape('M 270 179 L 281 238 L 239 248 Z','#9bb8af','#e6dfbd',1,3.6)
    shape('M 270 179 L 314 262 L 281 238 Z','#90aeb3','#eee0bc',1,3.7,.7)
    shape('M 281 238 L 314 262 L 239 248 Z','#789d9d','#eee0bc',1)
    path('M 227 216 L 277 225 L 293 222','#ffe3a9',2)
    star(270,178,6.4,PALE);star(313,261,3.3,PALE)
    scenery_foreground('#3e797d','#cfceb0',1.1)
    finish('surge')

def beacon():
    bg('#343e50','#93908b','#c4ab85','#384b58','#bcb8a8',(303,110,39))
    # Engraved optical beams in storm mist.
    for j in range(27):
        y=160+j*1.7
        line([(189,189),(-3,y-17)],mix('#dbc291','#868587',.37+j*.013),.8 if j%4 else 1.4)
        line([(190,189),(403,107+j*2.7)],mix('#dac08f','#7a8083',.35+j*.012),.8 if j%4 else 1.3)
    shape('M -3 448 Q 51 419 72 399 L 90 375 L 117 372 L 139 334 L 160 326 L 190 299 L 207 292 L 238 313 L 244 342 L 264 345 L 289 381 L 319 387 L 341 420 L 399 438 L 403 503 L -3 503 Z','#56605e','#38474b',1.5,2.8,-.54)
    for k in range(16):
        x=r.uniform(92,288);y=378+r.uniform(-15,26)
        path(f'M {x} {y} Q {x-13} {y+16} {x-17} {y+37} L {x-28} {y+48}','#a3a18a',.9)
    # Tower tapers inward, with two painted bands and cut-stone gallery.
    shape('M 162 316 L 174 199 L 202 199 L 216 316 L 206 324 L 168 323 Z','#d6c49f','#495153',1.9,3.4,.17)
    shape('M 173 214 L 204 213 L 207 239 L 170 244 Z','#a55f4a','#625448',.9,2.7,.19)
    shape('M 168 269 L 211 265 L 213 287 L 165 292 Z','#af6650','#625448',.9,2.7,.19)
    shape('M 194 202 L 202 200 L 216 316 L 207 321 Z','#928573','#66655b',.65,2.6)
    shape('M 164 201 L 165 195 L 212 195 L 211 201 L 205 205 L 171 205 Z','#9c8e76','#3f4b49',1.28,2.8)
    shape('M 172 194 L 173 176 L 203 176 L 205 194 Z','#e5ba72','#475151',1.3)
    ellipse(188,185,6.3,7.1,'#f8dfa2')
    for x in [174,182,195,202]:line([(x,175),(x+.5,195)],'#525552',1.3)
    shape('M 166 177 L 188 159 L 211 177 L 208 180 L 168 180 Z','#a56850','#464b4e',1.1,2.1)
    line([(188,160),(188,148)],GOLD,1.4);ellipse(188,148,1.6,1.6,GOLD)
    for x in range(165,214,5):line([(x,196),(x,188.5)],'#424f50',.83)
    line([(163,189),(214,189)],'#424f50',.95)
    for x,y in [(185,225),(187,256),(186,282)]:shape(f'M {x-2} {y+4} L {x-2} {y-2} Q {x} {y-6} {x+2} {y-2} L {x+2} {y+4} Z','#574f49','#d8bd82',.65)
    shape('M 181 321 L 182 305 Q 187 294 192 304 L 193 321 Z','#60574c','#a5987c',1)
    # Gull silhouettes and white water around the foot of the rock.
    for x,y,s in [(88,131,5),(110,120,3),(295,208,5),(311,201,3.3)]:
        path(f'M {x-s} {y-1} Q {x-2} {y-3} {x} {y} Q {x+2} {y-3} {x+s} {y-2}','#4b5655',1)
    for x,y,s,f in [(47,416,1,1),(328,409,1.15,-1),(-1,469,1.6,1),(400,472,1.5,-1)]:foam(x,y,s,f,'#c7c6ae','#5a7577')
    finish('beacon')

if __name__=='__main__':
    for i,draw in enumerate((whale,fox,turtle,ray,heron,serpent,surge,beacon)):
        r.seed(718+i)
        draw()
        print(draw.__name__,flush=True)
