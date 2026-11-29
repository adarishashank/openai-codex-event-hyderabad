"""Generate a short 4:5 LinkedIn teaser from a dedicated public narration script.

Uses the same Indian English voice and the existing local Whisper checkpoint.
No imported sessions are needed. The sound bed is original procedural synthesis.
"""
import argparse, asyncio, hashlib, html, json, math, re, shutil, subprocess, wave, zipfile
from pathlib import Path
from difflib import SequenceMatcher
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg

ROOT=Path(__file__).resolve().parent
SCENES=json.loads((ROOT/'linkedin-scenes.json').read_text())
VOICE='en-IN-NeerjaExpressiveNeural'; RATE='+18%'
FFMPEG=imageio_ffmpeg.get_ffmpeg_exe()
W,H,FPS,SR=1080,1350,30,48000
BG='#08121f';INK='#f2f7ff';MINT='#59edc7';MUTED='#a7bdd3';AMBER='#ffbf81';RED='#ff7f86';PANEL='#142337'
FONTROOT=Path('/System/Library/Fonts/Supplemental');FONTS={}

def font(size,bold=False,mono=False):
    key=(size,bold,mono)
    if key not in FONTS:FONTS[key]=ImageFont.truetype(str(FONTROOT/('Courier New Bold.ttf' if mono else 'Arial Bold.ttf' if bold else 'Arial.ttf')),size)
    return FONTS[key]

def text(d,xy,s,size=40,color=INK,bold=False,width=890,center=False,mono=False):
    f=font(size,bold,mono);lines=[]
    for paragraph in s.split('\n'):
        line=''
        for word in paragraph.split():
            candidate=(line+' '+word).strip()
            if d.textlength(candidate,font=f)>width and line:lines.append(line);line=word
            else:line=candidate
        lines.append(line)
    for j,line in enumerate(lines):
        x=(W-d.textlength(line,font=f))/2 if center else xy[0]
        d.text((x,xy[1]+j*(size+12)),line,font=f,fill=color)
    return len(lines)*(size+12)

def rr(d,box,fill=PANEL,outline=None,r=26,width=2):d.rounded_rectangle(box,radius=r,fill=fill,outline=outline,width=width)
def clamp(v):return max(0,min(1,v))
def ease(v):return 1-(1-clamp(v))**3
def save(path,data):path.write_text(json.dumps(data,indent=2,ensure_ascii=False))

def pcm(path,rate=SR):
    raw=subprocess.check_output([FFMPEG,'-v','error','-i',str(path),'-f','f32le','-ac','1','-ar',str(rate),'-'])
    return np.frombuffer(raw,dtype=np.float32).copy()

def wav(path,data):
    data=np.clip(data,-.999,.999)
    with wave.open(str(path),'wb') as f:f.setnchannels(1);f.setsampwidth(2);f.setframerate(SR);f.writeframes((data*32767).astype(np.int16).tobytes())

