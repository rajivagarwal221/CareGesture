from pathlib import Path
exec(Path('capture.py').read_text().split('page.locator(')[0])
page.set_default_timeout(60000)
page.locator('.loading').wait_for(state='hidden')
page.get_by_title('Pause animation').click()
def read(selector,pseudo=None):
 return page.eval_on_selector(selector,"(e,p)=>{let c=getComputedStyle(e,p);return [c.fontSize,c.lineHeight,c.backgroundColor,c.backdropFilter,c.backgroundImage,c.color]}",pseudo)
for sel,size in [('body',['15px','22px']),('.title',['26px','32px']),('h2',['17px','24px']),('.top small',['13px','18px'])]:
 print(sel,read(sel)[:2]);assert read(sel)[:2]==size
for sel in ['.tools','.motion','.poses','.library','nav']:
 pseudo='::before' if sel=='nav' else None
 page.locator(sel).hover(position={'x':12,'y':14})
 a=read(sel,pseudo)
 print(sel,a[2:5])
 assert '20px' in a[3] and 0.76 <= float(a[2].split(',')[-1][:-1]) <= 0.88 and '-100px' not in a[4]
page.locator('.dock button').nth(3).click()
page.locator('.loading').wait_for(state='hidden')
page.wait_for_timeout(800)
page.screenshot(path='review/glass-skeleton.png')
page.evaluate("document.documentElement.dataset.opaque='true'")
assert read('.tools')[2:4]==['rgb(255, 255, 255)','none']
page.screenshot(path='review/glass-opaque.png')
page.evaluate("document.documentElement.dataset.opaque='false'")
page.emulate_media(forced_colors='active')
assert read('.tools')[3]=='none'
print('Opaque and forced colors passed')
browser.close()
pw.stop()

