"""Arrange public-domain themes for QuizHub with original synthesized instruments."""
from pathlib import Path
from math import pi
import subprocess
import tempfile
import wave
import numpy as np

ROOT=Path(__file__).resolve().parents[1]/'previews/media'
ROOT.mkdir(parents=True,exist_ok=True)
RATE=24000
TAU=2*pi
SCORES=[
    # Four-measure hooks, in C. Disco-pop, soft synth-pop, and funky electro-pop.
    (116,[64,64,65,67,67,65,64,62,60,60,62,64,64,62,62],[1]*14+[2], [48,55,48,55], [(60,64,67,71),(59,62,65,67),(60,64,67,72),(59,62,65,69)]),
    (102,[60,60,67,67,69,69,67,65,65,64,64,62,62,60],[1]*6+[2]+[1]*6+[2], [48,53,53,55], [(60,64,67,72),(57,60,65,69),(60,65,69,72),(59,62,67,71)]),
    (110,[60,62,64,60,60,62,64,60,64,65,67,76,77,79],[1]*10+[2,1,1,2], [48,45,53,55], [(60,64,67,71),(57,60,64,67),(57,60,65,69),(59,62,65,67)]),
]
def env(t,attack,decay,sustain,release):
    rise=np.minimum(t/attack,1)
    body=sustain+(1-sustain)*np.exp(-t/decay)
    return rise*body*np.clip((t[-1]-t)/release,0,1)

def tick(n):
    return np.arange(n)/RATE

for ix,(bpm,notes,lengths,roots,chords) in enumerate(SCORES):
    rng=np.random.default_rng(42+ix)
    beat=60/bpm
    offset=.24
    mix=np.zeros((round(RATE*(beat*16+1.15)),2))
    def put(signal,when,level=1,pan=0):
        i=round((offset+when*beat)*RATE)
        j=min(len(signal),len(mix)-i)
        if j<=0: return
        mix[i:i+j] += signal[:j,None]*level*np.sqrt(np.array([1-pan,1+pan])/2)
    def tone(midi,length,kind):
        t=tick(round(RATE*length))
        z=TAU*440*2**((midi-69)/12)*t
        if kind=='lead':
            a,b,c=[(.29,.13,.06),(.17,.18,.04),(.38,.08,.08)][ix]
            sig=np.sin(z+.12*np.sin(TAU*4.8*t)) + a*np.sin(2*z)*np.exp(-2*t)+b*np.sin(3*z)*np.exp(-3.8*t)+c*np.sin(5*z)
            return sig*env(t,.013,.21,.56,.11)
        if kind=='pad':
            sig=np.sin(z*.999)+.66*np.sin(z*1.003)+.14*np.sin(2.005*z)
            return sig*env(t,.16,.48,.66,.29)/1.8
        if kind=='pluck':
            return (np.sin(z)+.21*np.sin(2*z)+.12*np.sin(3*z))*env(t,.007,.084,.08,.07)
        return (np.sin(z)+.29*np.sin(2*z)+.09*np.sin(3*z))*env(t,.008,.18,.29,.085)

    def drum(kind):
        t=tick(round(RATE*{'kick':.34,'snare':.21,'hat':.10}[kind]))
        if kind=='kick':
            sweep=49*t+(65*.023)*(1-np.exp(-t/.023))
            return np.sin(TAU*sweep)*np.exp(-t*14)*np.minimum(t/.004,1)
        n=rng.normal(0,1,len(t))
        high=(n-np.r_[n[0],n[:-1]])*.42
        if kind=='snare':
            triplet=np.exp(-np.mod(t,.0125)*155)*np.exp(-t*23)
            return (.67*high*(.65+.35*triplet)+.33*np.sin(TAU*176*t)+.06*np.sin(TAU*305*t))*env(t,.002,.048,.04,.05)
        return high*env(t,.001,.024,.035,.032)

    # Real drum pattern, stereo chords, syncopated bass and arpeggiated accents.
    for bar,(root,chord) in enumerate(zip(roots,chords,strict=True)):
        start=4*bar
        for b in ([0,1,2,3] if ix==0 else [0,1.5,2.5] if ix==1 else [0,.75,2,2.75]):
            put(drum('kick'),start+b,.43)
        for b in (1,3):
            put(drum('snare'),start+b,.28,.05)
        for s in range(8):
            b=s*.5+(.033 if s%2 else 0)
            put(drum('hat'),start+b,.105 if s%2 else .057,(-1 if s%2 else 1)*.38)
        for k,midi in enumerate(chord):
            put(tone(midi,3.98*beat,'pad'),start,.075,[-.62,.35,-.28,.6][k])
        for s in range(8):
            indices=[[0,1,2,1,0,3,2,1],[0,2,1,3,0,2,1,3],[2,0,3,1,2,0,3,1]][ix]
            put(tone(chord[indices[s]]+12,.35*beat,'pluck'),start+s*.5+.24,.058,(-1 if s%2 else 1)*.54)
        for b,interval,duration in [(0,0,.68),(.78,0,.43),(1.5,12,.34),(2,0,.7),(2.78,7,.35),(3.38,0,.51)]:
            put(tone(root-12+interval,duration*beat,'bass'),start+b,.29)
    position=0
    for midi,n in zip(notes,lengths,strict=True):
        lead=tone(midi,min(2,n)*beat*.9,'lead')
        put(lead,position,.36,0)
        put(lead,position+.27,.075,-.56)
        put(lead,position+.53,.047,.55)
        position+=n
    # Short stereo room tails and controlled peak level.
    clean=mix.copy()
    for seconds,gain in ((.043,.093),(.078,.062),(.132,.04)):
        shift=round(seconds*RATE)
        mix[shift:] += clean[:-shift,::-1]*gain
    mix=np.tanh(mix*1.23)
    mix[-int(.4*RATE):] *= np.linspace(1,0,int(.4*RATE))[:,None]
    mix *= .885/np.max(np.abs(mix))
    with tempfile.TemporaryDirectory() as temp:
        path=Path(temp)/'render.wav'
        with wave.open(str(path),'wb') as w:
            w.setparams((2,2,RATE,len(mix),'NONE','not compressed'))
            w.writeframes((mix*32767).astype('<i2').tobytes())
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(path),'-c:a','libmp3lame','-b:a','64k','-map_metadata','-1',str(ROOT/f'clip-{ix+1:02d}.mp3')],check=True)
