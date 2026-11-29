"""Rebuild Loop Radar narration, Whisper captions, and animated 1080p video.

Only the public narration script is sent to edge-tts. Transcription/rendering are local.
Usage: python media/build_media.py --out /path/to/deliverables audio|captions|video|all
"""
from pathlib import Path
import argparse, asyncio, hashlib, json, math, re, subprocess, textwrap, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg

HERE = Path(__file__).resolve().parent
SCENES = json.loads((HERE / 'scenes.json').read_text())
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
VOICE = 'en-IN-NeerjaExpressiveNeural'
FONT_DIR = Path('/System/Library/Fonts/Supplemental')
FONT = FONT_DIR / 'Arial.ttf'
BOLD = FONT_DIR / 'Arial Bold.ttf'
MONO = FONT_DIR / 'Courier New Bold.ttf'
W, H, FPS = 1920, 1080, 24
BG, PANEL, INK, MUTED, MINT, AMBER = '#0b1320', '#142235', '#eff7ff', '#9eb2c9', '#57e5c1', '#ffbd7b'

def run(args):
    subprocess.run([str(x) for x in args], check=True, stdout=subprocess.DEVNULL)

def save_json(path, obj):
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False))

async def make_audio(out):
    import edge_tts
    voices = await edge_tts.list_voices()
    assert VOICE in [v['ShortName'] for v in voices], 'Requested voice unavailable'
    save_json(out/'qa'/'voice.json', next(v for v in voices if v['ShortName']==VOICE))
    semaphore = asyncio.Semaphore(2)
    async def one(i, scene):
        target = out/'audio'/f'{i+1:02d}.mp3'
        fingerprint = hashlib.sha256((VOICE+'-4%'+scene['narration']).encode()).hexdigest()
        stamp=target.with_suffix('.sha256')
        if target.exists() and stamp.exists() and stamp.read_text()==fingerprint:
            return
        async with semaphore:
            for attempt in range(3):
                try:
                    await edge_tts.Communicate(scene['narration'],VOICE,rate='-4%',pitch='+0Hz').save(str(target))
                    stamp.write_text(fingerprint)
                    print(f'Voice {i+1}/{len(SCENES)} ready',flush=True)
                    return
                except Exception:
                    if attempt==2: raise
                    await asyncio.sleep(2)
    await asyncio.gather(*(one(i,s) for i,s in enumerate(SCENES)))
    parts=[]; timeline=[]; pos=0
    for i,s in enumerate(SCENES):
        raw=subprocess.check_output([FFMPEG,'-v','error','-i',str(out/'audio'/f'{i+1:02d}.mp3'),'-f','s16le','-ac','1','-ar','48000','-'])
        pcm=np.frombuffer(raw,dtype=np.int16)
        lead=np.zeros(33600,dtype=np.int16); tail=np.zeros(48000,dtype=np.int16)
        duration=(len(lead)+len(pcm)+len(tail))/48000
        timeline.append({**s,'index':i,'start':pos,'speech_start':pos+.7,'speech_duration':len(pcm)/48000,'duration':duration,'end':pos+duration})
        parts.extend([lead,pcm,tail]);pos+=duration
    with wave.open(str(out/'audio'/'unnormalized.wav'),'wb') as f:
        f.setnchannels(1);f.setsampwidth(2);f.setframerate(48000);f.writeframes(np.concatenate(parts).tobytes())
    run([FFMPEG,'-y','-v','error','-i',out/'audio'/'unnormalized.wav','-af','loudnorm=I=-16:TP=-1.5:LRA=9','-ar','48000','-ac','1',out/'Loop-Radar-Narration.wav'])
    run([FFMPEG,'-y','-v','error','-i',out/'Loop-Radar-Narration.wav','-codec:a','libmp3lame','-b:a','160k',out/'Loop-Radar-Narration.mp3'])
    save_json(out/'timeline.json',timeline)
    (out/'Narration-Script.txt').write_text('\n\n'.join(f'{i+1:02d}. {s["title"]}\n{s["narration"]}' for i,s in enumerate(SCENES)))
    print(f'Audio assembled: {pos:.2f}s',flush=True)

