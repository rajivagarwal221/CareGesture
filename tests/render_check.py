"""Count distinct WebGL drawing frames in a single isolated headless tab."""
from pathlib import Path
exec(Path('tests/studio_check.py').read_text().split("with sync_playwright() as pw:")[0])
with sync_playwright() as pw:
    exe=next((Path.home()/'AppData/Local/ms-playwright/chromium-1260').rglob('chrome.exe'),None)
    browser=pw.chromium.launch(executable_path=str(exe) if exe else None,args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport=dict(width=1366,height=768),reduced_motion='reduce')
    page.route('https://**/*',lambda r:r.abort())
    page.add_init_script("""let current=0
      const raf=window.requestAnimationFrame.bind(window)
      window.requestAnimationFrame=f=>raf(t=>{current=t;f(t)})
      window.framesDrawn=new Set()
      for(const key of ['drawElements','drawArrays']){
        const proto=WebGL2RenderingContext.prototype,fn=proto[key]
        proto[key]=function(...args){
          if(this.canvas.closest('.stage'))framesDrawn.add(current)
          return fn.apply(this,args)
        }
      }""")
    if 'economy' in sys.argv:
        page.add_init_script("localStorage.setItem('cg.visual',JSON.stringify({quality:'Economy'}))")
    print('Idle browser cadence',page.evaluate('''()=>new Promise(resolve=>{
      let n=0,start=performance.now()
      function tick(t){if(++n===60)resolve(60000/(t-start));else requestAnimationFrame(tick)}
      requestAnimationFrame(tick)})'''))
    page.goto(url)
    page.get_by_title('Play animation').click()
    page.wait_for_timeout(1800)
    print(browser.version,page.evaluate("""()=>{
      const c=document.querySelector('.stage canvas'),gl=c.getContext('webgl2')
      return [gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        navigator.hardwareConcurrency,c.width,c.height,document.documentElement.hasAttribute('data-slow')]
    }"""))
    def measure(ms):
        page.evaluate('framesDrawn.clear();window.begin=performance.now()')
        page.wait_for_timeout(ms)
        return page.evaluate('()=>[framesDrawn.size,(performance.now()-begin)/1000]')
    count,seconds=measure(5000)
    print(count,seconds,round(count/seconds,1),'draw frames/s')
    print('Reduced effects',page.evaluate("document.documentElement.hasAttribute('data-slow')"))
    assert count>0
    page.locator('nav').get_by_text('History').click()
    page.wait_for_timeout(800)
    hidden=measure(1300)
    print('Hidden stage',hidden)
    assert hidden[0]==0
    browser.close()
