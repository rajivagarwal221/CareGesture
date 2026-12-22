from pathlib import Path
exec(Path('tests/studio_check.py').read_text().split("with sync_playwright() as pw:")[0])
exe=next((Path.home()/'AppData/Local/ms-playwright/chromium-1260').rglob('chrome.exe'),None)
pw=sync_playwright().start()
browser=pw.chromium.launch(executable_path=str(exe) if exe else None,args=['--enable-unsafe-swiftshader'])
page=browser.new_page(viewport=dict(width=1440,height=900))
page.route('https://**/*',lambda r:r.abort())
Path('review').mkdir(exist_ok=True)
page.goto(url)