def norm(word): return re.sub(r'[^a-z0-9]','',word.lower())

def captions(out):
    import whisper, torch
    from difflib import SequenceMatcher
    torch.set_num_threads(4)
    models={'tiny.en':'d3dd57d32accea0b295c96e26691aa14d8822fac7d9d27d5dc00b4ca2826dd03','base.en':'25a8566e1d0c1e2231d1c762132cd20e0f96a85d16145c3a00adf5d1ac670ead'}
    verified={}
    for name,expected in models.items():
        path=out/'models'/f'whisper-{name}.pt'
        actual=hashlib.sha256(path.read_bytes()).hexdigest()
        assert actual==expected, f'Checksum mismatch: {name}'
        verified[name]={'sha256':actual,'bytes':path.stat().st_size,'path':str(path)}
    def audio(i):
        b=subprocess.check_output([FFMPEG,'-v','error','-i',str(out/'audio'/f'{i+1:02d}.mp3'),'-f','f32le','-ac','1','-ar','16000','-'])
        return np.frombuffer(b,dtype=np.float32).copy()
    tiny=whisper.load_model(str(out/'models'/'whisper-tiny.en.pt'),device='cpu')
    smoke=tiny.transcribe(audio(0),language='en',fp16=False,verbose=False)
    save_json(out/'qa'/'whisper-tiny-smoke.json',smoke);del tiny
    model=whisper.load_model(str(out/'models'/'whisper-base.en.pt'),device='cpu')
    timeline=json.loads((out/'timeline.json').read_text()); cues=[]; raw=[]; quality=[]
    for i,scene in enumerate(timeline):
        cache=out/'qa'/f'whisper-base-{i+1:02d}.json'
        if cache.exists(): result=json.loads(cache.read_text())
        else:
            result=model.transcribe(audio(i),language='en',fp16=False,word_timestamps=True,condition_on_previous_text=False,verbose=False,initial_prompt='Loop Radar. Entire. Codex. Brain. JSON. JSONL. Whisper.')
            save_json(cache,result)
        words=[w for seg in result['segments'] for w in seg.get('words',[])]
        expected=scene['narration'].split(); a=[norm(x) for x in expected];b=[norm(x['word']) for x in words]
        matcher=SequenceMatcher(None,a,b,autojunk=False); anchored={}
        for match in matcher.get_matching_blocks():
            for k in range(match.size): anchored[match.a+k]=words[match.b+k]['start']
        # Align the authored script to locally recognized word anchors; interpolate gaps.
        keys=sorted(anchored)
        if not keys: raise RuntimeError(f'No aligned caption words in scene {i+1}')
        times=np.interp(np.arange(len(expected)),[-1]+keys+[len(expected)],[0]+[anchored[k] for k in keys]+[scene['speech_duration']])
        start=0
        while start<len(expected):
            end=start+1
            while end<len(expected) and end-start<12 and len(' '.join(expected[start:end+1]))<=82:
                end+=1
            st=float(times[start])+scene['speech_start']; en=(float(times[end]) if end<len(expected) else scene['speech_duration'])+scene['speech_start']
            cues.append({'start':st,'end':max(st+.2,en),'text':' '.join(expected[start:end]),'scene':i})
            start=end
        raw.append({'scene':i+1,'text':result['text']})
        quality.append({'scene':i+1,'script_words':len(expected),'recognized_words':len(words),'exact_word_anchor_ratio':round(len(anchored)/len(expected),3),'script_alignment':'Whisper word anchors with interpolation; canonical script text'})
        print(f'Whisper {i+1}/{len(timeline)} aligned, {len(anchored)}/{len(expected)} word anchors',flush=True)
    save_json(out/'captions.json',cues);save_json(out/'qa'/'whisper-raw-transcript.json',raw)
    save_json(out/'qa'/'speech-validation.json',{'voice':VOICE,'recognizer':'openai-whisper base.en','models':verified,'chapters':quality})
    def stamp(t,sep=','):
        ms=round(t*1000);s,ms=divmod(ms,1000);m,s=divmod(s,60);h,m=divmod(m,60)
        return f'{h:02d}:{m:02d}:{s:02d}{sep}{ms:03d}'
    (out/'Loop-Radar-Captions.srt').write_text('\n\n'.join(f'{i+1}\n{stamp(c["start"])} --> {stamp(c["end"])}\n{c["text"]}' for i,c in enumerate(cues))+'\n')
    (out/'Loop-Radar-Captions.vtt').write_text('WEBVTT\n\n'+'\n\n'.join(f'{stamp(c["start"],".")} --> {stamp(c["end"],".")}\n{c["text"]}' for c in cues)+'\n')

