"""Create an allowlisted, static Cloudflare Pages build outside the local web root."""
from pathlib import Path
import asyncio, gzip, hashlib, json, re, subprocess
from backend import server

def key(data):
    return hashlib.sha256(data).hexdigest()[:32]

def build():
    subprocess.run(['node','build.cjs'],check=True)
    out=Path('review/public')
    out.mkdir(parents=True,exist_ok=True)
    web=Path('web')
    files={}
    def emit(name,data,mime):
        dest=out/name
        dest.parent.mkdir(parents=True,exist_ok=True)
        dest.write_bytes(data)
        files['/'+name]=[dest.as_posix(),0,len(data),key(data),mime]
    catalog=asyncio.run(server.catalog())
    for model in catalog:
        data=gzip.compress(server.models()[model['key']].read_bytes(),compresslevel=3,mtime=0)
        model.update(parts=[],compressed=len(data))
        for i in range(0,len(data),729000):
            part=data[i:i+729000]
            model['parts'].append(key(part))
            emit('assets/'+key(part)+'.bin',part,'application/octet-stream')
        thumb=model['thumb'].lstrip('/')
        assert thumb.startswith('thumbs/')
        emit(thumb,(web/thumb).read_bytes(),'image/webp')
    emit('catalog',json.dumps(catalog).encode(),'application/json')
    emit('evaluation',b'[]','application/json')
    for name in ['style.css','workspace.css','motion.css','studio.css']:
        emit(name,(web/name).read_bytes(),'text/css')
    html=(web/'index.html').read_text().replace('<head>','<head><script>window.carePages=true</script>')
    emit('index.html',html.encode(),'text/html; charset=utf-8')
    emit('404.html',b'<a href="/">Return to CareGesture Micro</a>','text/html')
    pending=['app.js']
    while pending:
        name=pending.pop()
        if '/'+name in files:continue
        code=(web/name).read_bytes()
        pending.extend(x.decode() for x in re.findall(rb'\./((?:vision_bundle|chunk)-[A-Za-z0-9_-]+\.js)',code))
        emit(name,code,'application/javascript')
    for path in (web/'wasm').iterdir():
        if path.suffix=='.js':
            emit('wasm/'+path.name,path.read_bytes(),'application/javascript')
        elif path.suffix=='.wasm':
            data=gzip.compress(path.read_bytes(),compresslevel=9,mtime=0)
            print(path.name,len(data))
            emit('wasm/'+path.name+'.gzbin',data,'application/octet-stream')
    Path('review/pages-files.json').write_text(json.dumps(files))
    print(len(files),'public assets')

if __name__=='__main__':build()
