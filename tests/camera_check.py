"""Synthetic video and landmarks only. Real local websocket and recognition session."""
from pathlib import Path
exec(Path('tests/studio_check.py').read_text().split("with sync_playwright() as pw:")[0])
with sync_playwright() as pw:
    exe=next((Path.home()/'AppData/Local/ms-playwright/chromium-1260').rglob('chrome.exe'),None)
    b=pw.chromium.launch(executable_path=str(exe) if exe else None,args=['--disable-webgl'])
    p=b.new_page(reduced_motion='reduce')
    p.set_default_timeout(12000)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.route('https://**/*',lambda r:r.abort())
    p.route('**/vision_bundle-*.js',lambda r:r.fulfill(content_type='application/javascript',body="""
      export const FilesetResolver={forVisionTasks:async()=>({})}
      export const HandLandmarker={HAND_CONNECTIONS:[{start:0,end:9}],createFromOptions:async()=>({
        close(){},detectForVideo(){return {landmarks:window.hand?[Array.from({length:21},(_,i)=>({
          x:.3+(i%5)*.08,y:.8-i*.03,z:0
        }))]:[]}}
      })}
    """))
    p.add_init_script("""window.WebSocket=class extends WebSocket{constructor(...a){super(...a);window.ws=this}}
      window.hand=true
      window.deny=true
      window.light='#aaaaaa'
      navigator.mediaDevices.getUserMedia=async()=>{
        if(deny)throw new DOMException('denied','NotAllowedError')
        const c=document.createElement('canvas'),ctx=c.getContext('2d')
        c.width=320;c.height=240
        const s=c.captureStream(30)
        const id=setInterval(()=>{if(!s.active)return clearInterval(id)
          ctx.fillStyle=light;ctx.fillRect(0,0,320,240)},30)
        return s
      }""")
    p.goto(url+'?demo=1')
    def visible(t):p.get_by_text(t,exact=False).first.wait_for()
    def click(t):p.get_by_role('button',name=t,exact=True).first.click()
    click('Start camera')
    visible('Camera access denied')
    p.locator('.manual').get_by_text('Water').click()
    p.locator('.inbox .entry').first.wait_for()
    assert not client.get('/events?patient=Practice').json()
    p.evaluate('deny=false')
    click('Retry camera')
    visible('Hand model download')
    p.route('**/hand_landmarker.task',lambda r:r.fulfill(body='test'))
    click('Retry camera')
    click('Analysis')
    visible('21 / 21')
    p.get_by_label('Magnify index tip').check()
    p.evaluate("light='#111111'")
    visible('Poor lighting')
    p.evaluate("hand=false")
    visible('Tracking lost')
    assert not p.get_by_label('Magnify index tip').count()
    p.evaluate("hand=true;light='#aaaaaa';ws.close()")
    visible('Reconnecting')
    visible('Recognition reconnected')
    print('Denied camera, demo isolation, unavailable model, lens, lighting, hand loss and reconnect passed')
    click('Calibration')
    click('Record baseline')
    start=time.monotonic()
    p.get_by_text('Repeat baseline',exact=True).wait_for(timeout=26000)
    print('Baseline elapsed',round(time.monotonic()-start,2))
    assert time.monotonic()-start>=19.9
    assert not p.evaluate("localStorage.getItem('profile:Practice')")
    click('Analysis')
    click('Pause display')
    visible('Display paused')
    p.evaluate('hand=false')
    visible('Tracking lost')
    click('Return to live')
    print('Display pause independent of tracking passed')
    assert not errors,errors
    b.close()