FONTS={}
def font(size,bold=False,mono=False):
    key=(size,bold,mono)
    if key not in FONTS:FONTS[key]=ImageFont.truetype(str(MONO if mono else BOLD if bold else FONT),size)
    return FONTS[key]

def text(draw,xy,value,size=30,fill=INK,bold=False,width=None,mono=False,spacing=10):
    f=font(size,bold,mono); lines=[]
    for part in value.split('\n'):
        line=''
        for word in part.split():
            nxt=f'{line} {word}'.strip()
            if width and draw.textlength(nxt,font=f)>width and line:lines.append(line);line=word
            else:line=nxt
        lines.append(line)
    for n,line in enumerate(lines):draw.text((xy[0],xy[1]+n*(size+spacing)),line,font=f,fill=fill)
    return len(lines)*(size+spacing)

def roundrect(draw,box,fill=PANEL,outline=None,radius=22,width=2):
    draw.rounded_rectangle(box,radius=radius,fill=fill,outline=outline,width=width)

def base_frame(scene,index):
    im=Image.new('RGB',(W,H),BG);d=ImageDraw.Draw(im)
    # Fine editorial grid, with generous quiet areas around the type.
    for x in range(0,W,80):d.line((x,0,x,H),fill='#101c2c')
    for y in range(0,H,80):d.line((0,y,W,y),fill='#101c2c')
    d.ellipse((72,48,112,88),outline=MINT,width=3);d.line((92,68,110,55),fill=MINT,width=3)
    text(d,(132,48),'LOOP RADAR',30,bold=True)
    text(d,(1430,51),'ANIMATED DEMONSTRATION',19,fill=MUTED)
    text(d,(80,162),scene['label'],21,fill=AMBER if scene['visual']=='roadmap' else MINT,bold=True)
    text(d,(80,213),scene['title'],64,bold=True,width=690,spacing=12)
    text(d,(80,439),f'{index+1:02d} / {len(SCENES):02d}',24,fill=MUTED)
    subtitle='Working prototype • synthetic example data'
    if scene['visual']=='roadmap':subtitle='Concepts to build next • not implemented'
    if scene['visual']=='brain':subtitle='Repository setup • verified 29 Nov 2026'
    text(d,(80,493),subtitle,26,fill=MUTED,width=640)
    if index<17:
        text(d,(80,755),'UP NEXT',18,fill=MINT,bold=True)
        text(d,(80,792),SCENES[index+1]['title'],26,fill=MUTED,width=610)
    d.line((80,910,1840,910),fill='#28384c',width=2)
    text(d,(80,1034),'Independent Entire companion • guide included',20,fill=MUTED)
    return im

