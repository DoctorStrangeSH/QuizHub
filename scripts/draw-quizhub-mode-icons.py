"""Original QuizHub cabinet badges, drawn from explicit shapes and palette."""
import base64, io, json
from pathlib import Path
from PIL import Image, ImageDraw

S = 3
class Badge:
    def __init__(self, tint, pale, shadow):
        self.im = Image.new("RGBA", (144*S, 144*S))
        self.d = ImageDraw.Draw(self.im)
        self.tint, self.pale, self.shadow = tint, pale, shadow
        self.poly([(72,3),(121,16),(138,41),(138,104),(113,132),(72,141),(29,132),(6,105),(6,41),(23,16)], "#060a15")
        self.poly([(72,7),(119,20),(134,43),(134,102),(111,128),(72,136),(32,128),(10,102),(10,43),(25,20)], tint)
        self.poly([(72,10),(117,23),(130,45),(130,100),(109,124),(72,133),(34,124),(14,100),(14,45),(27,23)], "#10172a")
        self.poly([(14,65),(32,29),(72,17),(114,29),(130,62),(130,94),(105,121),(72,129),(40,120),(14,96)], shadow)
        for y in range(34, 115, 8):
            for x in range(22, 126, 8):
                if (x-72)**2+(y-74)**2 < 2300:
                    self.ellipse((x,y,x+1,y+1), "#56627a")
        self.line([(30,105),(54,120),(91,120),(114,106)], tint, 1)
        for x,y in [(25,48),(119,48),(25,98),(119,98)]:
            self.ellipse((x-2,y-2,x+2,y+2), pale)
    def xy(self, p): return [(round(x*S),round(y*S)) for x,y in p]
    def rect(self,b,c,r=0):
        k=tuple(round(x*S) for x in b)
        self.d.rounded_rectangle(k, radius=r*S, fill=c) if r else self.d.rectangle(k,fill=c)
    def ellipse(self,b,c):
        self.d.ellipse(tuple(round(x*S) for x in b), fill=c)
    def poly(self,p,c): self.d.polygon(self.xy(p),fill=c)
    def line(self,p,c,w):
        self.d.line(self.xy(p),fill=c,width=w*S,joint="curve")
    def star(self,x,y,r,c):
        self.poly([(x,y-r),(x+2,y-2),(x+r,y),(x+2,y+2),(x,y+r),(x-2,y+2),(x-r,y),(x-2,y-2)],c)
    def export(self):
        sink=io.BytesIO()
        self.im.resize((144,144),Image.Resampling.LANCZOS).quantize(colors=160,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).save(sink,format='PNG',optimize=True)
        return base64.b64encode(sink.getvalue()).decode()

def classic():
    b=Badge("#79d3ff","#dff7ff","#172944")
    b.poly([(28,49),(52,38),(91,40),(117,50),(115,103),(92,96),(73,105),(52,98),(29,104)],"#090f20")
    b.poly([(32,50),(47,44),(58,45),(72,52),(86,45),(101,44),(112,50),(112,96),(98,92),(85,94),(72,100),(58,94),(46,93),(32,96)],"#72a7db")
    b.poly([(32,48),(49,42),(62,44),(70,49),(70,95),(55,89),(46,89),(32,94)],"#e5f5ff")
    b.poly([(74,49),(88,43),(101,42),(112,48),(112,94),(99,89),(89,90),(74,95)],"#a5d9fa")
    for y in (58,66,74,82):
        b.line([(39,y),(53,y-2),(63,y+1)],"#5b83b0",2)
    b.star(93,67,13,"#224971"); b.star(94,66,8,"#f8eab9")
    b.line([(88,83),(98,83)],"#5b83b0",2); b.star(42,31,5,"#dbf5ff")
    return b

def duel():
    b=Badge("#d898ff","#f8e5ff","#33204a")
    b.poly([(30,57),(36,49),(60,48),(66,54),(66,95),(60,102),(37,102),(30,95)],"#0d1226")
    b.rect((35,53,64,96),"#f9bd74",6)
    b.rect((38,57,61,83),"#442e40",4)
    b.line([(42,73),(46,68),(52,68),(57,73)],"#ffe7a6",3)
    b.line([(45,91),(54,91)],"#fff1bb",3)
    b.line([(95,45),(95,35)],"#a9f3ff",3); b.ellipse((91,31,99,39),"#edfcff")
    b.rect((79,45,117,86),"#12152a",7)
    b.rect((82,48,114,83),"#8cddff",6)
    b.rect((87,53,109,74),"#21324d",5)
    b.rect((90,58,95,65),"#e5fff7",2); b.rect((101,58,106,65),"#e5fff7",2)
    b.line([(92,79),(104,79)],"#3a6690",2)
    b.poly([(76,65),(67,79),(74,79),(68,95),(84,77),(77,77),(84,65)],"#f9e583")
    b.star(43,38,5,"#ffe4b2"); b.star(103,97,5,"#cbf3ff")
    return b

