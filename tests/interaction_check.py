from pathlib import Path
exec(Path('tests/studio_check.py').read_text().split("with sync_playwright() as pw:")[0])
with sync_playwright() as pw:
    exe=next((Path.home()/'AppData/Local/ms-playwright/chromium-1260').rglob('chrome.exe'),None)
    b=pw.chromium.launch(executable_path=str(exe) if exe else None,args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport=dict(width=1366,height=768))
    p.route('https://**/*',lambda r:r.abort())
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(16000)
    p.add_init_script("""window.counters={arrivals:0,pending:0,ripple:0,checks:0,spoken:0}
    const animate=Element.prototype.animate
    Element.prototype.animate=function(...args){
     if(this.matches('.queue .entry'))counters.arrivals++
     if(this.matches('.notificationCount'))counters.pending++
     if(this.matches('.requestWave'))counters.ripple++
     if(this.matches('.requestStatus svg'))counters.checks++
     return animate.apply(this,args)
    }
    speechSynthesis.speak=()=>counters.spoken++
    """)
    p.goto(url)
    p.locator('.loading').wait_for(state='hidden')
    p.get_by_title('Pause animation').click()
    def dialog(title,focus):
        p.get_by_title(title,exact=True).click()
        p.locator('.dialog').wait_for()
        assert p.evaluate("sel=>document.activeElement.matches(sel)",focus),title
        p.locator('.dialog button[title=Close]').focus()
        p.keyboard.press('Shift+Tab')
        assert p.evaluate("document.activeElement.closest('.dialog')!==null")
        p.keyboard.press('Tab')
        assert p.evaluate("document.activeElement.title==='Close'")
        p.keyboard.press('Escape')
        p.locator('.dialog').wait_for(state='detached')
        assert p.evaluate('document.activeElement.title')==title
    dialog('Patient settings','input[name=patient]')
    dialog('Structures','input[placeholder="Search anatomy"]')
    dialog('Notifications','button[title=Close]')
    print('Focus and keyboard pass')
    p.locator('.manual').get_by_text('Water',exact=True).click()
    entry=p.locator('.queue .entry').first
    entry.wait_for()
    stamp=entry.locator('p').first.inner_text()
    p.wait_for_timeout(3100)
    assert entry.locator('p').first.inner_text()==stamp
    assert p.evaluate('counters')==dict(arrivals=1,pending=1,ripple=1,checks=0,spoken=0),p.evaluate('counters')
    p.get_by_title('Notifications').click()
    p.locator('.noticeTitle').first.click()
    p.wait_for_timeout(350)
    p.screenshot(path='review/notifications.png')
    p.locator('.noticeBody button').first.click()
    p.get_by_text('0 pending · 1 total').wait_for()
    assert p.locator('.notificationCount').count()==0
    p.keyboard.press('Escape')
    assert entry.locator('p').first.inner_text()==stamp
    assert p.evaluate('counters.checks')>=1
    p.get_by_title('Patient settings').click()
    p.get_by_text('Speak new requests on this device').locator('input').check()
    p.keyboard.press('Escape')
    client.post('/events',json=dict(patient='Patient 01',kind='Food'))
    p.wait_for_function('counters.spoken===1')
    print('Live events',p.evaluate('counters'))
    p.emulate_media(reduced_motion='reduce')
    p.wait_for_function("document.documentElement.dataset.reduce==='true'")
    for w in [1440,1280,1024,390,320]:
        p.set_viewport_size(dict(width=w,height=840))
        p.wait_for_timeout(220)
        assert p.evaluate("document.body.scrollWidth<=innerWidth"),w
        assert p.evaluate("document.querySelector('header .notifications').getBoundingClientRect().right<=innerWidth"),w
    p.locator('.manual').get_by_text('Comfort',exact=True).click()
    p.wait_for_function('counters.spoken===2')
    assert p.evaluate('counters.ripple===1 && counters.arrivals===2 && counters.pending===2'),p.evaluate('counters')
    p.get_by_title('Notifications').click()
    p.locator('.noticeTitle').first.click()
    assert p.evaluate("document.getAnimations().length===0")
    assert p.locator('.toast').count()==0
    assert 'Comfort' in p.locator('.noticeFeedback').inner_text()
    p.screenshot(path='review/notifications-mobile.png')
    p.keyboard.press('Escape')
    p.emulate_media(reduced_motion='no-preference')
    p.get_by_title('Patient settings').click()
    p.get_by_text('Reduce motion',exact=True).locator('input').check()
    p.keyboard.press('Escape')
    p.reload()
    p.locator('.loading').wait_for(state='hidden')
    assert p.evaluate("document.documentElement.dataset.reduce==='true' && document.getAnimations().length===0")
    assert p.get_by_title('Play animation').count()==1
    print('Reduced motion and layout',errors)
    assert not errors
    b.close()
