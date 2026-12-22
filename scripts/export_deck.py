from pathlib import Path
import json,base64
src=Path('scripts/deck_build.py').read_text('utf-8-sig').split('import asyncio,server')[0]
exec(src)
keys=['realistic_human_heart_-_diagram','Full_Skeletal_System_Precision','human_brain','realistic_human_lungs','realistic_human_heart_-_diagram','Spine_System','Eye_Ear_System','human_brain','Eye_Ear_System','Digestive_Tract_Precision','Thyroid_System','realistic_human_heart_-_diagram']
pics={k:base64.b64encode(Path('web/thumbs/'+k+'.webp').read_bytes()).decode() for k in set(keys)}
for c,k in zip(cards,keys):c['image']=k
assert len(cards)==12
page="""<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>CareGesture Micro — Frontend prompt deck</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f8fd;color:#142534;font:16px/1.6 "Segoe UI",sans-serif}main{max-width:1050px;margin:auto;padding:3%}header,footer,section{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}header{margin-bottom:22px}button,select{font:600 14px "Segoe UI";border:none;background:#e4f1ff;color:#065ca9;border-radius:12px;padding:12px;cursor:pointer;max-width:100%}#all{background:#0065c6;color:white}button:disabled{opacity:.5}b{font-size:22px}em{color:#0068ca;font-style:normal}article{background:white;border:1px solid #dae7f3;border-radius:26px;overflow:hidden;box-shadow:0 16px 50px #2549710a;margin-bottom:18px}section{background:radial-gradient(circle at 85%,white,#dfedff);padding:3% 6%}section div{width:68%}img{width:27%;max-height:185px;object-fit:contain;filter:drop-shadow(0 10px 8px #14253420)}h1{font-size:clamp(24px,4vw,46px);letter-spacing:-1px;line-height:1.1;margin:10px 0}p{white-space:pre-line;padding:1% 6% 3%}aside{color:#47637d;margin-bottom:20px}textarea{width:100%}#paper{display:none}@media print{main{display:none}#paper{display:block}#paper div{white-space:pre-line;break-after:page;font:11pt/1.5 Arial}}
</style><main><header><b>CareGesture <em>Micro</em></b><span role=status></span><button id=one>Copy this pass</button><button id=all>Copy full prompt</button><button onclick="print()">Print</button></header><aside>Open the CareGesture project in your coding agent and paste the full prompt. For a focused change, choose one design pass.</aside><article><section><div><small></small><h1></h1></div><img alt=""></section><p></p></article><footer><button id=prev>Previous</button><select aria-label="Design pass"></select><button id=next>Next</button></footer></main><div id=paper></div>
<script>
const cards=DATA,pics=IMAGES,$=q=>document.querySelector(q),pass=(c,i)=>'Pass '+(i+1)+' — '+c.title+'\\n\\n'+c.prompt
let i=0
cards.forEach((c,j)=>{$('select').add(new Option(c.title,j));let el=document.createElement('div');el.textContent=pass(c,j);$('#paper').append(el)})
function go(j){if(!cards[j])return;i=j;let c=cards[i];$('select').value=i;$('small').textContent='Frontend design pass '+(i+1)+' / 12';$('h1').textContent=c.title;$('img').src='data:image/webp;base64,'+pics[c.image];$('p').textContent=c.prompt;$('#prev').disabled=!i;$('#next').disabled=i===11;$('span').textContent='';scrollTo(0,0)}
async function copy(t){try{await navigator.clipboard.writeText(t)}catch{let a=document.createElement('textarea');a.value=t;$('article').prepend(a);a.select();if(!document.execCommand('copy')){$('span').textContent='Copy the selected text';return}a.remove()}$('span').textContent='Copied'}
$('#all').onclick=()=>copy(cards.map(pass).join('\\n\\n'));$('#one').onclick=()=>copy('Implement and test this design pass in CareGesture Micro. Preserve existing functions, data and accessibility.\\n\\n'+pass(cards[i],i));$('#prev').onclick=()=>go(i-1);$('#next').onclick=()=>go(i+1);$('select').onchange=e=>go(+e.target.value);go(0)
</script></html>"""
Path('docs/design/CareGesture-Frontend-Prompt-Deck.html').write_text(page.replace('DATA',json.dumps(cards)).replace('IMAGES',json.dumps(pics)),encoding='utf8')
Path('docs/design/CareGesture-Frontend-Prompt.md').write_text('\n\n'.join('## '+str(i+1)+' — '+c['title']+'\n\n'+c['prompt'] for i,c in enumerate(cards)),encoding='utf8')
