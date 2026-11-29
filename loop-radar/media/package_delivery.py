"""Create a local chapter player and a portable presentation archive."""
from pathlib import Path
import argparse, html, importlib.metadata, json, shutil, zipfile

def package(out):
    timeline=json.loads((out/'timeline.json').read_text())
    chapters=''.join(f'<button data-time="{s["start"]:.3f}"><span>{int(s["start"])//60:02d}:{int(s["start"])%60:02d}</span>{html.escape(s["title"])}</button>' for s in timeline)
    player='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Watch Loop Radar</title>
<style>*{box-sizing:border-box}body{background:#0b1320;color:#eff7ff;font:16px/1.5 system-ui;margin:0}main{max-width:1460px;margin:36px auto;padding:24px}header{margin-bottom:28px}h1{font-size:42px;letter-spacing:-1px;margin:0}p{color:#a6b9cf;max-width:950px}small{color:#57e5c1;letter-spacing:2px}section{display:grid;grid-template-columns:minmax(0,3fr) minmax(260px,1fr);gap:24px}video{width:100%;border:1px solid #30445a;border-radius:16px;background:#000}nav{max-height:670px;overflow:auto}button{display:flex;gap:14px;width:100%;text-align:left;background:#142235;border:1px solid #2a3b50;border-radius:10px;color:#eff7ff;padding:12px;margin-bottom:8px;cursor:pointer;font:inherit}button:hover,button.active{border-color:#57e5c1;background:#183a3c}button span{color:#57e5c1;font-variant-numeric:tabular-nums}a{color:#57e5c1}.links{display:flex;gap:18px;flex-wrap:wrap;margin-top:20px}@media(max-width:900px){section{grid-template-columns:1fr}nav{max-height:350px}main{margin:0;padding:18px}h1{font-size:32px}}</style>
<main><header><small>LOOP RADAR / COMPLETE WALKTHROUGH</small><h1>Make the next attempt count.</h1><p>A 9-minute animated guide with warm Indian English narration, captions, practical applications and an advanced roadmap. The demonstration uses synthetic data. Future integrations are clearly labeled.</p></header><section><div><video id="player" controls preload="metadata" poster="Loop-Radar-Poster.jpg"><source src="Loop-Radar-Complete-Walkthrough.mp4" type="video/mp4">Open the MP4 in a video player.</video><div class="links"><a href="Loop-Radar-Complete-Guide.pdf">PDF guide</a><a href="Loop-Radar-Complete-Guide.html">Readable web guide</a><a href="Loop-Radar-Narration.mp3">Narration</a><a href="Loop-Radar-Captions.srt" download>Captions</a><a href="Narration-Script.txt">Script</a></div><p>Captions are included in the video image. Select a chapter to jump to it. Keep this file next to the MP4 and other delivery files.</p></div><nav aria-label="Video chapters">'''+chapters+'''</nav></section></main><script>
const player=document.getElementById('player');const buttons=[...document.querySelectorAll('button[data-time]')];buttons.forEach(b=>b.addEventListener('click',()=>{player.currentTime=Number(b.dataset.time);player.play().catch(()=>{});}));player.addEventListener('timeupdate',()=>buttons.forEach((b,i)=>{const active=player.currentTime>=Number(b.dataset.time)&&(!buttons[i+1]||player.currentTime<Number(buttons[i+1].dataset.time));b.classList.toggle('active',active);b.setAttribute('aria-current',active?'true':'false');}));</script></html>'''
    (out/'Watch-Loop-Radar.html').write_text(player)
    shutil.copy2(out/'qa'/'video-03.jpg',out/'Loop-Radar-Poster.jpg')
    dist=importlib.metadata.distribution('openai-whisper')
    for file in dist.files or []:
        if str(file).endswith('LICENSE'):
            shutil.copy2(dist.locate_file(file),out/'models'/'WHISPER-LICENSE.txt');break
    root=Path(__file__).resolve().parents[1]
    sources=out/'Source';sources.mkdir(exist_ok=True)
    for folder in ['media','docs']:
        target=sources/folder;target.mkdir(exist_ok=True)
        for f in (root/folder).iterdir():
            if f.is_file():shutil.copy2(f,target/f.name)
    (out/'START-HERE.txt').write_text('Open Watch-Loop-Radar.html for the chapter player, or open Loop-Radar-Complete-Walkthrough.mp4 directly.\n\nThe complete guide is provided as PDF, HTML, Markdown and an editable Page:\nhttps://chatgpt.com/space/page_978c7a77a71481919b0d3945b2640c30\n\nThe presentation archive includes video, MP3 narration, captions, guide and reproducible source. Whisper weights remain separately in models/ to avoid duplicating large model files. A lossless WAV and detailed recognition QA are available in the original deliverables folder. See Source/media/README.md to regenerate.\n\nWhisper recognizes speech; Neerja neural TTS generates the voice. Only the public explanatory script was sent for TTS. The video uses synthetic examples and marks proposed features.\n')
    names=['Watch-Loop-Radar.html','Loop-Radar-Poster.jpg','Loop-Radar-Complete-Walkthrough.mp4','Loop-Radar-Complete-Guide.pdf','Loop-Radar-Complete-Guide.html','Loop-Radar-Complete-Guide.md','Loop-Radar-Narration.mp3','Loop-Radar-Captions.srt','Loop-Radar-Captions.vtt','Narration-Script.txt','Video-Chapters.txt','START-HERE.txt']
    with zipfile.ZipFile(out/'Loop-Radar-Presentation-Pack.zip','w',compression=zipfile.ZIP_DEFLATED,compresslevel=4) as z:
        for name in names:z.write(out/name,name)
        for f in sources.rglob('*'):
            if f.is_file():z.write(f,f.relative_to(out))
    print('Presentation archive:',(out/'Loop-Radar-Presentation-Pack.zip').stat().st_size,'bytes')

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,required=True);a=p.parse_args();package(a.out)
