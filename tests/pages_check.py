"""Compare hosted DSP with Python, then exercise staged Pages files without a backend."""
import json, subprocess, threading, gzip, hashlib, sys
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import numpy as np
from playwright.sync_api import sync_playwright
from backend.recognition import Session

def samples():
    stream=[]
    for i in range(240):
        points=np.zeros((21,3))
        points[9,1]=1
        points[8,1]=0 if i<40 else .3 if i<90 or i>=150 else .03*np.sin(i*2*np.pi*6/30)
        stream.append(dict(time=i/30,active=i>=150,points=points.tolist()))
    s=Session()
    data=[s.process(x) for x in stream]
    profile=dict(base=[data[35]['feature']]*20,map={'Index lift':'Assistance'},samples={'Index lift':[data[85]['feature']]*3},noise=0)
    s.process({'profile':profile})
    results=[s.process(x) for x in stream]
    js="""const session=require('./review/compare.cjs').browserSession()
    const {stream,profile}=JSON.parse(require('fs').readFileSync(0,'utf8'))
    console.log(JSON.stringify(stream.map(x=>session(x.time,x.points,profile,x.active))))"""
    other=json.loads(subprocess.check_output(['node','-e',js],input=json.dumps(dict(stream=stream,profile=profile)).encode()))
    for a,b in zip(results,other):
        assert a['gesture']==b['gesture'] and a.get('send',False)==b.get('send',False)
        if 'feature' in a:
            for key in ['feature','spectra','filtered','motion']:
                np.testing.assert_allclose(a[key],b[key],atol=1e-8)
    assert sum(bool(x.get('send')) for x in results)==1
    print('Matched 240 synthetic frames, one stable request')

class Static(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def verify():
    root=Path('review/public')
    models=json.loads((root/'catalog').read_bytes())
    for m in models:
        raw=gzip.decompress(b''.join((root/'assets'/(k+'.bin')).read_bytes() for k in m['parts']))
        assert raw==(Path('3D models')/(m['key']+'.glb')).read_bytes()
    print('Byte-identical GLBs',len(models))
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Static,directory=str(root)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        exe=next((Path.home()/'AppData/Local/ms-playwright/chromium-1260').rglob('chrome.exe'),None)
        browser=pw.chromium.launch(executable_path=str(exe) if exe else None,args=['--enable-unsafe-swiftshader'])
        page=browser.new_page(viewport=dict(width=1366,height=768),reduced_motion='reduce')
        errors=[]
        page.route('https://**/*',lambda r:r.abort())
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('websocket',lambda ws:errors.append(ws.url))
        page.on('request',lambda r:errors.append(r.url) if '/events' in r.url else None)
        page.goto('http://127.0.0.1:%s/'%server.server_port)
        page.get_by_title('Play animation').wait_for()
        assert page.locator('.dock button').count()==len(models)
        page.locator('.manual').get_by_text('Water').click()
        page.locator('.inbox .entry').first.wait_for()
        page.get_by_role('button',name='Acknowledge',exact=True).first.click()
        page.get_by_role('button',name='Resolve',exact=True).first.click()
        page.reload()
        page.get_by_text('No pending requests').first.wait_for()
        page.get_by_title('Play animation').wait_for()
        for i in range(1,len(models)):
            page.locator('.dock button').nth(i).click()
            page.locator('.loading').wait_for(state='hidden',timeout=90000)
            page.wait_for_timeout(300)
            assert page.locator('.stage canvas').count()
            print(models[i]['title'])
        assert not errors, errors
        browser.close()
    server.shutdown()

if __name__=='__main__':
    subprocess.run(['node','build.cjs','--checks'],check=True)
    samples()
    verify()