async def audio(out):
    import edge_tts
    for i,s in enumerate(SCENES):
        path=out/'audio'/f'{i+1:02d}.mp3';key=hashlib.sha256((VOICE+RATE+s['narration']).encode()).hexdigest();stamp=path.with_suffix('.sha256')
        if not path.exists() or not stamp.exists() or stamp.read_text()!=key:
            await edge_tts.Communicate(s['narration'],VOICE,rate=RATE).save(str(path));stamp.write_text(key)
        print('Narration',i+1,'ready',flush=True)
    pieces=[];timeline=[];position=0
    for i,s in enumerate(SCENES):
        data=pcm(out/'audio'/f'{i+1:02d}.mp3');lead=.16;tail=.42 if i<len(SCENES)-1 else 1.6
        duration=lead+len(data)/SR+tail
        timeline.append({**s,'start':position,'end':position+duration,'speech_start':position+lead,'speech_duration':len(data)/SR,'duration':duration})
        pieces.extend([np.zeros(round(lead*SR)),data,np.zeros(round(tail*SR))]);position+=duration
    speech=np.concatenate(pieces);wav(out/'audio'/'voice-raw.wav',speech)
    subprocess.run([FFMPEG,'-y','-v','error','-i',str(out/'audio'/'voice-raw.wav'),'-af','loudnorm=I=-16:TP=-2:LRA=7','-ar',str(SR),str(out/'Loop-Radar-LinkedIn-Voice.wav')],check=True)
    speech=pcm(out/'Loop-Radar-LinkedIn-Voice.wav');bed=np.zeros(len(speech),dtype=np.float64)
    # An original quiet A-minor pulse, with no third-party music or samples.
    beat=60/108;notes=[220,329.6276,261.6256,391.9954,220,329.6276,261.6256,440]
    def add(at,sound):
        start=round(at*SR);end=min(len(bed),start+len(sound))
        if 0<=start<end:bed[start:end]+=sound[:end-start]
    for k in range(math.ceil(position/beat)):
        t=np.arange(round(.37*SR))/SR;freq=notes[k%len(notes)]
        pluck=(np.sin(2*np.pi*freq*t)+.22*np.sin(4*np.pi*freq*t))*np.exp(-t*12)*(1-np.exp(-t*150))*.027
        add(k*beat,pluck)
        if k%2==0:
            t=np.arange(round(.18*SR))/SR;kick=np.sin(2*np.pi*(55*t+1.5*(1-np.exp(-t*35))))*np.exp(-t*28)*.018
            add(k*beat,kick)
    # Gentle cues punctuate the introduction and chapter changes.
    for i,s in enumerate(timeline):
        t=np.arange(round(.12*SR))/SR
        cue=np.sin(2*np.pi*(660 if i else 330)*t)*np.exp(-t*35)*.022
        add(s['start'],cue)
    fade=np.minimum(np.arange(len(bed))/SR/1.1,(len(bed)-np.arange(len(bed)))/SR/1.5);bed*=np.clip(fade,0,1)
    wav(out/'audio'/'mix.wav',speech+bed)
    subprocess.run([FFMPEG,'-y','-v','error','-i',str(out/'audio'/'mix.wav'),'-af','loudnorm=I=-16:TP=-1.5:LRA=8','-ar',str(SR),str(out/'Loop-Radar-LinkedIn-Audio.wav')],check=True)
    save(out/'timeline.json',timeline);print('Duration:',round(position,3),'seconds',flush=True)

def captions(out,models):
    import whisper,torch
    torch.set_num_threads(4);modelpath=models/'whisper-base.en.pt'
    assert hashlib.sha256(modelpath.read_bytes()).hexdigest()=='25a8566e1d0c1e2231d1c762132cd20e0f96a85d16145c3a00adf5d1ac670ead'
    model=whisper.load_model(str(modelpath),device='cpu');timeline=json.loads((out/'timeline.json').read_text());cues=[];qa=[]
    for i,s in enumerate(timeline):
        sound=out/'audio'/f'{i+1:02d}.mp3';fingerprint=hashlib.sha256(sound.read_bytes()).hexdigest();cache=out/'qa'/f'whisper-{i+1}.json'
        result=json.loads(cache.read_text()) if cache.exists() else None
        if result is None or result.get('_audio_sha256')!=fingerprint:
            result=model.transcribe(pcm(sound,16000),language='en',fp16=False,word_timestamps=True,condition_on_previous_text=False,verbose=False,initial_prompt='Loop Radar. Entire. Codex. API key.')
            result['_audio_sha256']=fingerprint;save(cache,result)
        words=[w for seg in result['segments'] for w in seg.get('words',[])];script=s['narration'].split();norm=lambda w:re.sub('[^a-z0-9]','',w.lower())
        sm=SequenceMatcher(None,[norm(w) for w in script],[norm(w['word']) for w in words],autojunk=False);anchors={}
        for block in sm.get_matching_blocks():
            for k in range(block.size):anchors[block.a+k]=words[block.b+k]['start']
        keys=sorted(anchors);assert keys
        times=np.interp(np.arange(len(script)),[-1]+keys+[len(script)],[0]+[anchors[k] for k in keys]+[s['speech_duration']])
        start=0
        while start<len(script):
            end=start+1
            while end<len(script) and end-start<7 and len(' '.join(script[start:end+1]))<=43:end+=1
            st=float(times[start])+s['speech_start'];en=(float(times[end]) if end<len(script) else s['speech_duration'])+s['speech_start']
            cues.append({'start':st,'end':max(st+.15,en),'text':' '.join(script[start:end]),'scene':i});start=end
        qa.append({'scene':i+1,'anchors':len(anchors),'script_words':len(script)});print('Captions',i+1,'aligned',flush=True)
    save(out/'captions.json',cues);save(out/'qa'/'caption-alignment.json',qa)
    def stamp(t):
        ms=round(t*1000);sec,ms=divmod(ms,1000);m,sec=divmod(sec,60);h,m=divmod(m,60);return f'{h:02d}:{m:02d}:{sec:02d},{ms:03d}'
    (out/'Loop-Radar-LinkedIn-Captions.srt').write_text('\n\n'.join(f'{i+1}\n{stamp(c["start"])} --> {stamp(c["end"])}\n{c["text"]}' for i,c in enumerate(cues))+'\n')

