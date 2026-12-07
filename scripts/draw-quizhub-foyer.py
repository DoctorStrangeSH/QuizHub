"""Rebuild the original QuizHub foyer raster. Requires Pillow and NumPy."""
from pathlib import Path
from math import cos, sin, tau
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W,H=960,1160
rng=np.random.default_rng(38)
y,x=np.mgrid[:H,:W]
def light(cx,cy,sx,sy):
    return np.exp(-((x-cx)/sx)**2-((y-cy)/sy)**2)
a,b,c=light(500,460,380,375),light(150,720,250,460),light(800,320,330,530)
fine=rng.normal(0,1.15,(H,W))
im=Image.fromarray(np.uint8(np.clip(np.stack([12+49*a+16*b+29*c+fine,17+33*a+12*b+12*c+fine,28+41*a+34*b+49*c+fine],-1),0,255))).convert("RGBA")
layer=Image.new("RGBA",im.size)
d=ImageDraw.Draw(layer)
def ln(points,col,width=1): d.line(points,fill=col,width=width,joint="curve")
def ellipse(box,stroke,width=1): d.ellipse(box,outline=stroke,width=width)
for rx,ry,angle in [(368,270,-.32),(375,284,-.32),(304,343,.14),(395,235,.24),(412,253,.24)]:
    path=[(478+rx*cos(t)*cos(angle)-ry*sin(t)*sin(angle),489+rx*cos(t)*sin(angle)+ry*sin(t)*cos(angle)) for t in (tau*i/400 for i in range(401))]
    ln(path,(206,156,151,84),1)
for i in range(222):
    xx,yy=rng.integers([36,32],[924,903])
    if rng.random()<.54 and abs(xx-470)<205: continue
    r=rng.choice([.6,1,1.5,2],p=[.44,.32,.20,.04]); color=(241,196,156,int(rng.integers(43,155)))
    d.ellipse((xx-r,yy-r,xx+r,yy+r),fill=color)
for xx,yy,r in [(140,384,13),(825,527,12),(524,162,20),(791,172,8),(244,704,12),(602,682,16),(871,382,7),(333,216,8),(102,581,9)]:
    d.polygon([(xx,yy-r),(xx+r*.23,yy-r*.23),(xx+r*.72,yy),(xx+r*.23,yy+r*.23),(xx,yy+r),(xx-r*.23,yy+r*.23),(xx-r*.72,yy),(xx-r*.23,yy-r*.23)],fill=(244,198,147,229))
im=Image.alpha_composite(im,layer)

