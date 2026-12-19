import math,numpy as np
from scipy.ndimage import map_coordinates,gaussian_filter
d=np.load('dem/dem.npz');D=d['D'].astype('f4');x0,y0,Z=int(d['x0']),int(d['y0']),int(d['Z'])
M=156543.034*math.cos(math.radians(49.42))/2**Z
def px(lat,lon):
    n=2**Z;r=math.radians(lat);return ((lon+180)/360*n-x0)*256,((1-math.log(math.tan(r)+1/math.cos(r))/math.pi)/2*n-y0)*256
def render(lat,lon,alt,az,fov,W=1400,H=360,ex=1.35,hor=0.25,near=600,far=42000,n=2600):
    """returns hit px coords X,Y, dist (0=sky)"""
    cx,cy=px(lat,lon);alt*=ex
    f=(W/2)/math.tan(math.radians(fov/2))
    a=math.radians(az)+np.arctan((np.arange(W)-W/2+.5)/f)
    cosc=np.cos(a-math.radians(az))
    ts=near*(far/near)**(np.arange(n)/(n-1))
    T=np.zeros((H,W),'f4');ymin=np.full(W,H,dtype=int);prev=None;pt=near
    rows=np.arange(H)[:,None]
    for t in ts:
        X=cx+np.sin(a)*t/M;Y=cy-np.cos(a)*t/M
        h=map_coordinates(D,[Y,X],order=1,mode='constant',cval=-3000)*ex-t*t/(2*7.4e6)*ex
        s=hor*H-(h-alt)/(t*cosc)*f
        si=np.clip(np.ceil(s),0,H).astype(int)
        m=(rows>=si)&(rows<ymin);T[m]=t
        ymin=np.minimum(ymin,si)
    R=T;X=np.where(R>0,cx+np.sin(a)*R/M,0);Y=np.where(R>0,cy-np.cos(a)*R/M,0)
    return X,Y,R
def normals(ex,s=0.7):
    G=gaussian_filter(D,s)*ex
    gy,gx=np.gradient(G,M);k=1/np.sqrt(gx*gx+gy*gy+1)
    return -gx*k,gy*k,k   # east,north,up
