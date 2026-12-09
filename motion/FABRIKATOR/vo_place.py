# Cuts the ElevenLabs VO take into phrases and places each on its beat (16 s timeline).
import subprocess, numpy as np, json, sys
SR = 48000
def load(p):
    raw = subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw, np.float32).astype(np.float64)
x = load('sounds/el/vo_a.mp3')
# (source start, source end, place at) — seconds
SEG = [(0.12,0.95,0.25),(1.30,2.60,1.55),(3.00,4.52,4.35),(4.88,5.98,6.75),
       (6.27,7.40,9.20),(7.76,9.24,11.30),(9.62,10.50,13.60),(10.66,11.84,14.60)]
out = np.zeros(int(16*SR))
for a,b,t in SEG:
    s = x[int(a*SR):int(b*SR)].copy(); n=len(s); f=int(0.012*SR)
    s[:f]*=np.linspace(0,1,f); s[-f:]*=np.linspace(1,0,f)
    i=int(t*SR); out[i:i+n]+=s[:len(out)-i]
json.dump([[t, t+(b-a)] for a,b,t in SEG], open('vo_spans.json','w'))
subprocess.run(['ffmpeg','-v','error','-y','-f','f64le','-ar',str(SR),'-ac','1','-i','-','-c:a','pcm_s24le','sounds/el/vo_placed.wav'],input=out.tobytes(),check=True)
print('ok', round(max(b-a for a,b,_ in SEG),2))