def draw_visual(im,scene,t,progress):
    d=ImageDraw.Draw(im);kind=scene['visual'];cards=scene['cards'];x=825;y=210;right=1840
    ease=lambda v:1-(1-max(0,min(1,v)))**3
    if kind in ('intro','close'):
        cx,cy=1300,410
        for r in (95,170,245):d.ellipse((cx-r,cy-r,cx+r,cy+r),outline='#244253',width=2)
        angle=t*.65;px=cx+245*math.cos(angle);py=cy+245*math.sin(angle)
        d.line((cx,cy,px,py),fill=MINT,width=5)
        for j,(dx,dy) in enumerate([(95,-100),(-140,70),(170,80)]):
            pulse=int(8+4*math.sin(t*2+j));d.ellipse((cx+dx-pulse,cy+dy-pulse,cx+dx+pulse,cy+dy+pulse),fill=MINT)
        for j,c in enumerate(cards):
            text(d,(870,700+j*55),c,30,bold=j==0,width=940)
    elif kind=='dashboard':
        roundrect(d,(x,185,right,865),fill='#101c2a',outline='#314459')
        text(d,(x+35,215),'Failure patterns',35,bold=True)
        for j,(value,label) in enumerate([('3','patterns'),('6','repeats'),('1m 4s','runtime')]):
            xx=x+35+j*320;roundrect(d,(xx,285,xx+295,410))
            text(d,(xx+24,300),value if t>1.2 else str(int(float([3,6,64][j])*ease(t/1.2))),45,fill=MINT,bold=True)
            text(d,(xx+24,365),label,22,fill=MUTED)
        for j,(cmd,n,tm) in enumerate([('npm test -- checkout','4 failures','54.2s'),('npm run dev -- --port 3000','3 failures','2.2s'),('npm run build','2 failures','7.1s')]):
            yy=445+j*125;roundrect(d,(x+35,yy,right-35,yy+102),outline=MINT if j==0 else '#2c4057')
            text(d,(x+60,yy+17),cmd,27,mono=True)
            text(d,(x+60,yy+60),n+'  •  '+tm+' repeat runtime',23,fill=MUTED)
    elif kind=='timeline':
        roundrect(d,(x,190,right,860),outline='#2c4057');text(d,(x+40,230),'npm test -- checkout',33,mono=True)
        yy=410;d.line((x+90,yy,right-90,yy),fill='#34485d',width=4)
        count=min(5,1+int(t/2.2))
        for j in range(5):
            xx=x+90+j*208;color=MINT if j==4 else AMBER
            if j<count:d.ellipse((xx-20,yy-20,xx+20,yy+20),fill=color)
            else:d.ellipse((xx-16,yy-16,xx+16,yy+16),outline='#566578',width=2)
            text(d,(xx-35,yy+42),'PASS' if j==4 else f'FAIL {j+1}',19,fill=color)
        text(d,(x+40,560),'Error: Expected total 49.00, received 54.00',25,fill=AMBER,mono=True,width=900)
        text(d,(x+40,665),'Inspect output + source record',31,bold=True)
        text(d,(x+40,730),'Later pass is evidence, not proof of a permanent fix.',26,fill=MUTED,width=890)
    elif kind=='metrics':
        for j,c in enumerate(cards):
            yy=220+j*195;roundrect(d,(x,yy,right,yy+160),outline=MINT if j==1 else '#2c4057')
            text(d,(x+35,yy+35),c,35,bold=j==1,width=930)
        text(d,(x+10,837),'No invented durations or savings',24,fill=AMBER)
    elif kind in ('terminal','schema','brain'):
        roundrect(d,(x,215,right,800),fill='#080f19',outline='#324659')
        for j,color in enumerate(('#ff7878','#ffbd7b','#57e5c1')):d.ellipse((x+28+j*30,240,x+42+j*30,254),fill=color)
        lines=cards if kind!='brain' else ['entire plugin install brain','entire brain setup','entire brain connect','entire brain status --json']
        if kind=='terminal':lines=[c+(' '+chr(92) if j<2 else '') for j,c in enumerate(cards)]
        for j,c in enumerate(lines):
            visible=max(0,min(len(c),int((t-j*.9)*24)))
            prefix='' if kind=='schema' else '  ' if kind=='terminal' and j>0 else '$ '
            text(d,(x+40,310+j*100),prefix+c[:visible],29,fill=MINT if j==0 else INK,mono=True,width=925)
        text(d,(x+35,825),'Browser integration with Brain is proposed.' if kind=='brain' else 'See the guide for complete commands and schema.',23,fill=MUTED,width=930)
    else:
        for j,c in enumerate(cards):
            v=ease((t-j*.35)/.8);yy=230+j*200+int((1-v)*45)
            if v<=0:continue
            roundrect(d,(x,yy,right,yy+160),outline=AMBER if kind=='roadmap' else '#2c4057')
            d.ellipse((x+28,yy+38,x+83,yy+93),fill='#203d42' if kind!='roadmap' else '#4d362b')
            text(d,(x+45,yy+45),str(j+1),27,fill=MINT if kind!='roadmap' else AMBER,bold=True)
            text(d,(x+110,yy+33),c,32,bold=True,width=850,spacing=11)
            if j<2:
                d.line((x+55,yy+165,x+55,yy+190),fill=MINT,width=3)
        # Moving evidence marker conveys the flow without moving readable text.
        dot_y=230+((t*48)%560);d.ellipse((x-25,dot_y-5,x-15,dot_y+5),fill=MINT)