def base():
    im=Image.new('RGB',(W,H),BG);d=ImageDraw.Draw(im)
    for x in range(0,W,60):d.line((x,0,x,H),fill='#102030')
    for y in range(0,H,60):d.line((0,y,W,y),fill='#102030')
    d.ellipse((91,89,129,127),outline=MINT,width=3);d.line((110,108,126,94),fill=MINT,width=3)
    text(d,(151,86),'LOOP RADAR',30,bold=True)
    return im

def arrow(d,x,y,size=18,color=MINT):
    d.line((x,y,x,y+size*2),fill=color,width=3);d.line((x-size/2,y+size*1.5,x,y+size*2,x+size/2,y+size*1.5),fill=color,width=3)

def scene_frame(s,i,t,now):
    im=base();d=ImageDraw.Draw(im);kind=s['kind']
    if kind=='hook':
        text(d,(90,208),'Same command.',76,bold=True)
        if t>.45:text(d,(90,306),'Same error.',76,bold=True)
        if t>1.0:
            y=407+int((1-ease((t-1)/.4))*45);text(d,(90,y),'Again?',112,color=RED,bold=True)
        for j in range(3):
            show=ease((t-.25-j*.5)/.35);x=90+int((1-show)*180);y=640+j*113
            if show>0:
                rr(d,(x,y,x+900,y+92),outline='#5c3340')
                text(d,(x+25,y+27),'npm test',29,mono=True);text(d,(x+697,y+24),'FAILED',29,color=RED,bold=True)
        text(d,(90,1035),'A familiar coding loop.',27,color=MUTED)
    elif kind=='flow':
        text(d,(90,210),'Meet',55,color=MUTED,bold=True);text(d,(90,284),'Loop Radar.',96,color=MINT,bold=True)
        labels=[('ENTIRE','Saved coding history'),('EXPORT','Bring the session file'),('LOOP RADAR','Spot repeated failures')]
        for j,(head,body) in enumerate(labels):
            yy=480+j*185+int((1-ease((t-j*.3)/.5))*30)
            rr(d,(90,yy,990,yy+145),outline=MINT if j==2 else '#2b4259')
            text(d,(120,yy+20),head,24,color=MINT,bold=True);text(d,(120,yy+67),body,38,bold=True)
            if j<2:arrow(d,540,yy+150,13)
        text(d,(90,1058),'Current flow: import an exported file.',24,color=MUTED)
    elif kind=='timeline':
        text(d,(90,212),s['title'],72,bold=True);text(d,(90,320),'From repetition to evidence.',34,color=MUTED)
        rr(d,(90,435,990,1005),outline='#294456')
        text(d,(123,474),'npm test -- checkout',33,mono=True)
        yy=635;d.line((175,yy,905,yy),fill='#3a4e64',width=5)
        for j in range(5):
            xx=175+j*182;visible=t>(j*.65+.3);color=MINT if j==4 else RED
            if visible:d.ellipse((xx-20,yy-20,xx+20,yy+20),fill=color)
            else:d.ellipse((xx-16,yy-16,xx+16,yy+16),outline='#4a5c73',width=2)
            text(d,(xx-29,yy+40),'PASS' if j==4 else 'FAIL',22,color=color,bold=True)
        for j,caption in enumerate(['Inspect the error','Check each attempt','Export a review note']):
            if t>j*.6+.3:
                d.ellipse((128,795+j*59,138,805+j*59),fill=MINT);text(d,(158,781+j*59),caption,32)
        text(d,(90,1058),'Synthetic example • a later pass is evidence.',24,color=MUTED)
    elif kind=='environment':
        text(d,(90,212),'Before another\ncode change…',72,bold=True)
        cards=[('PORT IN USE','Check the existing listener'),('MISSING MODULE','Check the dependencies')]
        for j,(label,answer) in enumerate(cards):
            yy=470+j*248+int((1-ease((t-j*.45)/.6))*45)
            rr(d,(90,yy,990,yy+208),outline=AMBER)
            text(d,(124,yy+28),label,27,color=AMBER,bold=True)
            text(d,(124,yy+91),answer,42,bold=True,width=815)
        text(d,(90,1058),'Suggested checks • you decide what to do.',24,color=MUTED)
    elif kind=='privacy':
        text(d,(90,212),s['title'],79,bold=True)
        rr(d,(90,470,990,1010),outline=MINT)
        d.line((90,540,990,540),fill='#294456',width=2)
        for j in range(3):d.ellipse((120+j*30,495,131+j*30,506),fill=MINT if j==2 else '#537287')
        # A local browser boundary with a small lock, no outgoing data arrow.
        d.arc((468,593,612,768),180,360,fill=MINT,width=11);rr(d,(450,673,630,802),fill='#1d4848',outline=MINT,r=22,width=4)
        d.ellipse((530,713,550,733),fill=MINT);d.line((540,730,540,756),fill=MINT,width=6)
        text(d,(0,849),'No transcript upload',43,bold=True,center=True)
        text(d,(0,919),'No API key needed',34,color=MUTED,center=True)
    elif kind=='built':
        text(d,(90,212),'Small tool.\nClearer next step.',75,bold=True)
        cx,cy=540,711
        for radius in (70,135,205):d.ellipse((cx-radius,cy-radius,cx+radius,cy+radius),outline='#245064',width=3)
        angle=t*1.6;d.line((cx,cy,cx+205*math.cos(angle),cy+205*math.sin(angle)),fill=MINT,width=5)
        for dx,dy in [(66,-95),(-110,65),(140,51)]:d.ellipse((cx+dx-7,cy+dy-7,cx+dx+7,cy+dy+7),fill=MINT)
        text(d,(0,948),'Built with Codex',46,bold=True,center=True)
        text(d,(0,1027),'Independent companion for Entire',28,color=MUTED,center=True)
    else:
        text(d,(90,230),'What gets your\ncoding agent\nstuck?',83,bold=True)
        rr(d,(90,635,990,875),outline=MINT)
        text(d,(0,680),'Find the loop.',55,color=MINT,bold=True,center=True)
        text(d,(0,760),'Make the next attempt count.',36,center=True)
        text(d,(0,948),'Code + guide in the post',38,bold=True,center=True)
        text(d,(0,1020),'LOOP RADAR',26,color=MINT,bold=True,center=True)
    return im

