import numpy as np
from scipy.signal import butter,sosfiltfilt
from collections import deque
actions=['Assistance','Water','Food','Comfort','Discomfort']
gestures=['Open palm','Thumbs up','Pinch','Palm down','Closed fist','Index lift','Thumb tap','Middle lift','Slow curl','Double lift']
class Session:
    def __init__(self):
        self.frames=deque(maxlen=120)
        self.last=None
        self.since=0
        self.sent=False
        self.enabled=False
        self.profile={}
    def process(self,d):
        if 'profile' in d:
            self.__init__()
            self.profile=d['profile']
            return {'reset':True}
        t=d['time']
        # A validation hold must never carry over into automatic submission.
        enabled=bool(d.get('active',False))
        if enabled!=self.enabled:
            self.last=None
            self.sent=False
            self.enabled=enabled
        neutral=dict(gesture='Neutral',confidence=None,kind=None)
        if len(d['points'])!=21 or (self.frames and not 0<t-self.frames[-1][0]<=.22):
            self.frames.clear()
            self.last=None
            self.sent=False
            return neutral
        p=np.array(d['points'])
        p=(p-p[0])/max(.001,np.linalg.norm(p[9]-p[0]))
        self.frames.append((t,p))
        while self.frames and self.frames[0][0]<t-1.08:self.frames.popleft()
        if t-self.frames[0][0]<.95:return neutral
        ts=np.array([x[0] for x in self.frames])
        raw=np.array([x[1] for x in self.frames]).reshape(len(ts),63)
        sample_times=np.linspace(t-1,t,30,endpoint=False)
        a=np.stack([np.interp(sample_times,ts,c) for c in raw.T],1).reshape(30,21,3)
        filt=sosfiltfilt(butter(3,3,fs=30,output='sos'),a,axis=0)
        tips=[4,8,12,16,20]
        residual=(a-filt)[:,tips]
        by_tip=(abs(np.fft.rfft(residual*np.hanning(30)[:,None,None],axis=0))**2).sum(2)/900
        spec=by_tip.sum(1)
        power=spec[4:13].sum()
        valid=(len(ts)-1)/(ts[-1]-ts[0])>=25-1e-6
        motion=np.linalg.norm(filt[:,tips].std(0),axis=1).max()
        feature=filt[::3,tips].flatten()
        result=dict(neutral,traces=[[a[:,k,1].tolist(),filt[:,k,1].tolist()] for k in tips],raw=a[:,8,1].tolist(),filtered=filt[:,8,1].tolist(),spectrum=spec.tolist() if valid else [],hz=int(spec[4:13].argmax()+4) if valid and power>1e-5 else None,power=float(power) if valid else None,feature=feature.tolist(),motion=float(motion))
        base=self.profile.get('base',[])
        samples=self.profile.get('samples',{})
        result.update(times=sample_times.tolist(),sampleRate=float((len(ts)-1)/(ts[-1]-ts[0])),
                      spectra=by_tip.T.tolist() if valid else [],sufficient=bool(valid))
        if not base or not samples:return result
        dist=lambda row:np.linalg.norm(feature-row)/np.sqrt(feature.size)
        rest=min(dist(x) for x in base)
        ranked=sorted((np.mean(sorted(dist(x) for x in rows)[:3]),g) for g,rows in samples.items() if len(rows)>=3)
        if not ranked:return result
        best,g=ranked[0]
        second=min(rest,ranked[1][0] if len(ranked)>1 else rest)
        confidence=float(1/(1+(best/max(second,.00001))**4))
        result['confidence']=confidence
        if rest<.012 or best>.13 or confidence<=.8 or (power>.0001 and motion<max(.015,self.profile.get('noise',0)*1.25)):
            self.last=None
            self.sent=False
            return result
        kind=self.profile['map'][g]
        if self.last!=kind:
            self.last=kind
            self.since=t
            self.sent=False
        send=t-self.since>=1 and not self.sent and d.get('active',False)
        self.sent|=send
        return dict(result,gesture=g,kind=kind,send=send)

