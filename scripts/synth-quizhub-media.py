"""Render three public-domain tunes from note sequences; no sampled recordings."""
from pathlib import Path
from math import sin, exp, pi
import struct
import subprocess
import tempfile
import wave

ROOT=Path(__file__).resolve().parents[1]/'previews/media'
ROOT.mkdir(parents=True,exist_ok=True)
RATE=16000
SCORES=[
    ([64,64,65,67,67,65,64,62,60,60,62,64,64,62,62],[1]*14+[2]),
    ([60,60,67,67,69,69,67,65,65,64,64,62,62,60],[1]*6+[2]+[1]*6+[2]),
    ([60,62,64,60,60,62,64,60,64,65,67,64,65,67],[1]*10+[2,1,1,2]),
]
for idx,(notes,durations) in enumerate(SCORES,1):
    samples=[0]*int(RATE*.12)
    for midi,beats in zip(notes,durations,strict=True):
        n=int(RATE*.34*beats)
        f=440*2**((midi-69)/12)
        for i in range(n):
            t=i/RATE
            volume=min(1,t/.011,(n-i)/RATE/.045)*exp(-t*3)
            wave_value=sum(w*sin(2*pi*f*h*t) for h,w in ((1,1),(2,.26),(3,.09)))
            samples.append(round(wave_value*volume*7200))
    samples.extend([0]*int(RATE*.15))
    with tempfile.TemporaryDirectory() as temp:
        path=Path(temp)/'render.wav'
        with wave.open(str(path),'wb') as w:
            w.setparams((1,2,RATE,len(samples),'NONE','not compressed'))
            w.writeframes(struct.pack(f'<{len(samples)}h',*samples))
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(path),'-c:a','libmp3lame','-b:a','32k','-map_metadata','-1',str(ROOT/f'clip-{idx:02d}.mp3')],check=True)
