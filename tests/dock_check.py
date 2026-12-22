from pathlib import Path
exec(Path("tests/studio_check.py").read_text().split("with sync_playwright() as pw:")[0])
with sync_playwright() as pw:
    exe=next((Path.home()/'AppData/Local/ms-playwright/chromium-1260').rglob('chrome.exe'),None)
    browser=pw.chromium.launch(executable_path=str(exe) if exe else None,args=['--enable-unsafe-swiftshader'])
    p=browser.new_page(viewport={'width':1366,'height':768},reduced_motion='no-preference')
    p.set_default_timeout(30000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('https://**/*',lambda r:r.abort())
    p.add_init_script("""window.scans=0;window.flights=0;window.dust=0;
    new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{
      if(n.className==='scanWire')scans++;
      if(n.className==='modelTransfer')flights++;
    }))).observe(document,{subtree:true,childList:true});
    const draw=WebGL2RenderingContext.prototype.drawArrays
    WebGL2RenderingContext.prototype.drawArrays=function(mode,start,n){if(mode===0)dust=Math.max(dust,n);return draw.apply(this,arguments)}
    """)
    p.goto(url)
    p.wait_for_function('scans===1')
    p.locator('.skipReveal').evaluate_all('bs=>bs[0]?.click()')
    p.locator('.scanWire').wait_for(state='detached')
    dock=p.locator('.dock button')
    assert dock.count()==len(client.get('/catalog').json())
    p.wait_for_timeout(500)
    p.screenshot(path='review/dock-ready.png')
    print('intro & catalog',dock.count())
    dock.first.focus()
    y=p.evaluate('scrollY')
    p.keyboard.press('End')
    p.keyboard.press('Enter')
    p.wait_for_function("document.activeElement.matches('.dock button:last-child.chosen')")
    p.wait_for_timeout(650)
    assert p.evaluate('scrollY')==y
    delta=p.evaluate("""()=>{let a=document.querySelector('.dock').getBoundingClientRect(),b=document.activeElement.getBoundingClientRect();return (b.right+b.left-a.left-a.right)/2}""")
    print('end delta',delta)
    assert abs(delta)<2
    p.keyboard.press('Home')
    p.keyboard.press('Enter')
    p.locator('.loading').wait_for(state='hidden')
    p.wait_for_timeout(800)
    print('keyboard')
    routes=[]
    p.route('**/model/*brain*',lambda r:routes.append(r))
    dock.nth(1).click()
    p.locator('.loading button').wait_for()
    assert p.locator('.previousModel').count()==1
    p.locator('.loading button').click()
    p.wait_for_timeout(350)
    assert len(routes)==2
    routes[0].abort()
    routes[-1].abort()
    p.get_by_text('Model unavailable',exact=False).wait_for()
    p.unroute('**/model/*brain*')
    p.locator('.loading button').click()
    dock.first.click()
    p.locator('.loading').wait_for(state='hidden')
    p.wait_for_timeout(900)
    assert p.locator('.title').inner_text()=='Heart'
    print('slow, retry, stale load')
    p.get_by_title('Presentation orbit').click()
    dock.nth(1).click()
    p.locator('.viewer.present').wait_for(state='detached')
    p.locator('.loading').wait_for(state='hidden')
    p.wait_for_timeout(1200)
    assert p.evaluate("scans===1 && flights>0 && dust===0")
    assert not p.locator('.previousModel,.scanWire,.modelTransfer,.skipReveal').count()
    print('presentation',p.evaluate('[scans,flights,dust]'))
    assert p.get_by_title('Presentation orbit').is_visible()
    p.locator('.library').get_by_text('View all').click()
    p.locator('.dialog input').first.fill('Vessel branches')
    assert p.locator('.catalog button').count()==1
    p.locator('.catalog button').first.click()
    p.locator('.manual').get_by_text('Water',exact=True).click()
    p.locator('.inbox .entry').first.wait_for()
    assert not errors,errors
    browser.close()
