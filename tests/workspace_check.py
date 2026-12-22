from pathlib import Path
exec(Path('tests/studio_check.py').read_text().split("with sync_playwright() as pw:")[0])
tag=sys.argv[1]
out=Path('review/workspace')
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
 exe=next((Path.home()/'AppData/Local/ms-playwright/chromium-1260').rglob('chrome.exe'),None)
 b=pw.chromium.launch(executable_path=str(exe),args=['--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
 p.route('https://**/*',lambda r:r.abort())
 p.set_default_timeout(30000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url)
 p.locator('.loading').wait_for(state='hidden')
 def snap(name):
    p.wait_for_timeout(350)
    p.screenshot(path=str(out/(tag+'-'+name+'.png')))
    dims=p.evaluate("""()=>[innerWidth,document.body.scrollWidth,...Array.from(document.querySelectorAll('.manual button'),e=>Math.round(e.getBoundingClientRect().height))]""")
    print(name,dims,flush=True)
    if tag!='before' and (dims[0]!=dims[1] or min(dims[2:])<48):errors.append(name)
 for w,h in [(1440,900),(1366,768),(1024,768),(390,844),(320,700),(844,390),(720,450)]:
    p.set_viewport_size(dict(width=w,height=h))
    snap(str(w))
    if w in (1024,390) and tag!='before':
       assert p.locator('.dock').evaluate("e=>e.getBoundingClientRect().bottom<=document.querySelector('.manual').getBoundingClientRect().top")
       if w==1024:assert p.locator('.tools').evaluate('e=>e.scrollHeight<=e.clientHeight')

 p.set_viewport_size(dict(width=1440,height=900))
 p.get_by_title('Structures',exact=True).click()
 p.locator('.mesh').first.click()
 p.wait_for_timeout(550)
 p.locator('.viewer').screenshot(path=str(out/(tag+'-mesh.png')))
 p.locator('.tools').screenshot(path=str(out/(tag+'-glass.png')))
 p.locator('.manual').get_by_text('Water',exact=True).click()
 p.locator('.inbox .entry').first.wait_for()
 p.wait_for_timeout(3600)
 snap('pending')
 p.get_by_title('Patient settings').click()
 p.locator('label').filter(has_text='Theme').locator('select').select_option('Dark')
 p.keyboard.press('Escape')
 snap('dark')
 if tag!='before':
    for w,h in [(320,720),(390,844),(1024,768),(844,390)]:
       p.set_viewport_size(dict(width=w,height=h))
       for name in ['Calibration','Analysis','History','Overview']:
          p.locator('nav').get_by_text(name,exact=True).click()
          snap(str(w)+name)
 print('Issues',errors)
 b.close()
 assert not errors
