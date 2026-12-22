from pathlib import Path
import sys
exec(Path('capture.py').read_text().split("page.locator(")[0])
page.set_default_timeout(45000)
page.locator('.loading').wait_for(state='hidden')
page.get_by_title('Pause animation').click()
before='before' in sys.argv
def measure(w,h,name):
    page.set_viewport_size({'width':w,'height':h})
    page.wait_for_timeout(400)
    result=page.evaluate("""()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect()
      const rail=box('.manual')
      return [box('header').height,box('.brand').left,box('.grid').left,box('.left').width,box('.middle').width,box('.right').width,box('.right').left-box('.middle').right,rail.bottom,box('.bottom').bottom,document.body.scrollWidth]
    }""")
    print(w,name,result,flush=True)
    page.screenshot(path=f"review/overview-{'before' if before else 'after'}-{w}-{name}.png")
    if not before:
        assert result[:3]==[72,32,32] and result[6]==20 and result[-1]==w
        assert result[7]<=h and result[4]>max(result[3],result[5])
        if w==1440: assert result[3:6]==[292,740,304] and result[8]<=900
        if w==1280: assert result[3]==result[5]==248
    return result
for width,height in [(1440,900),(1280,800),(1366,768)]:
    idle=measure(width,height,'idle')
for name in ['Water','Food','Comfort','Assistance','Discomfort']:
    page.locator('.manual').get_by_role('button',name=name,exact=True).click()
    page.locator('.inbox .entry').filter(has_text=name).first.wait_for()
page.wait_for_timeout(3600)
busy=measure(1366,768,'pending')
if not before:
    assert idle[7]==busy[7]
    assert page.evaluate("""()=>{
      const queue=document.querySelector('.inbox')
      const first=queue.querySelector('.entry').getBoundingClientRect()
      return queue.scrollHeight>queue.clientHeight && first.bottom<=queue.getBoundingClientRect().bottom+1 &&
      [...document.querySelectorAll('.manual button')].every(b=>{const r=b.getBoundingClientRect();return r.bottom<=innerHeight && r.height>=48 && b.contains(document.elementFromPoint(r.x+20,r.y+20))})
    }""")
    page.evaluate("() => {navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError')}}")
    page.get_by_role('button',name='Start camera').click()
    page.get_by_role('button',name='Retry camera').wait_for()
    assert measure(1366,768,'denied')[7]==busy[7]
browser.close()
pw.stop()
