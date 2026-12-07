"""Draw the six original QuizHub clue cards. Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import math, random
out=Path(__file__).resolve().parents[1]/'previews/media'
out.mkdir(parents=True,exist_ok=True)
W,H=640,320
def art(seed):
    r=random.Random(seed)
    im=Image.new('RGB',(W,H))
    im.putdata([tuple(int(v+k*math.exp(-((x-320)/260)**2-((y-124)/180)**2)+r.random()*4) for v,k in [(12,30),(15,17),(31,31)]) for y in range(H) for x in range(W)])
    d=ImageDraw.Draw(im)
    d.rounded_rectangle((13,13,626,306),radius=13,outline='#795568',width=2)
    d.rounded_rectangle((22,22,617,297),radius=8,outline='#443145')
    for _ in range(75):
        x=r.randrange(30,610);y=r.randrange(29,286)
        d.point((x,y),fill=r.choice(['#a77b7f','#776079','#bb957f']))
    return im,d
def save(im,key):
    im.save(out/(key+'.webp'),'WEBP',quality=84,method=6)
def line(d,pts,fill,width=3):
    d.line(pts,fill=fill,width=width,joint='curve')
def diamond(d,x,y,r,col):
    d.polygon([(x,y-r),(x+r*.62,y),(x,y+r),(x-r*.62,y)],fill=col)

im,d=art(1)
d.rounded_rectangle((164,56,477,264),radius=14,fill='#fff5e7',outline='#e5c4a0',width=3)
d.ellipse((269,109,371,211),fill='#be3651')
save(im,'paper-disc')

im,d=art(2)
d.ellipse((158,114,482,228),outline='#a9797d',width=10)
d.ellipse((240,70,401,232),fill='#c38f75',outline='#f4bf95',width=3)
for y in range(91,212,14):
    r=math.sqrt(max(0,79**2-(y-151)**2))
    d.arc((320-r,y-11,320+r,y+11),0,180,fill='#805372',width=3)
d.arc((153,113,487,228),0,180,fill='#e8b38f',width=10)
d.arc((145,105,494,238),0,180,fill='#93647d',width=3)
save(im,'planet-rings')

im,d=art(3)
p=[(246,243),(244,221),(262,204),(276,163),(301,139),(264,151),(241,139),(229,120),(268,81),(275,58),(297,79),(337,75),(372,101),(394,132),(399,179),(369,222),(383,245)]
d.polygon(p,fill='#946f7e',outline='#f8c79b',width=3)
d.ellipse((269,104,280,115),fill='#ffd2a7')
d.rounded_rectangle((229,241,401,258),radius=6,fill='#dba98f')
line(d,[(302,85),(343,102),(363,131),(361,173)],'#d39d94',4)
save(im,'carved-token')

im,d=art(4)
d.ellipse((188,93,461,226),fill='#70394c',outline='#f9b37c',width=7)
d.ellipse((202,94,443,206),fill='#dfa466',outline='#fbe0ad',width=4)
d.ellipse((237,119,412,183),fill='#402941',outline='#915375',width=5)
for x,y in [(217,103),(417,109),(447,214),(204,212)]:
    diamond(d,x,y,12,'#ffd3a0')
d.arc((195,99,455,216),10,155,fill='#f19a68',width=5)
save(im,'single-band')

im,d=art(5)
colors=['#da6784','#e8a878','#f2ca85','#988acf','#709a99','#b1709c']
for i,(x,y) in enumerate([(247,75),(278,60),(313,53),(341,65),(371,81),(264,104),(293,95),(325,94),(354,105),(309,119)]):
    line(d,[(x,y+20),(322,215)],'#9e7183',2)
    d.ellipse((x-16,y-20,x+16,y+20),fill=colors[i%6],outline='#ecc2a1')
    d.arc((x-12,y-15,x+5,y+7),157,252,fill='#fff1cf',width=2)
d.rectangle((280,212,365,263),fill='#e8ad82',outline='#facb9d',width=2)
d.polygon([(270,214),(318,180),(375,214)],fill='#9e5270',outline='#f0bd95',width=2)
d.rectangle((313,234,330,262),fill='#734357')
d.rectangle((287,223,302,238),fill='#f4d296')
save(im,'floating-house')

im,d=art(6)
d.ellipse((237,41,401,205),fill='#2e213e',outline='#d69883',width=5)
d.ellipse((248,52,390,194),outline='#7e546c',width=2)
for i in range(12):
    a=2*math.pi*i/12
    cx,cy=319,123
    line(d,[(cx+59*math.sin(a),cy+59*math.cos(a)),(cx+66*math.sin(a),cy+66*math.cos(a))],'#e6b287',2)
line(d,[(319,123),(319,77)],'#ecc394',5);line(d,[(319,123),(347,142)],'#ca8990',5)
d.polygon([(176,237),(216,214),(278,209),(319,174),(391,174),(430,213),(461,223),(464,250),(177,250)],fill='#7d6b97',outline='#dfabc2',width=3)
d.polygon([(307,207),(332,183),(384,183),(411,208)],fill='#302748')
for x in (245,400): d.ellipse((x-20,229,x+20,269),fill='#312338',outline='#d6a5a4',width=3)
save(im,'clock-and-car')

# Cover for the player, with original record grooves and a paper sleeve.
im,d=art(81)
d.rounded_rectangle((123,44,522,277),radius=17,fill='#221c35',outline='#b78086',width=2)
d.rounded_rectangle((132,53,513,270),radius=12,outline='#685273',width=2)
r=random.Random(826)
for _ in range(2250):
    xx=r.randrange(140,506); yy=r.randrange(57,266)
    d.point((xx,yy),fill=r.choice(['#241d37','#2a213f','#312541','#3a2a46']))
d.polygon([(143,246),(315,56),(508,59),(331,268)],fill='#502e55')
d.polygon([(162,266),(357,56),(372,56),(180,266)],fill='#9d576f')
d.polygon([(196,266),(380,56),(401,56),(217,266)],fill='#d68886')
d.polygon([(93,261),(113,247),(113,200),(93,213)],fill='#d49883')
for n in range(3):
    for k in range(7):
        line(d,[(151+15*k,85+9*n),(158+15*k,85+9*n)],'#af7b86',2)
d.ellipse((236,47,479,290),fill='#080a15',outline='#c78f8e',width=3)
for i in range(44,118,4):
    box=(357-i,169-i,357+i,169+i)
    d.ellipse(box,outline=('#28243c' if i%12 else '#504158'),width=1)
    d.arc(box,215+(i%7),253+(i%12),fill='#966876',width=2)
    d.arc(box,47+(i%7),77+(i%6),fill='#654961',width=1)
d.ellipse((320,132,394,206),fill='#d88c86',outline='#fac4a0',width=2)
d.ellipse((330,142,384,196),outline='#a65d72',width=1)
d.ellipse((352,164,362,174),fill='#211831')
for a in (0,1.57,3.14,4.71):
    diamond(d,round(357+23*math.cos(a)),round(169+23*math.sin(a)),4,'#ffe0ae')
for x,y,rr in [(192,113,9),(469,97,5),(219,204,7),(460,223,14),(496,173,8)]:
    diamond(d,x,y,rr,'#efc097')
save(im,'record-sleeve')