def render(out):
    timeline=json.loads((out/'timeline.json').read_text());cues=json.loads((out/'captions.json').read_text());duration=timeline[-1]['end'];frames=math.ceil(duration*FPS)
    target=out/'Loop-Radar-LinkedIn.mp4'
    proc=subprocess.Popen([FFMPEG,'-y','-v','warning','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-i',str(out/'Loop-Radar-LinkedIn-Audio.wav'),'-map','0:v','-map','1:a','-c:v','libx264','-preset','veryfast','-crf','19','-threads','4','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart','-metadata','title=Same command. Same error. Again? | Loop Radar','-shortest',str(target)],stdin=subprocess.PIPE)
    scene=0;cue=0
    for f in range(frames):
        now=f/FPS
        while scene<len(timeline)-1 and now>=timeline[scene]['end']:scene+=1
        while cue<len(cues)-1 and now>=cues[cue]['end']:cue+=1
        s=timeline[scene];local=now-s['start'];im=scene_frame(s,scene,local,now);d=ImageDraw.Draw(im)
        if cues[cue]['start']<=now<cues[cue]['end']:
            rr(d,(85,1135,995,1265),fill='#030a13',r=18)
            text(d,(0,1153),cues[cue]['text'],39,bold=True,width=850,center=True)
        # An understated progress line remains inside the crop-safe region.
        d.line((90,1302,990,1302),fill='#2c4057',width=4);d.line((90,1302,90+int(900*now/duration),1302),fill=MINT,width=4)
        fade=min(1,local/.16,(s['end']-now)/.12) if scene else min(1,(s['end']-now)/.12)
        if fade<1:im=Image.blend(Image.new('RGB',(W,H),BG),im,clamp(fade))
        if abs(local-min(3,s['duration']*.6))<1/FPS:im.save(out/'qa'/f'scene-{scene+1}.jpg',quality=94)
        proc.stdin.write(im.tobytes())
    proc.stdin.close();assert proc.wait()==0
    # An intentional thumbnail, independent of a caption mid-sentence.
    poster=scene_frame(timeline[0],0,3,3);pd=ImageDraw.Draw(poster)
    rr(pd,(90,1118,990,1230),fill='#1b4545',outline=MINT);text(pd,(0,1143),'Meet Loop Radar',42,bold=True,color=MINT,center=True)
    poster.save(out/'Loop-Radar-LinkedIn-Thumbnail.jpg',quality=96)
    print('Rendered:',duration,'seconds;',target.stat().st_size,'bytes',flush=True)

