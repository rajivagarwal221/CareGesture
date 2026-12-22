from pathlib import Path
import sys
exec(Path('verify.py').read_text().split("    import sys")[0].replace('with sync_playwright() as pw:', 'pw=sync_playwright().start()\nif True:'))
page.locator('.loading').wait_for(state='hidden',timeout=60000)
page.get_by_title("Pause animation").click()
for w,h in [(1440,900),(1366,768),(1024,768),(390,844),(320,700)]:
 page.set_viewport_size({'width':w,'height':h})
 page.wait_for_timeout(350)
 print(w,page.evaluate('[document.body.scrollWidth,document.querySelector(".manual").getBoundingClientRect().bottom]'))
 page.screenshot(path=f'review/{sys.argv[1]}-{w}.png',full_page=w>600)
browser.close()
pw.stop()
