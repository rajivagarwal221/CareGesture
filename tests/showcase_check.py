"""Capture the dashboard and test studio controls using isolated events."""
from pathlib import Path
exec(Path('tests/studio_check.py').read_text().split("with sync_playwright() as pw:")[0])
out=Path('review/studio8')
out.mkdir(exist_ok=True)
errors=[]
with sync_playwright() as pw:
    exe=next((Path.home()/'AppData/Local/ms-playwright/chromium-1260').rglob('chrome.exe'),None)
    b=pw.chromium.launch(executable_path=str(exe) if exe else None,args=['--enable-unsafe-swiftshader'])
    film='film' in sys.argv
    if film:
        out=out/'film'
        out.mkdir(exist_ok=True)
    size=dict(width=1440,height=900)
    p=b.new_page(viewport=size,has_touch=True,**(dict(record_video_dir=str(out),record_video_size=size) if film else {}))
    p.set_default_timeout(22000)
    p.route('https://**/*',lambda r:r.abort())
    p.add_init_script("localStorage.setItem('cg.visual',JSON.stringify({theme:'Light',quality:'High',paletteVersion:1}))")
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:150]) if 'Shader Error' in m.text else None)
    p.add_init_script("""window.stats={points:0,triangles:0,calls:0,buffers:0}
    const proto=WebGL2RenderingContext.prototype;
    for(const name of ['drawArrays','drawElements','createBuffer','deleteBuffer']){
      const fn=proto[name]
      proto[name]=function(...a){
        if(name==='createBuffer')stats.buffers++
        else if(name==='deleteBuffer')stats.buffers--
        else{stats.calls++;const n=name==='drawArrays'?a[2]:a[1]
         if(a[0]===0)stats.points=Math.max(n,stats.points)
         if(a[0]===4)stats.triangles+=n/3}
        return fn.apply(this,a)}
    }""")
    title=lambda t:p.get_by_title(t,exact=True).click()
    btn=lambda t:p.get_by_role('button',name=t,exact=True).first.click()
    wait=p.wait_for_timeout
    def snap(name):
        p.screenshot(path=str(out/(name+'.png')))
    def ready():
        p.locator('.loading').wait_for(state='hidden',timeout=90000)
        p.locator('.stage canvas').first.wait_for()
        wait(850)
    def model(i):
        t=time.perf_counter()
        p.locator('.dock button').nth(i).click()
        ready()
        print('model',i,round(time.perf_counter()-t-.85,2),'s',p.evaluate('stats'),flush=True)
        snap('organ-'+str(i))
    def layers():title('Structures')
    def close():p.keyboard.press('Escape')
    def choose(name):
        layers()
        p.get_by_placeholder('Search anatomy').fill(name)
        p.locator('.mesh').first.click()
        wait(450)
    try:
        p.goto(url)
        ready()
        snap('organ-0')
        if not film and 'probe' not in sys.argv:
            title('Pause animation')
            for w,h in [(1920,1080),(1536,864),(1440,900),(1366,768),(1280,720),(1024,768),(768,1024),(430,932),(390,844),(375,812),(320,700),(844,390),(720,450),(640,360)]:
                p.set_viewport_size(dict(width=w,height=h))
                wait(320)
                snap(str(w))
                dims=p.evaluate("""()=>[document.documentElement.scrollWidth,...Array.from(document.querySelectorAll('.manual button'),n=>n.offsetHeight)]""")
                if dims[0]>w or min(dims[1:])<48:errors.append((w,dims))
            p.set_viewport_size(size)
            wait(400)
            title('Play animation')
        if 'probe' in sys.argv:
            title('Presentation orbit')
            wait(400)
            print(p.evaluate('document.documentElement.dataset.slow'),errors)
            btn('Reconstruct')
            wait(900)
            print(p.evaluate('stats'),errors)
            sys.exit()
        wait(900)
        canvas=p.locator('.stage canvas').first
        r=canvas.bounding_box()
        x,y=r['x']+r['width']/2,r['y']+r['height']/2
        p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+105,y-26,steps=14);p.mouse.up()
        wait(620);title('Reset camera')
        layers()
        p.get_by_label('Compact heart',exact=False).check()
        btn('Bookmark view')
        close();wait(900);snap('compact')
        layers();btn('Recall view');wait(400)
        layers();btn('Restore view and layers');close()
        model(2)
        wait(1600)
        model(3)
        choose('Left rib 6')
        layers();p.get_by_label('Surface',exact=True).select_option('X-ray');close()
        wait(800);snap('xray')
        layers();btn('Isolate / restore');wait(350)
        layers();p.get_by_label('Surface',exact=True).select_option(index=0);btn('Focus')
        wait(1100);snap('isolated')
        model(4)
        choose('Arterial branch 1')
        layers();btn('Isolate / restore')
        layers()
        p.get_by_label('Show particles').check()
        p.get_by_label('Flow speed').select_option('2')
        btn('Focus')
        wait(700)
        if p.get_by_title('Play animation').count():title('Play animation')
        wait(1550);snap('flow')
        assert p.evaluate('stats.points')>0
        model(1)
        title('Presentation orbit')
        wait(500)
        if p.get_by_role('button',name='Reconstruct').is_enabled():
            p.evaluate('stats.points=0')
            btn('Reconstruct');wait(1000)
            assert 0<p.evaluate('stats.points')<=3600,(errors,p.evaluate('stats'))
            assert not p.locator('.skipReveal').count()
        snap('presentation');btn('Exit')
        if not film and 'probe' not in sys.argv:
            for i in (5,6,7,8,9):model(i)
            layers();btn('Bladder & distal ureters');wait(900);snap('urinary')
            assert p.evaluate(probe)[0]>0
        model(0)
        title('Patient settings')
        p.locator('label').filter(has_text='Theme').locator('select').select_option('Dark')
        close();wait(1100);snap('dark')
        p.set_viewport_size(dict(width=390,height=844))
        wait(500);btn('Tools');wait(750);snap('mobile-tools')
        close()
        p.locator('.manual').get_by_text('Water',exact=True).tap()
        p.locator('.queue .entry').first.wait_for()
        wait(800);snap('mobile-pending')
        print('Issues',errors)
        assert not errors
    finally:
        p.close()
        if film:p.video.save_as(str(out/'walkthrough.webm'))
        b.close()