POST='''Same command. Same error. Again?

Built Loop Radar with Codex: a small companion for reviewing repeated command failures in exported Entire sessions.

It helps you spot the pattern, inspect the attempts, and choose a sensible next check. The analysis runs locally in your browser.

Think of Entire as the notebook that saves the coding history. Loop Radar highlights the repeated problems worth a closer look.

Today: import session exports and review the evidence.
Next: connect the app directly to Entire and show what changed between retries.

The demo uses synthetic data. Repeated failures are a review signal, not a verdict on the agent.

Code and guide:
https://github.com/adarishashank/openai-codex-event-hyderabad/tree/feat/entire-loop-radar/loop-radar

What keeps your coding agent stuck most often: tests, dependencies, permissions, or the environment?

#Codex #DeveloperTools #BuildInPublic
'''

PLAIN='''Loop Radar, in plain language

Imagine your AI coding assistant keeps trying the same thing and getting the same error. Loop Radar helps you notice that pattern and understand what happened before trying again.

What is already done
- You can import supported coding-session exports, including Entire transcripts.
- The app groups repeated failures and shows the attempts and error messages.
- It can show a later successful attempt and export a simple review note.
- It suggests a next check, such as checking a busy port or a missing dependency. It does not automatically fix or execute commands.
- The analysis runs inside your browser; the app does not upload your session data.

How Entire fits
Think of Entire as the notebook that saves your coding assistant's work. Loop Radar is a highlighter that helps you find repeated problems in that notebook.

Your repository is already connected to Entire Brain, with memory sync verified. That connection is separate from the Loop Radar app. Today you still export a session and import the file into Loop Radar.

What can be added next
1. Read history from Entire automatically, so you do not have to move files manually.
2. Show what changed between failed attempts: code, dependencies or settings. This helps explain whether a retry made sense.
3. After you confirm a fix, draft a lesson for Entire Brain to remember. You review the lesson before it is saved.

The most useful immediate upgrade is the automatic connection to Entire combined with a clear view of changes between attempts. These are proposed features, not current ones. Entire already has its own memory, search and broader repeated-work patterns; Loop Radar focuses on the command-failure review.
'''

def package(out):
    (out/'LinkedIn-Post.txt').write_text(POST);(out/'Plain-English-Explanation.txt').write_text(PLAIN)
    (out/'Narration-Script.txt').write_text('\n\n'.join(s['narration'] for s in SCENES)+'\n')
    (out/'Posting-Notes.txt').write_text('Upload Loop-Radar-LinkedIn.mp4 as a native video. The captions are already visible in the video. The optional SRT contains the same text. Use the supplied thumbnail and adapt LinkedIn-Post.txt to your own voice.\n\nFormat: 1080 x 1350 (4:5), 30 fps, H.264/AAC MP4. Voice: en-IN-NeerjaExpressiveNeural. Captions: local Whisper Base English word alignment. Background audio: original procedural synthesis, no third-party music samples.\n\nThe video is an animated demonstration using synthetic data, not a live product recording. Proposed app-to-Entire sync is described only in the post and explainer as future work.\n\nLinkedIn specifications checked 29 Nov 2026:\nhttps://www.linkedin.com/help/linkedin/answer/a548372\nUpload and thumbnail/caption instructions:\nhttps://www.linkedin.com/help/linkedin/answer/a7174587\n')
    for f in ['build_linkedin.py','linkedin-scenes.json']:shutil.copy2(ROOT/f,out/f)
    names=['Loop-Radar-LinkedIn.mp4','Loop-Radar-LinkedIn-Thumbnail.jpg','Loop-Radar-LinkedIn-Captions.srt','LinkedIn-Post.txt','Plain-English-Explanation.txt','Narration-Script.txt','Posting-Notes.txt','build_linkedin.py','linkedin-scenes.json']
    with zipfile.ZipFile(out/'Loop-Radar-LinkedIn-Pack.zip','w',zipfile.ZIP_DEFLATED,compresslevel=4) as z:
        for name in names:z.write(out/name,name)

def main():
    p=argparse.ArgumentParser();p.add_argument('--out',required=True,type=Path);p.add_argument('--models',required=True,type=Path);p.add_argument('stage',choices=['audio','captions','render','package','all']);a=p.parse_args();out=a.out.resolve()
    for folder in ['audio','qa']:(out/folder).mkdir(exist_ok=True,parents=True)
    if a.stage in ['audio','all']:asyncio.run(audio(out))
    if a.stage in ['captions','all']:captions(out,a.models)
    if a.stage in ['render','all']:render(out)
    if a.stage in ['package','all']:package(out)

if __name__=='__main__':main()
