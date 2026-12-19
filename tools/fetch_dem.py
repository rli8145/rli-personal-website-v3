import os,subprocess
import math,io,numpy as np,concurrent.futures as cf
from PIL import Image
Z=13
def t(lat,lon):
    n=2**Z;r=math.radians(lat);return (lon+180)/360*n,(1-math.log(math.tan(r)+1/math.cos(r))/math.pi)/2*n
x0,y0=map(int,t(49.66,-123.50));x1,y1=map(int,t(49.27,-122.80))
def g(p):
    x,y=p
    b=subprocess.run(['curl','-sf','--retry','4',f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png'],capture_output=True,check=True).stdout
    a=np.array(Image.open(io.BytesIO(b)).convert('RGB')).astype(float);return x,y,a[...,0]*256+a[...,1]+a[...,2]/256-32768
W,H=x1-x0+1,y1-y0+1;print(W,H)
D=np.zeros((H*256,W*256),'f4')
with cf.ThreadPoolExecutor(16) as e:
    for x,y,a in e.map(g,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]): D[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a
os.makedirs('dem',exist_ok=True);np.savez('dem/dem.npz',D=D,x0=x0,y0=y0,Z=Z)
def px(lat,lon):
    a,b=t(lat,lon);return (a-x0)*256,(b-y0)*256
for n,la,lo in [('Lions W',49.4578,-123.1860),('Lions E',49.4603,-123.1795),('Grouse',49.3862,-123.0769),('Seymour',49.3937,-122.9436),('Crown',49.4108,-123.0913),('Harvey',49.4772,-123.2003)]:
    i,j=map(int,px(la,lo));w=D[j-40:j+40,i-40:i+40];print(n,i,j,w.max(),np.unravel_index(w.argmax(),w.shape))
