// Orthographic 3D mesh. A software depth buffer also supports precise picking.
const ramp=['111944','223d97','167cc8','1ec8cf','8fe497','ffdf61','ff8835','f03731','ffeaad'].map(s=>s.match(/../g).map(v=>parseInt(v,16)))
const lut=Array.from({length:1024},(_,i)=>{let z=i*7.999/1023,k=z|0;return ramp[k].map((a,j)=>Math.round(a+(ramp[k+1][j]-a)*(z-k)))})
let pick, W,H,ratio,camera={yaw:-.54,tilt:.66,zoom:1,relief:true,wire:false}
function render(canvas,values,maxVal,markers,units){
 let box=canvas.getBoundingClientRect(),g=canvas.getContext('2d')
 ratio=Math.min(1.5,window.devicePixelRatio||1);W=canvas.width=Math.round(box.width*ratio);H=canvas.height=Math.round(box.height*ratio)
 if(!W||!H)return
 const {yaw,tilt,zoom,relief,wire}=camera,C=Math.cos(yaw),S=Math.sin(yaw),cos=Math.cos(tilt),sin=Math.sin(tilt)
 let size=Math.min(W*.65,H*(tilt>1.35?.73:.80))*zoom,dx=W*.49,dy=H*(tilt>1.35?.523:relief?.55:.51)
 function project(x,y,z=0){let a=(x-20)/40,b=(y-20)/40,t=S*a+C*b;return [dx+size*(C*a-S*b),dy-size*(sin*t+cos*z),cos*t-sin*z]}
 function line(a,b,col,width=1){g.beginPath();g.moveTo(...a.slice(0,2));g.lineTo(...b.slice(0,2));g.lineWidth=width;g.strokeStyle=col;g.stroke()}
 function label(txt,x,y,color='#90a0b5',font=11,align='center'){g.font=font*ratio+'px Menlo,monospace';g.fillStyle=color;g.textAlign=align;g.fillText(txt,x,y)}
 for(let j=-80;j<=120;j+=4){
  let col=j%20?'#263142':'#303e51'
  line(project(-100,j,-.04),project(140,j,-.04),col,.7)
  line(project(j,-100,-.04),project(j,140,-.04),col,.7)
 }
 let buffer=g.getImageData(0,0,W,H),rgba=buffer.data,zbuf=new Float32Array(W*H).fill(Infinity)
 pick=new Int32Array(W*H).fill(-1)
 let pts=Array.from(values,(v,i)=>[...project(i%41,i/41|0,relief?.36*v/maxVal:0),v/maxVal,i%41,i/41|0])
 function tri(a,b,c,wall=false){
  let x1=b[0]-a[0],x2=c[0]-a[0],y1=b[1]-a[1],y2=c[1]-a[1],det=x1*y2-y1*x2
  if(Math.abs(det)<1e-6)return
  let l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),r=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],c[0]))),u=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),d=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],c[1])))
  for(let y=u;y<=d;y++)for(let x=l;x<=r;x++){
   let m=((x-a[0])*y2-(y-a[1])*x2)/det,n=((y-a[1])*x1-(x-a[0])*y1)/det,o=1-m-n;if(Math.min(m,n,o)<-1e-7)continue
   let z=o*a[2]+m*b[2]+n*c[2],p=y*W+x;if(z>=zbuf[p])continue
   zbuf[p]=z;let f=o*a[3]+m*b[3]+n*c[3],X=o*a[4]+m*b[4]+n*c[4],Y=o*a[5]+m*b[5]+n*c[5]
   let color=wall?[44,66,101]:lut[Math.max(0,Math.min(1023,Math.round(f*1023)))]
   let alpha=wall?0:wire&&(Math.abs(X-Math.round(X))<.04||Math.abs(Y-Math.round(Y))<.04)?.24:f>.02?Math.max(0,1-Math.abs(f*14-Math.round(f*14))/(.014+.6*Math.hypot((b[3]-a[3])*y2-(c[3]-a[3])*y1,(c[3]-a[3])*x1-(b[3]-a[3])*x2)*14/Math.abs(det)))*.42:0
   if(!wall)pick[p]=Math.round(X)+41*Math.round(Y)
   for(let j=0;j<3;j++)rgba[p*4+j]=color[j]+alpha*(255-color[j])
   rgba[p*4+3]=255
  }
 }
 for(let k of [0,40])for(let a of [0,1]){
  let i=a?k*41:k,j=i+(a?40:1640),v=pts[i],w=pts[j],s=[...project(v[4],v[5],-.035),0,0,0],t=[...project(w[4],w[5],-.035),0,0,0]
  tri(v,w,s,true);tri(w,t,s,true)
 }
 for(let i=0;i<1640;i++)if(i%41!==40){tri(pts[i],pts[i+1],pts[i+41]);tri(pts[i+1],pts[i+42],pts[i+41])}
 g.putImageData(buffer,0,0)
 let j=C>0?-2:42,k=S<0?42:-2
 for(let v=0;v<=40;v+=10){let a=project(v,j,-.04),b=project(k,v,-.04);label(v*5,...a.slice(0,2));if(v!==0&&v!==40)label(v*5,...b.slice(0,2))}
 for(let [i,text,color] of markers){
  let [x,y]=pts[i],ty=Math.max(30*ratio,y-55*ratio),tx=Math.max(54*ratio,Math.min(W-54*ratio,x))
  line([x,y],[tx,ty],color,1.4*ratio);g.beginPath();g.arc(x,y,5*ratio,0,Math.PI*2);g.fillStyle='#102032';g.fill();g.strokeStyle=color;g.lineWidth=2*ratio;g.stroke()
  let width=(text.length*7.5+18)*ratio
  g.fillStyle='#0c1628';g.fillRect(tx-width/2,ty-22*ratio,width,24*ratio);g.strokeStyle=color;g.lineWidth=1;g.strokeRect(tx-width/2,ty-22*ratio,width,24*ratio);label(text,tx,ty-6*ratio,color,12)
 }
 let origin=[40*ratio,H-36*ratio]
 for(let [txt,x,y,color] of [['X',C,S*sin,'#ff8a76'],['Y',-S,C*sin,'#5be1bf'],['Z',0,cos,'#65aaff']]){
  let end=[origin[0]+x*26*ratio,origin[1]-y*26*ratio];line(origin,end,color,2*ratio);label(txt,end[0]+x*10*ratio,end[1]-y*10*ratio+4,color)
 }
}
