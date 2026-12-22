"""Exercise manual actions and persisted accessibility choices without WebGL."""
from pathlib import Path
exec(Path('tests/studio_check.py').read_text().split("with sync_playwright() as pw:")[0])
with sync_playwright() as pw:
    exe=next((Path.home()/'AppData/Local/ms-playwright/chromium-1260').rglob('chrome.exe'),None)
    browser=pw.chromium.launch(executable_path=str(exe) if exe else None,args=['--disable-webgl'])
    page=browser.new_page(viewport=dict(width=320,height=700))
    page.route('https://**/*',lambda r:r.abort())
    page.set_default_timeout(6000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    page.get_by_title('Patient settings').click()
    for name in ['Higher contrast','Larger text','Reduce transparency','Reduce motion']:
        page.get_by_label(name,exact=True).check()
    page.keyboard.press('Escape')
    page.reload()
    page.wait_for_selector('html[data-large=true][data-opaque=true][data-contrast=true][data-reduce=true]')
    for w,h in [(320,700),(390,844),(720,450),(844,390),(1024,768)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.locator('.railSwitch button').first.click()
        page.get_by_text('Start camera',exact=True).first.wait_for()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
        page.keyboard.press('Escape')
        page.locator('.railSwitch button').last.click()
        page.locator('.queue').wait_for()
        page.keyboard.press('Escape')
    page.set_viewport_size(dict(width=320,height=700))
    page.locator('.manual').get_by_text('Water').press('Enter')
    page.locator('.queue .entry').first.wait_for()
    page.locator('nav').get_by_text('History').click()
    page.locator('.history .entry').first.wait_for()
    page.locator('.filters select').first.select_option('Food')
    page.get_by_text('No matching requests').wait_for()
    page.get_by_text('Clear filters').click()
    page.locator('.history .entry').first.wait_for()
    assert not errors,errors
    print('Preferences, drawers, keyboard Water and History filter passed without WebGL.')
    browser.close()