def card(kind,where,angle,light_color,dark_color,scale=1):
    w,h=280,360
    face=Image.new("RGBA",(w,h)); p=ImageDraw.Draw(face)
    mask=Image.new("L",(w,h)); ImageDraw.Draw(mask).rounded_rectangle((5,5,w-6,h-6),radius=28,fill=255)
    cy,cx=np.mgrid[:h,:w]; mix=np.clip(1-cy/h*.66-cx/w*.34,0,1)
    pix=np.stack([q+(r-q)*mix+rng.normal(0,1.5,(h,w)) for r,q in zip(light_color,dark_color)],-1)
    face.paste(Image.fromarray(np.uint8(np.clip(pix,0,255))),mask=mask)
    p.rounded_rectangle((5,5,w-6,h-6),radius=28,outline=(177,124,104),width=3)
    p.rounded_rectangle((12,12,w-13,h-13),radius=24,outline=(245,199,151),width=2)
    p.rounded_rectangle((19,19,w-20,h-20),radius=18,outline=(121,93,115),width=2)
    ink=(248,205,158); low=(155,115,130)
    for sx,sy in [(35,35),(244,35),(35,324),(244,324)]:
        p.polygon([(sx,sy-7),(sx+5,sy),(sx,sy+7),(sx-5,sy)],fill=ink)
    for r,col in ((94,low),(87,ink),(76,low)):
        p.ellipse((140-r,176-r,140+r,176+r),outline=col,width=2)
    for i in range(20):
        rad=i*tau/20; ux,uy=cos(rad),sin(rad)
        p.line((140+80*ux,176+80*uy,140+85*ux,176+85*uy),fill=ink,width=2)
    if kind=="book":
        p.polygon([(88,151),(112,142),(139,153),(164,142),(191,150),(191,205),(166,198),(140,214),(116,198),(88,204)],outline=ink,width=4)
        p.line((140,155,140,211),fill=ink,width=4)
        for k in range(3):
            off=9*k
            p.line((100,162+off,113,159+off,129,164+off),fill=low,width=2)
            p.line((151,164+off,167,159+off,180,161+off),fill=low,width=2)
    elif kind=="compass":
        p.polygon([(140,109),(154,161),(207,176),(154,192),(140,244),(125,192),(73,176),(125,161)],outline=ink,width=4)
        p.polygon([(140,118),(151,167),(140,176),(79,176),(131,166)],fill=ink)
        p.polygon([(140,176),(202,176),(151,185),(140,234)],fill=low)
        p.ellipse((131,167,149,185),fill=(34,23,42),outline=ink,width=3)
    else:
        p.arc((111,129,169,182),185,368,fill=ink,width=8)
        p.line([(166,154),(165,162),(156,172),(144,181),(140,194)],fill=ink,width=8,joint="curve")
        p.ellipse((135,208,145,218),fill=ink)
    p.line((77,282,203,282),fill=low,width=2)
    for i in range(3):
        q=127+13*i
        p.polygon([(q,298),(q+4,303),(q,308),(q-4,303)],fill=ink)
    if scale!=1: face=face.resize((round(w*scale),round(h*scale)),Image.Resampling.LANCZOS)
    r=face.rotate(angle,resample=Image.Resampling.BICUBIC,expand=True)
    loc=(where[0]-r.width//2,where[1]-r.height//2)
    shadow=Image.new("L",im.size); shadow.paste(r.getchannel("A"),(loc[0]+5,loc[1]+24)); shadow=shadow.filter(ImageFilter.GaussianBlur(24)).point(lambda n:n*4//5)
    shade=Image.new("RGBA",im.size,(3,4,10,0)); shade.putalpha(shadow)
    im.alpha_composite(shade); im.alpha_composite(r,loc)

card("book",(290,458),26,(87,65,112),(32,34,65),.98)
card("question",(678,432),-28,(119,67,86),(46,27,64),.99)
card("compass",(479,470),-5,(102,66,100),(30,32,63),1.20)
dest=Path(__file__).resolve().parents[1]/"app/assets/art/quizhub-foyer.webp"
im.convert("RGB").save(dest,"WEBP",quality=84,method=6)

# The matching auth emblem: engraved compass inside an ink-and-brass badge.
badge=Image.new("RGBA",(192,192))
p=ImageDraw.Draw(badge)
p.rounded_rectangle((10,12,181,183),radius=38,fill=(16,18,33),outline=(125,92,115),width=2)
p.rounded_rectangle((16,18,175,177),radius=32,outline=(214,161,128),width=2)
p.rounded_rectangle((22,24,169,171),radius=28,fill=(39,30,55),outline=(95,68,99),width=2)
for r,col in ((54,(239,184,145)),(48,(157,118,123)),(38,(91,76,108))):
    p.ellipse((96-r,97-r,96+r,97+r),outline=col,width=2)
p.polygon([(96,51),(106,86),(142,97),(106,108),(96,143),(86,108),(50,97),(86,86)],fill=(81,53,75),outline=(249,209,161),width=3)
p.polygon([(96,54),(103,90),(96,97),(53,97),(89,90)],fill=(252,211,167))
p.ellipse((91,92,101,102),fill=(34,23,42),outline=(255,220,174),width=2)
badge.save(dest.with_name("quizhub-compass.png"),optimize=True)
