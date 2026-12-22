"""Deterministic rest, phase, picking and playback checks on the real GLBs."""
from pathlib import Path
exec(Path("tests/studio_check.py").read_text().split("with sync_playwright() as pw:")[0])
with sync_playwright() as pw:
    exe=next((Path.home()/'AppData/Local/ms-playwright/chromium-1260').rglob('chrome.exe'),None)
    browser=pw.chromium.launch(executable_path=str(exe) if exe else None,args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport=dict(width=1366,height=768), reduced_motion='reduce')
    page.route('https://**/*',lambda route:route.abort())
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:500]) if 'Shader Error' in m.text else None)
    page.goto(url)
    page.set_default_timeout(60000)
    page.locator('.loading').wait_for(state='hidden')
    page.get_by_title('Play animation').wait_for()
    page.get_by_title('Playback timeline').click()
    slider=page.locator('.scrub input')
    stage=page.locator('.stage canvas:not(.previousModel)')
    def seek(t):
        slider.evaluate("""(el,t)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,t);el.dispatchEvent(new Event('input',{bubbles:true}))}""",t)
        page.wait_for_timeout(125)
    def frame():
        return stage.evaluate("""c=>{const a=document.createElement('canvas');a.width=c.width;a.height=c.height;
        const ctx=a.getContext('2d');ctx.drawImage(c,0,0);
        const d=ctx.getImageData(0,0,a.width,a.height).data;
        let hash=1,count=0,index=0,best=0;
        for(let i=0;i<d.length;i+=4){
          hash=Math.imul(hash^((d[i]<<16)+(d[i+1]<<8)+d[i+2]),16777619)
          if(d[i+3]<230){count=0;continue}
          if(++count>best){best=count;index=(i>>2)-Math.floor(count/2)}
        }
        return [hash,(index%a.width)+.5,Math.floor(index/a.width)+.5,best]}""")
    for i,m in enumerate(client.get('/catalog').json()):
        if len(sys.argv)>1 and str(i) not in sys.argv:continue
        if i:page.locator('.dock button').nth(i).click()
        page.locator('.loading').wait_for(state='hidden')
        page.wait_for_timeout(350)
        page.get_by_title('Rest pose').click()
        rest=frame()
        seek(.99 if i==0 else 1.03)
        phase=frame()
        page.wait_for_timeout(220)
        assert phase==frame(),m['title']
        page.get_by_title('Rest pose').click()
        reset=frame()
        seek(1.53)
        alt=frame()
        print(m['title'], 'moves',rest!=phase or rest!=alt,'rest',rest==reset,'width',alt[3],flush=True)
        if rest==phase==alt or rest!=reset or not alt[3]:errors.append(m['title'])
        stage.click(position=dict(x=alt[1],y=alt[2]),force=True)
        page.wait_for_timeout(220)
        if not page.locator('.selection').count():errors.append('pick '+m['title'])
        else:print('  picked',page.locator('.selection').inner_text()[:60],flush=True)
        probeName={3:'Left rib 6',5:'Left T1 spinal nerve',6:'Left iris',9:'Left testicular artery'}.get(i)
        if probeName:
            page.get_by_title('Structures',exact=True).click()
            page.get_by_placeholder('Search anatomy').fill(probeName)
            page.locator('.mesh').first.click()
            page.get_by_title('Structures',exact=True).click()
            page.get_by_text('Isolate / restore',exact=True).click()
            seek(1.32)
            isolated=frame()
            seek(.38)
            assert isolated!=frame(),probeName
            seek(1.32)
            stage.click(position=dict(x=isolated[1],y=isolated[2]),force=True)
            page.wait_for_timeout(200)
            assert probeName in page.locator('.selection').inner_text(),probeName
            print('  isolated phase and pick',probeName,flush=True)
    page.get_by_label('Animation speed').select_option('2')
    page.get_by_title('Replay').click()
    page.wait_for_function("Number(document.querySelector('.scrub input').value)>0")
    first=frame()
    page.wait_for_timeout(360)
    assert first!=frame(),'Playback failed to advance'
    page.get_by_title('Pause animation').click()
    frozen=frame()
    page.wait_for_timeout(250)
    assert frozen==frame()
    print('Issues',errors)
    browser.close()
    assert not errors
