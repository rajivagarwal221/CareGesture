import json,struct,sqlite3,time,asyncio
from pathlib import Path
from fastapi import FastAPI,WebSocket,WebSocketDisconnect,HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from .recognition import Session,actions
app=FastAPI()
root=Path(__file__).resolve().parents[1]
data_dir=root/"data"
data_dir.mkdir(exist_ok=True)
db=sqlite3.connect(data_dir/'care.sqlite')
db.row_factory=sqlite3.Row
db.execute('create table if not exists events(id integer primary key,patient,kind,stamp,status,source,confidence,location,gesture)')
names={'realistic_human_heart_-_diagram':'Heart','human_brain':'Brain','realistic_human_lungs':'Lungs','Full_Skeletal_System_Precision':'Skeleton','Digestive_Tract_Precision':'Digestive tract','Spine_System':'Spine','Eye_Ear_System':'Eyes & ears','Thyroid_System':'Thyroid','Full_Skeletal_System':'Skeleton · classic'}
def models():
    return {p.stem:p for d in [root,root/'3D models'] for p in d.glob('*.glb')}
@app.get('/catalog')
async def catalog():
    out=[]
    for key,p in models().items():
        try:
            with p.open('rb') as f:
                magic,v,size,n,t=struct.unpack('<4s4I',f.read(20))
                assert magic==b'glTF' and size==p.stat().st_size and v==2
                info=json.loads(f.read(n))
            labels=[x.get('name','Mesh '+str(i)) for i,x in enumerate(info['nodes']) if 'mesh' in x]
            title=names.get(key,key.replace('_',' ').capitalize())
            if title=='Heart': labels=['Vessel branches' if 'Branches' in x else 'Heart body' for x in labels]
            if title=='Brain':labels=['Brain']
            if title=='Lungs':labels=['Lungs · mesh '+str(i+1) for i in range(len(labels))]
            preview=root/(key+'.png')
            thumb=root/'web'/'thumbs'/(key+'.webp')
            out.append(dict(key=key,title=title,labels=labels,size=size,thumb='/thumbs/'+thumb.name if thumb.exists() else '/preview/'+key if preview.exists() else '',category={'Heart':'Cardiovascular','Brain':'Nervous','Lungs':'Respiratory','Eyes & ears':'Visual and auditory','Skeleton':'Skeletal','Spine':'Spinal'}.get(title,title),angle=0))
        except Exception as e: print(p,e)
    return sorted(out,key=lambda x:list(names).index(x['key']) if x['key'] in names else 99)
@app.get('/model/{key}')
async def model(key:str):
    if key not in models():raise HTTPException(404)
    return FileResponse(models()[key])
@app.get('/preview/{key}')
async def preview(key:str):
    if key not in models():raise HTTPException(404)
    return FileResponse(root/(key+'.png'))
@app.get('/evaluation')
async def evaluation():
    p=root/'evaluation.json'
    return json.loads(p.read_text()) if p.exists() else []
def add(patient,kind,source,confidence=None,gesture=None):
    if kind not in actions:raise HTTPException(400)
    if db.execute('select id from events where patient=? and kind=? and stamp>?',(patient,kind,time.time()-30)).fetchone():return False
    db.execute("insert into events values(NULL,?,?,?,'Pending',?,?,NULL,?)",(patient,kind,time.time(),source,confidence,gesture))
    db.commit()
    return True
@app.get('/events')
async def events(patient:str):
    return [dict(r) for r in db.execute('select * from events where patient=? order by id desc',(patient,))]
@app.post('/events')
async def manual(data:dict):
    return add(data['patient'],data['kind'],'Manual')
@app.patch('/events/{i}')
async def update(i:int,data:dict):
    if 'location' in data:
        location=data['location']
        if not isinstance(location,str) or not location.strip() or len(location)>240:
            raise HTTPException(400)
        result=db.execute("update events set location=? where id=? and kind='Discomfort' and (? is null or patient=?)",
                          (location.strip(),i,data.get('patient'),data.get('patient')))
        if result.rowcount!=1:
            db.rollback()
            raise HTTPException(404)
    elif data.get('status') in ['Acknowledged','Resolved']:db.execute('update events set status=? where id=?',(data['status'],i))
    else: raise HTTPException(400)
    db.commit()
@app.websocket('/stream')
async def stream(ws:WebSocket):
    await ws.accept()
    s=Session()
    try:
        while True:
            data=await ws.receive_json()
            result=s.process(data)
            if result.get('send'):result['created']=add(data['patient'],result['kind'],'Gesture',result['confidence'],result['gesture'])
            await ws.send_json(result)
    except WebSocketDisconnect:pass
app.mount('/',StaticFiles(directory=root/'web',html=True))
if __name__=='__main__':
    from .launch import main
    main(app, browser=False)