def survival():
    b=Badge("#ff826e","#ffe3ae","#46202e")
    b.poly([(72,35),(108,48),(104,81),(91,101),(72,110),(53,101),(40,81),(36,48)],"#47192a")
    b.poly([(72,39),(103,50),(99,79),(87,96),(72,103),(57,96),(45,79),(41,50)],"#ff9a82")
    b.poly([(72,45),(97,53),(94,77),(84,92),(72,98),(59,92),(49,77),(47,53)],"#632c42")
    b.poly([(73,52),(68,67),(61,63),(55,78),(62,88),(73,92),(84,87),(89,77),(81,66),(79,74)],"#ff9970")
    b.poly([(73,70),(70,79),(65,76),(63,84),(72,90),(80,85),(78,78)],"#ffebb0")
    b.star(103,38,5,"#ffe4ab"); b.star(40,91,5,"#ffe4ab")
    return b

def time_trial():
    b=Badge("#f5d276","#fff1b3","#413026")
    for x1,x2,y in [(28,51,58),(22,49,71),(27,48,84)]:
        b.line([(x1,y),(x2,y)],"#eed089",4)
    b.rect((66,32,84,45),"#df9f52",3); b.rect((65,30,85,36),"#fff0a7",2)
    b.line([(93,47),(102,40)],"#ffd27a",6)
    b.ellipse((43,42,110,109),"#7e5142"); b.ellipse((46,42,108,103),"#ffda79")
    b.ellipse((52,48,102,97),"#272538"); b.ellipse((57,53,98,93),"#453842")
    for x,y in [(76,55),(55,73),(98,73),(76,93)]: b.ellipse((x-2,y-2,x+2,y+2),"#fff0a7")
    b.line([(76,75),(87,59)],"#fff0a7",4); b.ellipse((73,72,80,79),"#fff0a7")
    b.star(110,46,5,"#fff8c4")
    return b

def daily():
    b=Badge("#86e2bd","#e6fff2","#1e3d3f")
    b.rect((39,42,105,101),"#061e26",8)
    b.rect((39,38,105,95),"#b9efd2",8)
    b.rect((41,40,103,54),"#58a797",5)
    b.rect((52,32,59,46),"#e4ffec",3); b.rect((85,32,92,46),"#e4ffec",3)
    for y in (62,72,82):
        for x in (51,61,71,81,91):
            b.rect((x-2,y-2,x+2,y+2),"#62988d",1)
    b.ellipse((72,66,104,97),"#1c534d"); b.star(88,80,12,"#fff3ad"); b.star(88,80,6,"#fffbd8")
    b.star(112,43,6,"#edfff6"); b.star(32,93,5,"#d1fff1")
    return b

def ai():
    b=Badge("#90f1fc","#e7fcff","#183548")
    b.line([(72,34),(72,46)],"#90f1fc",4)
    b.ellipse((66,27,78,39),"#e7fcff")
    b.rect((35,57,109,91),"#6598be",5)
    b.rect((39,45,105,101),"#16304b",11)
    b.rect((43,46,101,96),"#9adef5",10)
    b.rect((49,53,95,84),"#21324d",8)
    b.rect((55,61,65,70),"#e8fff7",3); b.rect((80,61,90,70),"#e8fff7",3)
    b.line([(63,90),(83,90)],"#376c9c",3)
    b.star(108,43,6,"#d4faff"); return b

def player():
    b=Badge("#ffc887","#fff0bb","#412d3f")
    b.poly([(43,99),(47,85),(58,79),(86,79),(98,85),(101,99),(72,109)],"#1f2137")
    b.poly([(49,99),(52,87),(63,82),(81,82),(92,87),(95,99),(72,104)],"#e8a56e")
    b.ellipse((47,42,97,87),"#342840")
    b.ellipse((51,41,93,83),"#f9c48a")
    b.rect((50,55,94,69),"#574760",4)
    b.line([(57,62),(68,62)],"#ffecad",2); b.line([(76,62),(87,62)],"#ffecad",2)
    b.star(102,80,5,"#ffdca9"); return b

def brand():
    b=Badge("#9b9eff","#eff1ff","#28234e")
    b.ellipse((35,32,108,105),"#a7acff")
    b.ellipse((46,42,97,94),"#342c60")
    b.ellipse((51,47,92,89),"#232044")
    b.line([(82,82),(111,104)],"#a7acff",10)
    b.line([(88,89),(106,103)],"#e5d7ff",3)
    b.star(71,68,15,"#ffe8a6")
    b.star(71,68,8,"#fff9d7")
    return b

out=Path(__file__).parent / "offline-playtest" / "mode-icons.json"
out.write_text(json.dumps({key: fn().export() for key,fn in {
    "classic":classic, "duel":duel, "survival":survival, "time":time_trial, "daily":daily, "ai":ai, "player":player, "brand":brand
}.items()}, separators=(",",":"))+"\n", encoding="utf-8")
