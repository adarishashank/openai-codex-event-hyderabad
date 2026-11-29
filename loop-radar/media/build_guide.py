"""Render the authored Markdown manual as a searchable, linked PDF and HTML."""
from pathlib import Path
import argparse, html, re, textwrap
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Table, TableStyle, Preformatted, Flowable, KeepTogether
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.enums import TA_LEFT

ROOT=Path(__file__).resolve().parents[1]
FONTS=Path('/System/Library/Fonts/Supplemental')
for name,file in [('Arial','Arial.ttf'),('ArialBold','Arial Bold.ttf'),('Code','Courier New Bold.ttf')]:
    pdfmetrics.registerFont(TTFont(name,str(FONTS/file)))
pdfmetrics.registerFontFamily('Arial',normal='Arial',bold='ArialBold',italic='Arial',boldItalic='ArialBold')
NAVY=colors.HexColor('#102238');MINT=colors.HexColor('#007d72');GRAY=colors.HexColor('#536379')
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='Body',fontName='Arial',fontSize=10.2,leading=15,spaceAfter=9,textColor=NAVY))
styles.add(ParagraphStyle(name='TitleLR',fontName='ArialBold',fontSize=39,leading=44,spaceAfter=24,textColor=NAVY))
styles.add(ParagraphStyle(name='Chapter',fontName='ArialBold',fontSize=25,leading=30,spaceAfter=19,textColor=NAVY,keepWithNext=True))
styles.add(ParagraphStyle(name='Sub',fontName='ArialBold',fontSize=14,leading=19,spaceBefore=12,spaceAfter=8,textColor=MINT,keepWithNext=True))
styles.add(ParagraphStyle(name='Cell',fontName='Arial',fontSize=9,leading=12,spaceAfter=1,textColor=NAVY))
styles.add(ParagraphStyle(name='CodeLR',fontName='Code',fontSize=8.3,leading=11,spaceBefore=7,spaceAfter=12,textColor=NAVY,backColor=colors.HexColor('#eff5f8'),borderPadding=10))
styles.add(ParagraphStyle(name='SmallLR',fontName='Arial',fontSize=9,leading=13,textColor=GRAY,spaceAfter=10))

def inline(s):
    s=html.escape(s).replace('—','-').replace('–','-')
    s=re.sub(r'\[([^\]]+)\]\((https?://[^)]+)\)',r'<link href="\2" color="#007d72"><u>\1</u></link>',s)
    s=re.sub(r'\*\*(.*?)\*\*',r'<b>\1</b>',s)
    s=re.sub(r'`([^`]+)`',r'<font name="Code" size="9">\1</font>',s)
    return s

class Radar(Flowable):
    def __init__(self):super().__init__();self.width=480;self.height=185
    def draw(self):
        c=self.canv;c.setFillColor(NAVY);c.roundRect(0,0,480,185,12,stroke=0,fill=1)
        c.setStrokeColor(colors.HexColor('#2c5364'));c.setLineWidth(.8)
        for r in [24,47,70]:c.circle(94,93,r,stroke=1,fill=0)
        c.setStrokeColor(colors.HexColor('#57e5c1'));c.setLineWidth(2);c.line(94,93,140,145)
        c.setFillColor(colors.HexColor('#57e5c1'))
        for x,y in [(119,121),(54,74),(142,72)]:c.circle(x,y,4,stroke=0,fill=1)
        c.setFont('ArialBold',18);c.setFillColor(colors.white);c.drawString(202,124,'Evidence before another retry')
        c.setFont('Arial',11);c.setFillColor(colors.HexColor('#b1c9dd'))
        for i,line in enumerate(['Import sessions. Inspect repeated failures.','Choose a focused next check.','Keep the broader context in Entire.']):c.drawString(202,94-i*23,line)

def footer(c,doc):
    c.saveState()
    if doc.page>1:
        c.setStrokeColor(colors.HexColor('#d7e3e8'));c.line(54,800,541,800)
        c.setFont('ArialBold',8);c.setFillColor(MINT);c.drawString(54,813,'LOOP RADAR / COMPLETE GUIDE')
    c.setFont('Arial',8);c.setFillColor(GRAY);c.drawString(54,30,'29 November 2026  |  Independent Entire companion')
    c.drawRightString(541,30,str(doc.page));c.restoreState()

