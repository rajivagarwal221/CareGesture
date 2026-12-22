import sqlite3,unittest
import numpy as np
from fastapi.testclient import TestClient
from backend import server
from backend.recognition import Session

def isolated():
    db=sqlite3.connect(':memory:',check_same_thread=False)
    db.row_factory=sqlite3.Row
    db.execute(server.db.execute("select sql from sqlite_master where name='events'").fetchone()[0])
    server.db.close()
    server.db=db
    return TestClient(server.app)
class Checks(unittest.TestCase):
    def test_requests(self):
        c=isolated()
        body=dict(patient='test',kind='Discomfort')
        assert c.post('/events',json=body).json()
        assert not c.post('/events',json=body).json()
        for status in ['Acknowledged','Resolved']:
            c.patch('/events/1',json=dict(status=status))
            assert c.get('/events?patient=test').json()[0]['status']==status
        c.patch('/events/1',json=dict(location='Heart'))
        assert c.get('/events?patient=test').json()[0]['location']=='Heart'
        assert c.get('/events?patient=other').json()==[]
        with c.websocket_connect('/stream') as ws:
            ws.send_json(dict(time=0,points=[]))
            assert ws.receive_json()['gesture']=='Neutral'
    def test_sampling_and_gaps(self):
        for fps in (20,24,25,30):
            session=Session()
            for i in range(fps+2):
                result=session.process(dict(time=i/fps,points=[[0,0,0]]*21))
            self.assertAlmostEqual(result['sampleRate'],fps)
            self.assertEqual(bool(result['spectra']),fps>=25)
            self.assertEqual(len(result['times']),30)
            self.assertFalse(session.process(dict(time=3,points=[[0,0,0]]*21)).get('send'))
    def test_tracking(self):
        s=Session()
        def feed(i,h,active=True):
            p=np.zeros((21,3));p[9,1]=1;p[8,1]=h
            return s.process(dict(time=i/30,points=p.tolist(),active=active))
        for i in range(35):base=feed(i,0)
        for i in range(35,70):pose=feed(i,.3)
        s.process({'profile':{'base':[base['feature']]*20,'map':{'Index lift':'Assistance'},'samples':{'Index lift':[pose['feature']]*3}}})
        for i in range(90):
            r=feed(i,.03*np.sin(i*2*np.pi*6/30))
            assert not r.get('send')
        assert r['hz']==6
        for i in range(90,160):assert not feed(i,.15).get('send')
        sent=[i for i in range(160,260) if feed(i,.3).get('send')]
        assert len(sent)==1 and sent[0]>=190
        assert s.process(dict(time=9,points=[]))['gesture']=='Neutral'
        for i in range(271,350):assert not feed(i,.3,False).get('send')
        sent=[i for i in range(350,410) if feed(i,.3).get('send')]
        assert len(sent)==1 and sent[0]>=380
if __name__=='__main__':unittest.main()

