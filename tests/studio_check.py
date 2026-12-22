from pathlib import Path
import sys,threading,time,socket,uvicorn
from playwright.sync_api import sync_playwright
from backend import server
from tests.test_local import isolated
client=isolated()
sock=socket.socket()
sock.bind(('127.0.0.1',0))
url='http://127.0.0.1:%s/'%sock.getsockname()[1]
service=uvicorn.Server(uvicorn.Config(server.app,log_level='error'))
threading.Thread(target=service.run,kwargs={'sockets':[sock]},daemon=True).start()
while not service.started:time.sleep(.05)
probe="""()=> {
 const c=document.querySelector('.stage canvas'),d=document.createElement('canvas'),r=c.getBoundingClientRect()
 d.width=c.width;d.height=c.height
 const ctx=d.getContext('2d')
 ctx.drawImage(c,0,0)
 const pixels=ctx.getImageData(0,0,d.width,d.height).data
 const panels=Array.from(document.querySelectorAll('.top,.tools,.poses,.fullWater,.selection')).map(e=>e.getBoundingClientRect()).filter(p=>p.width>0)
 let x0=d.width,y0=d.height,x1=0,y1=0,n=0,white=0,luma=0,over=0
 for(let i=3;i<pixels.length;i+=4){
   if(pixels[i]<40)continue
   const x=(i>>2)%d.width,y=Math.floor((i>>2)/d.width)
   x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
   if(panels.some(p=>x+r.left>=p.left&&x+r.left<=p.right&&y+r.top>=p.top&&y+r.top<=p.bottom))over++
   n++;luma+=(pixels[i-3]*.21+pixels[i-2]*.72+pixels[i-1]*.07)
   if(Math.min(pixels[i-3],pixels[i-2],pixels[i-1])>248)white++
 }
 return [Math.round(luma/n),Math.round(white/n*1000)/10,Math.min(x0,y0,d.width-x1-1,d.height-y1-1),over,x1-x0,y1-y0]
}"""
with sync_playwright() as pw:
 exe=next((Path.home()/'AppData/Local/ms-playwright/chromium-1260').rglob('chrome.exe'),None)
 browser=pw.chromium.launch(executable_path=str(exe) if exe else None,args=['--enable-unsafe-swiftshader'])
 p=browser.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
 p.route('https://**/*',lambda r:r.abort())
 p.on('pageerror',lambda e:print(str(e)[:500]))
 p.on('console',lambda m:print(m.text[:600]) if m.type=='error' else None)
 p.set_default_timeout(60000)
 if 'fx' in sys.argv:
    # Exercise the hardware branch in a software browser for shader validation.
    p.add_init_script("""Object.defineProperty(navigator,'hardwareConcurrency',{value:8});
    Object.defineProperty(navigator,'deviceMemory',{value:8});
    const get=WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter=function(k){return k===37446?'test GPU':get.call(this,k)};
    const compile=WebGL2RenderingContext.prototype.shaderSource;
    WebGL2RenderingContext.prototype.shaderSource=function(shader,s){if(s.includes('distanceAt'))window.hasFX=true;return compile.call(this,shader,s)}""")
 if 'theme' in sys.argv:
    p.emulate_media(color_scheme='dark')
    p.add_init_script('''if(!localStorage.getItem("cg.visual"))localStorage.setItem("cg.visual",JSON.stringify({theme:"Dark",quality:"Economy"}))''')
 p.goto(url)
 p.locator('.loading').wait_for(state='hidden')
 issues=[]
 def check(name):
    p.wait_for_timeout(300)
    metrics=p.evaluate(probe)
    print(name,metrics,flush=True)
    if not metrics[0] or metrics[2]<2 or metrics[3]:issues.append(name)
    if 'tune' in sys.argv or name in issues or name=='Heart-desktop':
        p.locator('.viewer').screenshot(path='review/studio-'+name+'.png')
 if 'fx' in sys.argv:
    p.get_by_title('Presentation orbit').click()
    p.wait_for_function('window.hasFX')
    check('Heart-orbit')
    p.locator('.viewer').screenshot(path='review/studio-Heart-orbit.png')
    p.get_by_title('Stop orbit').click()
    p.locator('.viewer.present').wait_for(state='detached')
 if 'theme' in sys.argv:
    for theme in ['Light','Dark','System','Light']:
        p.wait_for_function("v=>document.documentElement.dataset.theme===v", arg='Dark' if theme=='System' else theme)
        assert p.evaluate("JSON.parse(localStorage.getItem('cg.visual')).quality")=='Economy'
        print(theme,p.evaluate("getComputedStyle(document.body).backgroundColor"))
        if theme=='Light':
            assert p.evaluate("getComputedStyle(document.body).backgroundColor")=='rgb(255, 255, 255)'
            if p.evaluate('sessionStorage.checked'):break
            p.evaluate("sessionStorage.checked='yes'")
            p.screenshot(path='review/light-dark-os.png')
        p.locator('header .line button').last.click()
        p.locator('label').filter(has_text='Theme').locator('select').select_option({'Light':'Dark','Dark':'System','System':'Light'}[theme])
        p.reload()
    browser.close()
    sys.exit()
 if 'requests' in sys.argv:
    for w,h in [(1024,768),(1280,800),(1366,768),(390,844)]:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(350)
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
        water=p.locator('.manual').get_by_role('button',name='Water',exact=True)
        assert water.bounding_box()['y']+water.bounding_box()['height']<=h
        check('Heart-'+str(w))
        if w==1366:
            water.click()
            p.locator('.inbox .entry').first.wait_for()
            p.screenshot(path='review/reference-request.png')
            assert p.locator('.inbox .entry').first.bounding_box()['y']<h
    browser.close()
    assert not issues
    sys.exit()
 if 'reference' in sys.argv:
    for w,h in [(1440,900),(1366,768),(390,844)]:
        p.set_viewport_size({'width':w,'height':h})
        check('Heart-'+str(w))
        p.screenshot(path='review/reference-'+str(w)+'.png')
    p.set_viewport_size({'width':1440,'height':900})
 for i in ([0,3,1] if 'tune' in sys.argv else range(p.locator('.dock button').count())):
    btn=p.locator('.dock button').nth(i)
    name=btn.get_attribute('title')
    if i:btn.click()
    p.locator('.loading').wait_for(state='hidden')
    check(name+'-desktop')
    if 'tune' in sys.argv:continue
    if 'poses' in sys.argv:
        for preset in ['Back','Side','Front']:
            p.locator('.poses').get_by_text(preset).click()
            check(name+'-'+preset)
    p.get_by_title('Fullscreen').click()
    p.wait_for_function('!!document.fullscreenElement')
    check(name+'-full')
    p.evaluate('document.exitFullscreen()')
    p.set_viewport_size({'width':390,'height':844})
    check(name+'-mobile')
    p.set_viewport_size({'width':1440,'height':900})
 browser.close()
 print('Issues:',issues)
 assert not issues

