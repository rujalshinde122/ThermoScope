/* Fields store temperature rise, row-major from the lower left corner. */
const N=41, n2=N*N, center=840, mirror=i=>i+40-2*(i%41), xy=i=>[5*(i%41),5*Math.floor(i/41)]
const rms=v=>Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length)
function network(){
 const {m,c,width,w}=model
 const S=Array.from({length:N},(_,i)=>Array.from({length:m},(_,j)=>Math.sin(Math.PI*i*(j+1)/40)))
 return Array.from({length:31},(_,t)=>{
  let h=c.map(b=>Math.tanh(width*(Math.log1p(2*t)-b))+Math.tanh(width*b))
  let z=w.map(row=>row.reduce((s,a,j)=>s+a*h[j],0))
  let sx=S.map(x=>Array.from({length:m},(_,k)=>x.reduce((s,a,j)=>s+a*z[m*k+j],0)))
  return Float64Array.from({length:n2},(_,i)=>S[Math.floor(i/N)].reduce((s,a,k)=>s+a*sx[i%N][k],0))
 })
}
function reference(){
 let n=81,T=new Float64Array(n*n),H=T.map((_,i)=>Math.exp(-((i%n-20)**2+(Math.floor(i/n)-40)**2)/(2*4.8**2)))
 let v=10/(H.reduce((a,b)=>a+b)*.0025**2*4860*80),out=[]
 for(let t=0;t<=2400;t++){
  if(t%80===0)out.push(Float64Array.from({length:n2},(_,i)=>T[2*Math.floor(i/N)*n+2*(i%N)]))
  if(t===2400)break
  let U=T.slice()
  for(let y=1;y<80;y++)for(let x=1;x<80;x++){
   let i=y*n+x;U[i]+=.16*(T[i+1]+T[i-1]+T[i-n]+T[i+n]-4*T[i])+H[i]*v
  }
  T=U
 }
 return out
}
const pred=network(),ref=reference(),residual=pred.map((v,t)=>v.map((a,i)=>Math.abs(a-ref[t][i])))
const allowed=i=>{let [x,y]=xy(i);return x>0&&x<200&&y>0&&y<200&&i!==center&&Math.hypot(Math.min(Math.abs(x-50),Math.abs(x-150)),y-100)>=25}
function gap(i,t){return Math.abs(pred[t][i]-pred[t][mirror(i)])}
function suggest(t){
 let best=null
 for(let i=0;i<n2;i++)if(allowed(i)&&(best===null||gap(i,t)>gap(best,t)+1e-9))best=i
 return best
}
