// Same piecewise-linear colour transfer for legend and all field textures.
const thermal=['#182f70','#215bb4','#148fc6','#20beb8','#8bda91','#f6df60','#ff8a34','#cf2724']
const errors=['#f3f2fa','#c6c4ea','#9b87ce','#8249a6','#49166f']
function colorMap(colors){
 const rgb=colors.map(s=>s.slice(1).match(/../g).map(h=>parseInt(h,16)))
 return Array.from({length:1025},(_,j)=>{
 const u=j*(rgb.length-1)/1024,k=Math.min(rgb.length-2,Math.floor(u))
 return rgb[k].map((v,i)=>v+(rgb[k+1][i]-v)*(u-k))
 })
}
const palettes=[colorMap(thermal),colorMap(errors)]
function texture(values,max,err=false){
 const c=document.createElement('canvas'),g=c.getContext('2d'),size=600
 c.width=c.height=size
 const img=g.createImageData(size,size),lut=palettes[+err]
 for(let y=0;y<size;y++){
 let v=40-(y+.5)/15,j=Math.floor(v),fy=v-j
 for(let x=0;x<size;x++){
 let u=(x+.5)/15,i=Math.floor(u),p=j*41+i,fx=u-i
 let z=((1-fx)*values[p]+fx*values[p+1])*(1-fy)+((1-fx)*values[p+41]+fx*values[p+42])*fy
 let col=lut[Math.max(0,Math.min(1024,Math.round(1024*z/max)))],k=4*(size*y+x)
 img.data[k]=col[0];img.data[k+1]=col[1];img.data[k+2]=col[2];img.data[k+3]=255
 }}
 g.putImageData(img,0,0)
 if(lines&&!err){
 g.strokeStyle='rgba(255,255,255,.47)';g.lineWidth=.95;g.beginPath()
 for(let y=0;y<40;y++)for(let x=0;x<40;x++){
 const i=y*41+x,a=[values[i],values[i+1],values[i+42],values[i+41]],xs=[0,1,1,0],ys=[0,0,1,1]
 for(let l=max/14;l<max;l+=max/14){
 let n=0
 for(let k=0;k<4;k++){
 let j=(k+1)%4
 if((a[k]<l)===(a[j]<l))continue
 let f=(l-a[k])/(a[j]-a[k])
 g[n++%2?'lineTo':'moveTo'](15*(x+xs[k]+f*(xs[j]-xs[k])),15*(40-y-ys[k]-f*(ys[j]-ys[k])))
 }
 }}
 g.stroke()
 }
 return c
}
function canvasContext(c){
 let w=c.clientWidth,h=c.clientHeight
 c.width=2*w;c.height=2*h
 let g=c.getContext('2d');g.scale(2,2)
 return [g,w,h]
}
function line(g,a,b,color,width=1){
 g.beginPath();g.moveTo(...a);g.lineTo(...b);g.strokeStyle=color;g.lineWidth=width;g.stroke()
}
function label(g,s,x,y,color,size=12,bold=500){
 g.font=bold+' '+size+'px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.fillText(s,x,y)
}
function marker(g,x,y,s,r=11){
 g.beginPath();g.arc(x,y,r,0,7);g.fillStyle='#132337';g.fill();g.strokeStyle='white';g.lineWidth=2;g.stroke()
 if(s)label(g,s,x,y,'white',12,650)
}
function plate(c,values,max){
 let [g,w,h]=canvasContext(c),top=camera==='Top',relief=camera==='Relief'
 let a=top?0:angle,C=Math.cos(a),S=Math.sin(a),v=top?1:dark?.535:.63,F=Math.abs(C)+Math.abs(S)
 const size=Math.min((w-186)/F,(h-(top?170:135))/(v*F)),cx=w*.47,cy=h*.50
 const project=(x,y,z=0)=>[cx+size*(C*(x-.5)+S*(y-.5)),cy+size*(v*(S*(x-.5)-C*(y-.5))-z)]
 let pts=Array.from(values,(z,i)=>project(i%41/40,Math.floor(i/41)/40,relief?.31*z/max:0))
 c.points=pts
 let corners=[project(0,0),project(1,0),project(1,1),project(0,1)]
 const dim=dark?'#a1aab6':'#58697c',hair=dark?'#697481':'#a4afbc'
 function face(points,fill){
 g.beginPath();points.forEach(p=>g.lineTo(...p));g.closePath();g.fillStyle=fill;g.fill()
 }
 g.save();g.shadowColor=dark?'#000b':'#25385052';g.shadowBlur=42;g.shadowOffsetY=26
 face(corners,'#253449');g.restore()
 if(!top)for(let j of [0,1]){
 let p=corners[j],q=corners[j+1],drop=([x,y])=>[x,y+size*.011]
 face([p,q,drop(q),drop(p)],j?'#364458':'#728398')
 line(g,drop(p),drop(q),'#273751')
 }
 let tex=texture(values,max)
 if(!relief){
 g.save();g.transform(size*C,size*S*v,-size*S,size*C*v,...corners[3]);g.drawImage(tex,0,0,1,1);g.restore()
 }else{
 // Painter's algorithm for raised graph, ordered back to front.
 for(let y=39;y>=0;y--)for(let x=0;x<40;x++){
 let k=y*41+x,color=palettes[0][Math.round(256*(values[k]+values[k+1]+values[k+41]+values[k+42])/max)].map(Math.round)
 face([pts[k],pts[k+1],pts[k+42],pts[k+41]],'rgb('+color+')')
 g.strokeStyle='#ffffff50';g.lineWidth=.7;g.stroke()
 }}
 for(let j of [0,1]){
 let p=corners[j],q=corners[j+1],dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len
 const off=(f,r)=>[p[0]+f*dx+r*nx,p[1]+f*dy+r*ny]
 line(g,off(0,22),off(1,22),hair)
 for(let f of [0,1])line(g,off(f,12),off(f,28),hair)
 for(let f of [.25,.5,.75])line(g,off(f,19),off(f,25),hair)
 g.save();g.translate(...off(.5,36));g.rotate(Math.atan2(dy,dx));label(g,'200 mm',0,0,dim);g.restore()
 }
 for(let [s,x,y,col] of [['X',C,v*S,'#c45749'],['Y',S,-v*C,'#219577'],['Z',0,-1,'#4188d9']]){
 if(top&&s==='Z')continue
 const o=[46,h-52]
 line(g,o,[46+x*32,h-52+y*32],col,2);label(g,s,46+x*45,h-52+y*45,col,11,700)
 }
 let [x,y]=pts[probe],sign=x<cx?1:-1
 let tx=Math.max(72,Math.min(w-148,x+sign*72)),ty=y<102||x<250&&y<190?y+67:y-65
 line(g,[x,y],[tx,ty],'#fff',2.5);line(g,[x,y],[tx,ty],'#23374d',1)
 marker(g,x,y,'',6)
 g.beginPath();g.roundRect(tx-58,ty-16,116,32,5);g.fillStyle='#142334';g.fill();g.strokeStyle='#ffffffa1';g.lineWidth=1;g.stroke()
 label(g,'P   '+temp(values[probe]),tx,ty,'white',14,600)
}
function map(c,values,err=false){
 let [g,w,h]=canvasContext(c)
 g.drawImage(texture(values,err?.012:7,err),0,0,w,h)
 const point=i=>[w*(i%41)/40,h*(1-Math.floor(i/41)/40)]
 c.points=Array.from(values,(_,i)=>point(i))
 if(view==='probe'){
 g.setLineDash([4,4]);g.strokeStyle='#ffffffb0';g.lineWidth=1.2
 for(let i of [830,850]){g.beginPath();g.arc(...point(i),w/8,0,7);g.stroke()}
 line(g,[w/2,0],[w/2,h],'#ffffff99');g.setLineDash([])
 if(q!=null&&Math.hypot(...xy(q).map(x=>x-100))*w/200<27){
 for(let [k,t,d] of [[center,'P',-1],[q,'Q',1]]){
 let [x,y]=point(k),dest=[x+34*d,y-27]
 line(g,[x,y],dest,'white',1.5);marker(g,x,y,'',2);marker(g,...dest,t)
 }
 return
 }
 marker(g,...point(center),'P')
 if(q!=null)marker(g,...point(q),'Q')
 }
}
function chart(c,a,b,range,unit){
 let [g,w,h]=canvasContext(c)
 const ink=dark?'#bcc6d3':'#59677b',grid=dark?'#424851':'#dfe5ed'
 let X=i=>35+(w-48)*i/30,Y=y=>h-23-(h-36)*(y-range[0])/(range[1]-range[0])
 for(let j=0;j<=2;j++){
 let v=range[0]+(range[1]-range[0])*j/2
 label(g,String(+v.toFixed(2)),15,Y(v),ink,11);line(g,[34,Y(v)],[w-10,Y(v)],grid)
 }
 for(let i=0;i<=30;i+=5)label(g,i+'',X(i),h-8,ink,11)
 line(g,[X(time),8],[X(time),h-22],ink)
 for(let [arr,col,thick] of [[a,dark?'#83b7ff':'#215ec3',3],[b,dark?'#fff':'#162133',1.5]]){
 g.setLineDash(arr===a?[]:[4,4]);g.beginPath();arr.forEach((v,i)=>g.lineTo(X(i),Y(v)));g.strokeStyle=col;g.lineWidth=thick;g.stroke();g.setLineDash([])
 }
 g.beginPath();g.arc(X(time),Y(a[time]),4,0,7);g.fillStyle=dark?'white':'#185cb7';g.fill()
}
