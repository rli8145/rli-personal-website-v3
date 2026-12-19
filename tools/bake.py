import sys
from ray import *
from PIL import Image
out=sys.argv[1]
EX=1.35;W,H=1280,260
E,N,U=normals(EX)
Ds=D*EX
rng=np.random.default_rng(7);noise=gaussian_filter(rng.standard_normal(D.shape).astype('f4'),3);noise/=noise.std()
def horizon(X,Y,h,az):
    a=math.radians(az);best=np.zeros_like(X)
    for t in 40*(9000/40)**(np.arange(70)/69):
        z=map_coordinates(Ds,[Y-math.cos(a)*t/M,X+math.sin(a)*t/M],order=1,mode='nearest')
        best=np.maximum(best,np.arctan2(z-h-6,t))
    return best
V={'lions-south':(49.415,-123.215,1500,25.5),'lions-north':(49.52,-123.14,1700,204.5)}
fov=2*math.degrees(math.atan((W/2)/(360/math.tan(math.radians(22.5)))))
for k,(la,lo,alt,az) in V.items():
    X,Y,R=render(la,lo,alt,az,fov,W=W,H=H,ex=EX,hor=.36,n=3500)
    q=lambda A:map_coordinates(A,[Y,X],order=1)
    sky=R==0
    e,n,u,h=q(E),q(N),q(U),q(D)
    a=math.radians(az);nr=e*math.cos(a)-n*math.sin(a)
    sl=h+90*q(noise)
    snow=np.clip((sl-850)/350,0,1)*np.clip((u-.50)/.18,0,1)
    fog=1-np.exp(-np.maximum(R-2500,0)/16000)
    hl=horizon(X,Y,h*EX,az-72);hr=horizon(X,Y,h*EX,az+72)
    c=lambda v:(np.clip(np.where(sky,0,v),0,1)*63).round()*4
    pl=[[c(nr*.5+.5),c(u),c(snow)],[c(h/2600),c(fog),np.where(sky,0,252)],[c(hl/1.2),c(hr/1.2),c(0*u)]]
    im=np.vstack([np.dstack(p) for p in pl]).astype('u1')
    Image.fromarray(im).save(f'{out}/{k}.webp',lossless=True,quality=100,method=6,exact=True)
    s=(~sky).argmax(0);print(k,'summit row near centre',s[600:700].min(),s.min())