def render(out):
    timeline=json.loads((out/'timeline.json').read_text());cues=json.loads((out/'captions.json').read_text())
    total=timeline[-1]['end'];frames=math.ceil(total*FPS)
    meta=[';FFMETADATA1','title=Loop Radar | Complete walkthrough','artist=Loop Radar','comment=Animated demonstration using synthetic data; proposed integrations clearly labeled.']
    for s in timeline:
        meta+=['[CHAPTER]','TIMEBASE=1/1000',f'START={round(s["start"]*1000)}',f'END={round(s["end"]*1000)}',f'title={s["title"]}']
    (out/'chapters.ffmetadata').write_text('\n'.join(meta)+'\n')
    cmd=[FFMPEG,'-y','-v','warning','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-i',str(out/'Loop-Radar-Narration.wav'),'-i',str(out/'chapters.ffmetadata'),'-map','0:v','-map','1:a','-map_metadata','2','-map_chapters','2','-c:v','libx264','-preset','veryfast','-crf','21','-threads','4','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart','-shortest',str(out/'Loop-Radar-Complete-Walkthrough.mp4')]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    bases=[base_frame(s,i) for i,s in enumerate(timeline)];si=0;ci=0
    for frame in range(frames):
        now=frame/FPS
        while si<len(timeline)-1 and now>=timeline[si]['end']:si+=1;print(f'Rendering chapter {si+1}/{len(timeline)}',flush=True)
        while ci<len(cues)-1 and now>=cues[ci]['end']:ci+=1
        s=timeline[si];local=now-s['start'];im=bases[si].copy();draw_visual(im,s,local,local/s['duration']);d=ImageDraw.Draw(im)
        if cues[ci]['start']<=now<cues[ci]['end']:
            lines=textwrap.wrap(cues[ci]['text'],width=98)
            for j,line in enumerate(lines):
                tw=d.textlength(line,font=font(32));d.text(((W-tw)/2,940+j*41),line,font=font(32),fill=INK)
        d.rectangle((0,1071,int(W*now/total),1080),fill=MINT)
        text(d,(1640,1034),f'{int(now)//60}:{int(now)%60:02d} / {int(total)//60}:{int(total)%60:02d}',20,fill=MUTED)
        # Short dip at scene boundaries; the narration starts after the transition.
        opacity=min(1,local/.45,(s['end']-now)/.35)
        if opacity<1:im=Image.blend(Image.new('RGB',(W,H),BG),im,max(0,opacity))
        if abs(local-8)<1/FPS:
            im.save(out/'qa'/f'video-{si+1:02d}.jpg',quality=90)
        proc.stdin.write(im.tobytes())
    proc.stdin.close()
    if proc.wait()!=0:raise RuntimeError('Video encoding failed')
    chapter_text='\n'.join(f'{int(s["start"])//60:02d}:{int(s["start"])%60:02d} {s["title"]}' for s in timeline)
    (out/'Video-Chapters.txt').write_text(chapter_text+'\n')
    print(f'Video complete: {frames} frames, {total:.2f}s',flush=True)

def main():
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);p.add_argument('stage',choices=['audio','captions','video','all']);args=p.parse_args();out=args.out.resolve()
    for name in ['audio','qa','models']:(out/name).mkdir(exist_ok=True,parents=True)
    if args.stage in ('audio','all'):asyncio.run(make_audio(out))
    if args.stage in ('captions','all'):captions(out)
    if args.stage in ('video','all'):render(out)

if __name__=='__main__':main()
