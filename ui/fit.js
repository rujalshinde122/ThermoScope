// Independently refit temporal readouts from the analytic PDE residual.
// No reference fields or pretrained weights enter the normal equations.
function trainer(){
 const {m,c,width}=model,K=c.length,D=256,L=.2,alpha=.00008
 const g=Array.from({length:3},()=>new Float64Array(K*K)),v=new Float64Array(K),d=new Float64Array(K)
 for(let p=0;p<D;p++){
  let h=Math.log(61)*p/(D-1),u=c.map(b=>Math.tanh(width*(h-b)))
  let a=u.map((val,i)=>val+Math.tanh(width*c[i])),b=u.map(val=>width*(1-val*val)*2/Math.exp(h))
  for(let i=0;i<K;i++){
   v[i]+=a[i];d[i]+=b[i]
   for(let j=0;j<=i;j++){
    let ix=i*K+j
    g[0][ix]+=b[i]*b[j];g[1][ix]+=a[i]*b[j]+a[j]*b[i];g[2][ix]+=a[i]*a[j]
   }
  }
 }
 function source(mu){
  let h=Array.from({length:201},(_,i)=>Math.exp(-.5*((i*.001-mu)/.012)**2))
  return Array.from({length:m},(_,j)=>10*h.reduce((s,a,i)=>s+a*Math.sin((j+1)*Math.PI*i/200),0)/h.reduce((a,b)=>a+b))
 }
 let x=source(.05),y=source(.1)
 function one(j,i){
  let l=alpha*(Math.PI/L)**2*((j+1)**2+(i+1)**2),q=x[i]*y[j]*10/4860
  let R=new Float64Array(K*K),z=d.map((e,i)=>q*(e+l*v[i]))
  for(let i=0;i<K;i++){
   for(let j=0;j<=i;j++){
    let ix=i*K+j,w=g[0][ix]+l*g[1][ix]+l*l*g[2][ix]
    for(let k=0;k<j;k++)w-=R[i*K+k]*R[j*K+k]
    R[ix]=i===j?Math.sqrt(w+1e-9):w/R[j*K+j]
   }
   for(let j=0;j<i;j++)z[i]-=R[i*K+j]*z[j]
   z[i]/=R[i*K+i]
  }
  for(let i=K-1;i>=0;i--){
   for(let j=i+1;j<K;j++)z[i]-=R[j*K+i]*z[j]
   z[i]/=R[i*K+i]
  }
  return z
 }
 return one
}
let fitting=false,fitInfo='Fit 400 modal readouts from the heat equation on this CPU.'
function refit(){
 if(fitting)return
 pause();fitting=true
 let fit=trainer(),n=0,m=model.m,w=[]
 function frame(){
  for(let k=0;k<m;k++,n++)w.push(fit(Math.floor(n/m),n%m))
  fitInfo=n+' / '+m*m+' readouts fitted'
  if(n<m*m){if($('progress'))put('progress',fitInfo);requestAnimationFrame(frame);return}
  let prev=model.w;model.w=w
  let frames=network(),diff=frames.map((v,t)=>v.map((a,i)=>Math.abs(a-ref[t][i])))
  let error=rms(diff.map(v=>rms(v)))
  if(error<.05){
   pred.splice(0,31,...frames);residual.splice(0,31,...diff)
   fitInfo='400 / 400 fitted · 10 W RMSE '+error.toFixed(5)+' °C. Live CPU weights active.'
  }else{model.w=prev;fitInfo='Fit failed accuracy check. Previous weights retained.'}
  fitting=false;update()
 }
 frame()
}
