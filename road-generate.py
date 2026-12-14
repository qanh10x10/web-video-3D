"""Original procedural repeating materials for Ameagari. Run Python 3 with numpy, scipy, Pillow.
No external reference photographs or noise files are needed. All height and roughness data is linear.
"""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import map_coordinates,gaussian_filter,maximum_filter,minimum_filter
D=Path(__file__).resolve().parent/'dist'
r=np.random.default_rng(39518)
def grid(h,w):
 global x,y,H,W
 H,W=h,w
 y,x=np.mgrid[:H,:W].astype('f'); y/=(H);x/=(W)
def n(u,v=None,order=1):
 v=v or u
 z=r.normal(0,1,(v,u)).astype('f')
 return map_coordinates(z,[y*v,x*u],mode='grid-wrap',order=order)
def s(a,b,v):
 q=np.clip((v-a)/(b-a),0,1);return q*q*(3-2*q)
def to01(a):return np.clip(a,0,1)
def stripe(c,w,t=.001):return 1-s(w,w+t,np.abs((c+.5)%1-.5))
def store(name,chs,q=90,lossless=False):
 a=np.dstack(chs) if isinstance(chs,tuple) else chs
 im=Image.fromarray(np.uint8(np.rint(255*to01(a))))
 im.save(D/('road-'+name+'.webp'),quality=q,method=5,lossless=lossless)
def mat(name,c,h,rough,moss=.0,rust=.0):
  store(name,(c*(1-.29*moss+.12*rust),c*(1-.15*moss-.12*rust),c*(1-.37*moss-.28*rust)),89)
  store(name+'-surface',(h,rough,h),89)
grid(512,512)
grain=n(512)
micro=n(158)
macro=n(6)
dust=.017*grain+.021*micro+.014*n(40)+.019*n(20)+.034*macro
streak=np.clip(n(96,4)*.42+n(43,3)*.42+n(158,2)*.13-.29,0,1)
grime=s(.26,1.2,.45*n(13,5)+.27*n(81,4)+.28*macro+.08*grain)
moss=s(.65,1.2,.44*n(16,10)+.38*macro+.18*micro+.10*grain)
pits=s(1.6,2.1,grain+.33*micro)
h=.5+.073*grain+.063*micro+.05*n(90)+.045*n(22)+.072*macro-.14*pits
mat('mortar',.919+dust-.147*streak-.062*grime-.055*pits,h,.85+.05*micro+.08*grain-.09*grime,.26*moss)
mat('concrete',.892+1.31*dust-.096*streak-.121*grime-.09*pits,.8*h+.12+.078*micro,.808+.061*micro+.046*grain-.076*grime,.47*moss)
# Vertically sawn cedar. Grain wanders around each broad knot. Moss takes hold mostly in joints.
knot=.013*n(4,4,3)+.0024*n(9,15,3)
u=x+knot
rings=.025*np.sin(2*np.pi*(83*u+1.05*n(7,6,3)))+.016*np.sin(2*np.pi*(202*u+.58*n(15,7,3)))
g=.033*n(138,8)+.023*n(244,11)+.018*n(32,4)+rings
seam=stripe(11*x+.0018*micro,.016,.017)
mat('wood',.906+.64*dust+g-.136*grime-.195*seam-.047*streak,.56+.077*grain+.59*g-.29*seam,.833+.035*grain-.045*seam,.68*moss+.17*seam)
# Ordinary offset 39 x 19cm concrete block with rounded, slightly green joints.
u=x*4+np.floor(y*8)*.5+.002*grain+.006*micro
v=y*8+.005*grain+.004*micro
seam=np.maximum(stripe(u,.006,.021),stripe(v,.013,.024))
bevel=np.maximum(stripe(u,.018,.019),stripe(v,.029,.029))
blockhash=r.uniform(-1,1,(8,4)).astype('f')[np.minimum(np.floor(y*8).astype(int),7),np.floor(u).astype(int)%4]
mat('block',.907+1.15*dust+.042*blockhash-.17*seam-.092*streak-.076*grime-.061*pits,h*.62+.26-.255*seam-.12*bevel,.825+.07*grain-.115*grime,.77*moss+.23*bevel)
# Rounded vertical tile ribs with horizontal overlapping course reveal.
u=x*8;v=y*8
cv=.5+.5*np.cos(2*np.pi*u)
rib=cv**2.7
lip=stripe(v,.014,.043)
thick=.15*np.power(v%1,.62)
tilehash=r.uniform(-1,1,(8,8)).astype('f')[v.astype(int),u.astype(int)]
mat('tile',.816+.094*rib+.047*tilehash+.5*dust-.21*lip-.048*grime,.18+.47*rib+thick-.12*lip+.028*grain,.545+.044*grain+.06*tilehash-.12*lip,.25*moss)
rust=s(.47,1.07,.37*grime+.27*macro+.16*grain+.36*streak)
mat('metal',.918+dust*.81-.11*streak-.12*rust,.46+.06*grain+.039*micro+.12*rust,.498+.041*grain+.29*rust,.1*moss,.86*rust)
print('materials ready',flush=True)