def build(out):
    source=(ROOT/'docs'/'COMPLETE-GUIDE.md').read_text();lines=source.splitlines();story=[];htmlbody=[]
    story+=[Spacer(1,24),Paragraph('LOOP RADAR',styles['Sub']),Paragraph('The complete<br/>product guide',styles['TitleLR']),Paragraph('Use the working prototype. Understand the evidence.<br/>Connect it thoughtfully to Entire.',styles['Body']),Spacer(1,20),Radar(),Spacer(1,24)]
    story.append(Paragraph('Includes the feature reference, setup walkthrough, import schema, use cases, troubleshooting, Entire comparison, advanced roadmap and reproducible video pipeline.',styles['Body']))
    story.append(Paragraph('<b>Delivery:</b> animated 1080p walkthrough with Indian English narration, timed captions, editable script and local Whisper checkpoints.',styles['Body']))
    story.append(Paragraph('Version 1.0 / application baseline f77e7d6 / research checked 29 November 2026',styles['SmallLR']))
    story.append(Paragraph('<link href="https://loop-radar-entire-hyderabad.training-cliffit.chatgpt.site" color="#007d72"><u>Open the private app</u></link>  |  <link href="https://chatgpt.com/space/page_978c7a77a71481919b0d3945b2640c30" color="#007d72"><u>Open the editable guide</u></link>',styles['Body']))
    story.append(PageBreak());story.append(Paragraph('Inside this guide',styles['Chapter']))
    headings=[s[2:] for s in lines if s.startswith('# ')]
    for i,h in enumerate(headings):story.append(Paragraph(f'<b>{i+1:02d}</b>   {html.escape(h)}',styles['Body']))
    story.append(Spacer(1,20));story.append(Paragraph('Start with the demo and quick start. Use the reference sections when importing real sessions. The roadmap and animated concept scenes describe future work, clearly separated from current behavior.',styles['Body']))
    i=0;chapter=0
    while i<len(lines):
        line=lines[i]
        if not line.strip():i+=1;continue
        if line.startswith('# '):
            chapter+=1;story+=[PageBreak(),Paragraph(f'{chapter:02d} / {inline(line[2:])}',styles['Chapter'])];htmlbody.append('<h1>'+inline(line[2:])+'</h1>');i+=1;continue
        if line.startswith('## '):
            if line=='## Your requested Brain setup':story.append(PageBreak())
            story.append(Paragraph(inline(line[3:]),styles['Sub']));htmlbody.append('<h2>'+inline(line[3:])+'</h2>');i+=1;continue
        if line.startswith('```'):
            code=[];i+=1
            while i<len(lines) and not lines[i].startswith('```'):code.append(lines[i]);i+=1
            story.append(Preformatted('\n'.join(code),styles['CodeLR']));htmlbody.append('<pre><code>'+html.escape('\n'.join(code))+'</code></pre>');i+=1;continue
        if line.startswith('|'):
            rows=[]
            while i<len(lines) and lines[i].startswith('|'):
                cells=[s.strip() for s in lines[i].strip('|').split('|')]
                if not all(re.fullmatch(r'[: -]+',s) for s in cells):rows.append(cells)
                i+=1
            n=len(rows[0]);widths=[145,342] if n==2 else [128,174,185]
            data=[[Paragraph(('<b>'+inline(c)+'</b>') if r==0 else inline(c),styles['Cell']) for c in row] for r,row in enumerate(rows)]
            table=Table(data,colWidths=widths,repeatRows=1,hAlign='LEFT')
            table.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('BACKGROUND',(0,0),(-1,0),colors.HexColor('#d9ede8')),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#f3f7f9')]),('LEFTPADDING',(0,0),(-1,-1),9),('RIGHTPADDING',(0,0),(-1,-1),9),('TOPPADDING',(0,0),(-1,-1),8),('BOTTOMPADDING',(0,0),(-1,-1),8),('LINEBELOW',(0,0),(-1,0),1,MINT)]))
            story.extend([table,Spacer(1,13)])
            htmlbody.append('<table>'+''.join('<tr>'+''.join(('<th>' if r==0 else '<td>')+inline(c)+('</th>' if r==0 else '</td>') for c in row)+'</tr>' for r,row in enumerate(rows))+'</table>');continue
        para=[line];i+=1
        while i<len(lines) and lines[i].strip() and not lines[i].startswith(('#','|','```','- ')) and not re.match(r'^\d+\. ',lines[i]):para.append(lines[i]);i+=1
        content=' '.join(para);bullet=None
        if content.startswith('- '):content=content[2:];bullet='•'
        story.append(Paragraph(inline(content),styles['Body'],bulletText=bullet));htmlbody.append('<p>'+('• ' if bullet else '')+inline(content)+'</p>')
    path=out/'Loop-Radar-Complete-Guide.pdf'
    doc=SimpleDocTemplate(str(path),pagesize=(595.28,841.89),rightMargin=54,leftMargin=54,topMargin=64,bottomMargin=55,title='Loop Radar: The complete product guide',author='Loop Radar',pageCompression=1)
    doc.build(story,onFirstPage=footer,onLaterPages=footer)
    css='body{max-width:960px;margin:48px auto;padding:0 28px;font:17px/1.65 system-ui;color:#102238}h1{margin-top:64px;line-height:1.2}h2,a{color:#007d72}pre{background:#eff5f8;padding:20px;overflow:auto}table{border-collapse:collapse;width:100%;font-size:15px}th,td{text-align:left;vertical-align:top;padding:12px;border-bottom:1px solid #dae4eb}th{background:#d9ede8}tr:nth-child(even){background:#f3f7f9}code{font-family:monospace}header{padding:40px;background:#102238;color:#fff;border-radius:20px}font{font-family:monospace}'
    (out/'Loop-Radar-Complete-Guide.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Loop Radar Complete Guide</title><style>'+css+'</style><header><h1 style="margin:0">Loop Radar</h1><p>The complete product guide / 29 November 2026</p></header>'+''.join(htmlbody)+'</html>')
    (out/'Loop-Radar-Complete-Guide.md').write_text(source)
    print(path)

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--out',required=True,type=Path);a=p.parse_args();a.out.mkdir(exist_ok=True,parents=True);build(a.out)
