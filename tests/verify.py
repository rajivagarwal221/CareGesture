from pathlib import Path
import sys, subprocess, base64
if 'models' in sys.argv:
    subprocess.run(['node','build.cjs','--checks'],check=True)
if 'motion' in sys.argv:
    raise SystemExit(subprocess.call([sys.executable,'-u','-m','tests.motion_check']))
exec(Path('tests/studio_check.py').read_text().split("with sync_playwright() as pw:")[0])
models=client.get('/catalog').json()
with sync_playwright() as pw:
    exe=next((Path.home()/'AppData/Local/ms-playwright/chromium-1260').rglob('chrome.exe'),None)
    browser=pw.chromium.launch(executable_path=str(exe) if exe else None,args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1440,'height':930})
    page.route('https://**/*',lambda r:r.abort())
    Path('review').mkdir(exist_ok=True)
    page.on('pageerror',lambda e:print(e))
    page.goto(url)
    if 'models' in sys.argv:
        for model in models:
            data=page.evaluate("""async m=>{let {mount}=await import('/check.js');let d=document.createElement('div');d.style='width:480px;height:480px';document.body.append(d);return new Promise((resolve,reject)=>{let v=mount(d,m,()=>{},s=>{if(s=='Model unavailable')reject(s);if(!s){let url=d.firstChild.toDataURL('image/webp',.93);v.dispose();d.remove();resolve(url.split(',')[1])}})})}""",model)
            print(model['key'],len(data),flush=True)
            Path('web/thumbs/'+model['key']+'.webp').write_bytes(base64.b64decode(data))
    else:
        page.wait_for_timeout(2500)
        page.screenshot(path='review/desktop-current.png',full_page=True)
        page.set_viewport_size({'width':390,'height':844})
        page.wait_for_timeout(600)
        page.screenshot(path='review/mobile-current.png')
        page.set_viewport_size({'width':1400,'height':900})
        page.set_default_timeout(30000)
        def click(name): page.get_by_role('button',name=name,exact=True).first.click()
        page.get_by_title('Fullscreen',exact=True).click()
        page.wait_for_function('!!document.fullscreenElement')
        page.get_by_title('Structures',exact=True).click()
        page.get_by_role('dialog').wait_for()
        page.wait_for_function('!document.fullscreenElement')
        page.keyboard.press('Escape')
        page.get_by_role('dialog').wait_for(state='hidden')
        page.locator('.manual').get_by_text('Discomfort').click()
        click('Specify location')
        page.locator('.dock button').nth(3).click()
        page.locator('.loading').wait_for(state='hidden')
        page.get_by_title('Structures',exact=True).click()
        page.get_by_placeholder('Search anatomy').fill('Atlas')
        page.locator('.mesh').first.click()
        click('Review')
        assert not client.get('/events?patient=Patient%2001').json()[0]['location']
        click('Confirm location')
        page.get_by_text('Reported location',exact=False).first.wait_for()
        click('Acknowledge')
        click('Resolve')
        click('History')
        page.locator('.history .requestStatus',has_text='Resolved').first.wait_for()
        assert client.get('/events?patient=Patient%2001').json()[0]['status']=='Resolved'
        click('Calibration')
        click('Analysis')
        click('Overview')
        print('Browser workflow passed')
    browser.close()