# Aggregate albedo. Texel size at road centre 4.75 mm.
grid(2048,1024)
fine=n(1024,2048); med=n(488,976);big=n(150,300)
mid=n(40,80); macro=n(10,20)
grain=fine*.069+med*.105+big*.035+mid*.034+macro*.026
flecks=s(.78,1.57,med+.37*fine)
pits=s(1.50,2.25,.8*fine-.4*med)
grain+=.051*flecks-.052*pits
# Hairline fatigue fractures. Draw once, duplicate across periodic seams.
cr=Image.new('L',(W,H));p=ImageDraw.Draw(cr)
def crack(x0,y0,theta,count,width,factor=1):
 pts=[(x0,y0)]
 for j in range(count):
  theta+=r.uniform(-.43,.43)
  d=r.uniform(2,9)*factor
  x0+=d*np.cos(theta)+r.normal(0,.91);y0+=d*np.sin(theta)+r.normal(0,.91)
  pts.append((x0,y0))
  if factor==1 and r.random()<.031:crack(x0,y0,theta+r.choice([-1,1])*r.uniform(.51,1.04),r.integers(4,21),1,.6)
 for k in (-W,0,W):
  for l in (-H,0,H):p.line([(int(X+k),int(Y+l)) for X,Y in pts],fill=int(r.integers(127,252)),width=width,joint='curve')
for t in range(13):crack(r.uniform(0,W),r.uniform(0,H),r.uniform(0,2*np.pi),r.integers(21,86),int(r.choice([1,1,2,2,3])))
c=np.array(cr,dtype='f')/255
dark=gaussian_filter(c,.65,mode='wrap')*.78+gaussian_filter(c,2.8,mode='wrap')*.75
a=.795+grain-dark*.48
store('bitumen',(a*1.002,a,a*.983),91)
store('aggregate',(.49+grain*.73+.061*flecks-.048*pits-.34*dark,.54+grain*1.1,.53+grain),92)
print('aggregate ready',flush=True)
# Complete nonrepeating wetness field. X from left to right, row zero (top) z=-121.
grid(4096,512)
z=(y*133.-121.)
X=(x-.5)*4.88
macro=n(3,62,3); middle=n(9,126); fine=n(61,850)
mask=.38*macro+.17*middle+.083*n(23,370)+.075*fine+.053*n(114,1792)
# A rain-washed central strip, drying tyre paths, and standing water near concrete drains.
edge=s(1.77,2.45,np.abs(X))
tracks=np.exp(-((np.abs(X+.13*np.sin(z*.46))-.81)/.34)**2)
m=.45+.33*edge-.22*tracks+.15*np.cos(.32*z+1.4*X)+mask
for ax,az,sx,sz,A in [(-.45,.3,.98,1.7,.51),(1.37,-1.4,.77,1.12,.78),(.03,-3.7,1.1,2.20,.43),(-1.63,-6.9,.76,2.21,.48),(1.12,-9.,1.51,1.60,.62),(.38,-14.33,1.02,2.1,.37),(-.94,-19.,.74,2.5,.63),(.58,-94,1.31,3.,.58)]:
 m+=A*np.exp(-((X-ax)/sx)**2-((z-az)/sz)**2)
wet=to01(.255+.64*m)
patch=.031*n(5,81)+.031*n(21,191)
seam=np.zeros((H,W),'f')
for _ in range(23):
 width=r.uniform(.25,1.11); length=r.uniform(.61,2.62)
 cx=r.uniform(-1.55,1.55);cz=r.uniform(-120.,10.)
 if _==0:cx=1.13;cz=-.2
 j0=max(0,int((cz+121-length-.1)/133*H));j1=min(H,int((cz+121+length+.1)/133*H+1))
 sl=slice(j0,j1)
 q=np.maximum(abs(X[sl]-cx)-width,abs(z[sl]-cz)-length)+fine[sl]*.011
 patch[sl]+=s(.013,-.018,q)*r.uniform(-.135,.1)
 seam[sl]=np.maximum(seam[sl],s(.032,.002,np.abs(q)))
# Smooth R/G/B fields. The channels vary at similar scales to avoid chroma bleeding.
P=np.dstack([wet,.64+patch-seam*.23-edge*.115,edge*.59+.066*fine+.25+.11*middle])
store('wetness',P,92)
print('wet field ready',flush=True)
# Single worn vertical Japanese road warning at a bend. Rasterized from a local OFL font,
# not from a browser fallback; the game runs without installed Japanese fonts.
from PIL import ImageFont
grid(1024,512)
mask=Image.new('L',(W,H)); painter=ImageDraw.Draw(mask)
face=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',231)
painter.rectangle((12,18,W-12,53),fill=255)
for j,ch in enumerate('止まれ'):
 tile=Image.new('L',(256,256));d=ImageDraw.Draw(tile)
 bb=d.textbbox((0,0),ch,font=face,stroke_width=3)
 d.text(((256-bb[2]-bb[0])/2,(256-bb[3]-bb[1])/2),ch,font=face,stroke_width=3,fill=255,stroke_fill=255)
 mask.paste(tile.resize((170,284),Image.Resampling.LANCZOS),(171,106+j*295))
fine=n(512,1024)
wear=n(45,90)*.19+n(154,308)*.11+fine*.11+n(7,16)*.09
alpha=np.uint8(np.rint(np.asarray(mask,dtype='f')*to01(.73+wear*.64)*s(-.36,-.2,wear)))
buf=np.uint8(np.rint(to01(.89+.05*fine+.062*n(64,128))*255))
decal=Image.fromarray(np.dstack((buf,np.uint8(buf*.965),np.uint8(buf*.905),alpha)))
decal.save(D/'road-marking.webp',quality=85,method=5)
