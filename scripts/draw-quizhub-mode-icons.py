"""QuizHub's hand-plotted raster glyphs on a shared 24-unit optical grid."""
import base64
import io
import json
from pathlib import Path
from PIL import Image, ImageDraw

# High-resolution drawing surface for smooth curves, transparent 144 px output.
UNIT = 24
SIZE = 144
S = 18
CUT = (0, 0, 0, 0)

def pt(values):
    return tuple(round(x*S) for x in values)

class Glyph:
    def __init__(self, accent, mid, light):
        self.image = Image.new("RGBA", (UNIT*S, UNIT*S))
        self.draw = ImageDraw.Draw(self.image)
        self.accent, self.mid, self.light = accent, mid, light

    def rect(self, xy, radius, color):
        self.draw.rounded_rectangle(pt(xy), radius=round(radius*S), fill=color)

    def oval(self, xy, color):
        self.draw.ellipse(pt(xy), fill=color)

    def poly(self, xy, color):
        self.draw.polygon([pt(p) for p in xy], fill=color)

    def line(self, xy, width, color):
        self.draw.line([pt(p) for p in xy], fill=color, width=round(width*S), joint='curve')
        for x,y in [xy[0], xy[-1]]:
            r=width/2
            self.oval((x-r,y-r,x+r,y+r),color)

    def export(self):
        sink = io.BytesIO()
        frame = self.image.resize((SIZE,SIZE), Image.Resampling.LANCZOS)
        frame.save(sink, format="PNG", optimize=True)
        return base64.b64encode(sink.getvalue()).decode()

def classic():
    g = Glyph('#88bdff','#5597f3','#d9ebff')
    # Two aligned trivia cards; the back card is deliberately offset, never rotated.
    g.rect((8,3,20,17),2.1,g.mid)
    g.rect((4,7,17,21),2.1,g.accent)
    g.rect((7,10,14,11.5),.75,g.light)
    g.rect((7,13.4,14,14.9),.75,g.light)
    g.rect((7,16.8,11.5,18.3),.75,g.light)
    return g

def duel():
    g = Glyph('#b390ff','#8360d9','#e9dcff')
    # Facing speech bubbles on the same baseline; human and machine are distinct.
    g.rect((2.1,5,11.1,16),2.6,g.accent)
    g.poly([(4.7,14.5),(4.7,19),(8.2,15)],g.accent)
    g.rect((12.9,5,21.9,16),2.6,g.mid)
    g.poly([(15.8,15),(19.3,19),(19.3,14.5)],g.mid)
    g.oval((5.3,9,7.9,11.6),g.light)
    for x in (15.5,18): g.rect((x,9.3,x+1.4,11.4),.6,g.light)
    return g

def survival():
    g = Glyph('#ff8c91','#e85a6a','#fff0e8')
    # Mirrored, broad-shouldered shield; one central heartbeat stroke.
    g.poly([(12,3),(20,6.6),(19.4,13.6),(17.4,17.1),(12,21),(6.6,17.1),(4.6,13.6),(4,6.6)],g.accent)
    g.poly([(12,3),(20,6.6),(19.4,13.6),(17.4,17.1),(12,21)],g.mid)
    g.line([(7.2,12.4),(9.7,12.4),(11,9.3),(13,14.6),(14.3,11.9),(16.7,11.9)],.98,g.light)
    return g

def time_trial():
    g = Glyph('#ffd487','#e4a95c','#fff0c5')
    g.rect((10,2.4,14,5.6),.85,g.mid)
    g.oval((4.1,5.7,19.9,21.5),g.accent)
    g.oval((6.3,7.9,17.7,19.3),'#292845')
    g.line([(12,10.1),(12,13.6),(14.5,13.6)],1.35,g.light)
    return g

def daily():
    g = Glyph('#82ddb8','#55b993','#ddfff0')
    g.rect((4,5.1,20,20.2),2.2,g.accent)
    g.rect((4,5.1,20,10.1),2.2,g.mid)
    for x in (8,16): g.rect((x-1,2.9,x+1,7.6),.85,g.light)
    g.line([(8.6,15.2),(11,17.2),(15.4,12.7)],1.4,'#174439')
    return g

def ai():
    g = Glyph('#91dedf','#56afb9','#e4fffe')
    g.line([(12,4.2),(12,7.2)],1.4,g.mid)
    g.oval((10.4,2.6,13.6,5.8),g.light)
    g.rect((3.2,10.1,20.8,15.8),1.25,g.mid)
    g.rect((4.9,7,19.1,19.3),2.8,g.accent)
    g.rect((7,9,17,15.4),1.6,'#233c4d')
    for x in (9,13.5): g.rect((x,10.7,x+1.5,13.6),.6,g.light)
    g.rect((10.3,17,13.7,17.8),.4,g.mid)
    return g

def player():
    g = Glyph('#ffd0a2','#df9e76','#fff0cc')
    g.oval((7.4,3.8,16.6,13),g.accent)
    g.rect((4,13.7,20,20),3.1,g.mid)
    g.rect((4,17.1,20,20),1.4,g.accent)
    return g

def brand():
    g = Glyph('#c4b5ff','#806ecc','#f0e9ff')
    g.oval((3.5,3.5,19.5,19.5),g.accent)
    g.oval((6.5,6.5,16.5,16.5),CUT)
    g.line([(13.6,13.6),(20.3,20.3)],2.55,g.light)
    return g

out=Path(__file__).parent / "offline-playtest" / "mode-icons.json"
out.write_text(json.dumps({key: fn().export() for key,fn in {
    "classic":classic, "duel":duel, "survival":survival, "time":time_trial,
    "daily":daily, "ai":ai, "player":player, "brand":brand,
}.items()}, separators=(",",":"))+"\n", encoding="utf-8")
