# Music (ducked under VO) + VO + the skill-made SFX -> final stereo WAV, about -14 LUFS.
import subprocess, numpy as np, json
SR=48000; N=16*SR
def load(p,ch=2):
    raw=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f64le','-ac',str(ch),'-ar',str(SR),'-'],capture_output=True,check=True).stdout
    a=np.frombuffer(raw,np.float64).reshape(-1,ch); out=np.zeros((N,ch)); n=min(N,len(a)); out[:n]=a[:n]; return out
def db(v): return 10**(v/20)
mus=load('sounds/el/music.mp3'); vo=load('sounds/el/vo_placed.wav',1); sfx=load('out/FABRIKATOR reklam - SFX.wav')
t=np.arange(N)/SR
# music: fade-out over the last 0.6 s, duck -7 dB under each VO phrase (120 ms attack, 300 ms release)
# duck depth per phrase: 7 dB, deeper where the music is busy, so the voice stays about 13 dB clear
vm=vo[:,0]; mm=mus.mean(1)*db(-10); depth=np.zeros(N)
for a,b in json.load(open('vo_spans.json')):
    i,j=int(a*SR),int(b*SR); r=20*np.log10(np.sqrt((vm[i:j]**2).mean()*db(-2))/(np.sqrt((mm[i:j]**2).mean())+1e-9))
    depth[(t>=a-0.08)&(t<=b+0.05)]=max(7,13-r)
k=int(0.3*SR); env=np.convolve(depth,np.ones(k)/k,'same')
g=db(-env)*np.clip((16-t)/0.6,0,1)
vo2=np.repeat(vo,2,1)
mix=mus*db(-10)*g[:,None] + vo2*db(-1) + sfx*db(-5)
peak=np.abs(mix).max(); 
subprocess.run(['ffmpeg','-v','error','-y','-f','f64le','-ar',str(SR),'-ac','2','-i','-','-af','loudnorm=I=-14:TP=-1.5:LRA=11','-ar','48000','-c:a','pcm_s24le','out/FABRIKATOR reklam - final mix.wav'],input=mix.tobytes(),check=True)
print('pre-peak',round(peak,3))
