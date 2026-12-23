const $=id=>document.getElementById(id),put=(id,v)=>$(id).textContent=v
let mode=0,t=30,P=20,right=false,field=0,probe=830,q=null,hiddenSide=Math.random()<.5,read=false,run=null,bench=sample,drag=null
const orange='#ff985e',blue='#67d9df'
const fmt=(v,d=2)=>v.toFixed(d)+' °C',pos=i=>xy(i).join(', ')+' mm'
const block=(title,html)=>'<div class="block"><label>'+title+'</label>'+html+'</div>'
const row=(a,b)=>'<div class="item">'+a+'<b>'+b+'</b></div>'
const num=v=>'<div class="number">'+v+'</div>',btn=(id,txt,main=false)=>'<button id="'+id+'" class="'+(main?'primary':'')+'">'+txt+'</button>'
const scale=v=>25+v*P/10,at=i=>right?mirror(i):i
function chart(a,b,labels,unit='°'){
 const canvas=$('plot'),g=canvas.getContext('2d'),r=canvas.getBoundingClientRect(),w=r.width,h=r.height
 canvas.width=w*2;canvas.height=h*2;g.scale(2,2)
 let min=Math.min(...a,...b),max=Math.max(...a,...b);if(max-min<1e-8)max=min+1
 let X=i=>46+(w-62)*i/30,Y=v=>h-24-(h-39)*(v-min)/(max-min)
 $('legend').innerHTML='<span class="warm">━ '+labels[0]+'</span> &nbsp; <span class="cool">┄ '+labels[1]+'</span>'
 g.font='10px Menlo,monospace';g.fillStyle='#9caec5';g.textAlign='right'
 for(let i=0;i<=3;i++){
  let v=min+(max-min)*i/3,y=Y(v);g.fillText(v.toFixed(unit==='mK'?2:1)+unit,42,y+3)
  g.fillStyle='#303a4b';g.fillRect(46,y,w-62,1);g.fillStyle='#9caec5'
 }
 g.textAlign='center';for(let i=0;i<=30;i+=5)g.fillText(i+'s',X(i),h-5)
 for(let s of [a,b]){
  g.setLineDash(s===a?[]:[5,4]);g.strokeStyle=s===a?orange:blue;g.lineWidth=s===a?2.5:1.8;g.beginPath()
  s.forEach((v,i)=>g.lineTo(X(i),Y(v)));g.stroke()
  g.beginPath();g.fillStyle=g.strokeStyle;g.arc(X(t),Y(s[t]),3,0,2*Math.PI);g.fill()
 }
 g.fillStyle='#ddefff66';g.fillRect(X(t),8,1,h-30)
}
function update(){
 let values,markers=[],maxVal=7*P/10,title,sub,html='',ctx='',plotTitle
 put('watt',P+' W');put('sec',t+' s');$('time').value=t
 $('choose').hidden=mode===1;$('fieldbox').hidden=mode!==0;$('power').disabled=mode===1
 $('angle').classList.toggle('active',camera.tilt!==Math.PI/2);$('top').classList.toggle('active',camera.tilt===Math.PI/2);$('mesh').classList.toggle('active',camera.wire)
 document.querySelectorAll('[data-mode]').forEach((el,i)=>el.classList.toggle('active',mode===i))
 put('hint','Drag to orbit   ·   Scroll to zoom   ·   Click to '+(mode===1?'place a probe':'inspect')+'   ·   mm')
 if(mode===0){
  let base=[pred,ref,residual][field],err=field===2
  if(err)maxVal=.012*P/10
  values=base[t].map((v,i)=>P/10*base[t][at(i)])
  let peak=Math.max(...values),pt=values.indexOf(peak),value=v=>err?fmt(v,4):fmt(25+v)
  markers=[[probe,'P  '+value(values[probe]),blue]]
  title=err?'Absolute error':'Temperature field';sub=['Physics-informed network','Finite difference reference','PINN vs. reference'][field]+'  ·  41 × 41 samples'
  ctx=block('Model details',row('Spatial modes','20 × 20')+row('Hidden units','24 / mode')+row('Time range','0–30 s')+'<p>Trained on the projected heat equation. Power scales the temperature rise linearly.</p>')
  html='<h3>Field statistics</h3>'+block(err?'Maximum error':'Peak temperature',num(value(peak))+row('Location',pos(pt))+row('Area sample mean',value(values.reduce((s,v)=>s+v)/n2)))+
  block('Point inspection',num(value(values[probe]))+row('Position',pos(probe))+row('PINN',fmt(scale(pred[t][at(probe)]),3))+row('Reference',fmt(scale(ref[t][at(probe)]),3))+row('Absolute error',fmt(P/10*residual[t][at(probe)],4))+btn('hot','Inspect maximum'))+
  block('View settings',row('Elevation',camera.relief?'Field value':'Flat plate')+btn('relief',camera.relief?'Flatten surface':'Show height relief')+'<p>Height is a visual encoding of the field. The plate stays flat.</p>')
  plotTitle='Probe history · P'
  chart(pred.map(v=>scale(v[at(probe)])),ref.map(v=>scale(v[at(probe)])),['PINN','Reference'])
  $('inspector').innerHTML=html
  $('hot').onclick=()=>{probe=pt;update()};$('relief').onclick=()=>{camera.relief=!camera.relief;update()}
 }else if(mode===1){
  title='Heater investigation';sub='Candidate disagreement · |A − B| in °C'
  values=pred[t].map((v,i)=>Math.abs(v-pred[t][mirror(i)]));markers=[[center,'P',blue]]
  let i=q??center,obs=ref[t][hiddenSide?mirror(i):i],a=pred[t][i],b=pred[t][mirror(i)],A=Math.abs(a-obs)<=.10,B=Math.abs(b-obs)<=.10
  if(q!==null)markers.push([q,'Q',orange])
  ctx=block('Two possible heaters',row('A · left','50, 100 mm')+row('B · right','150, 100 mm')+'<p>P sits at the centre. Place Q where the predicted readings differ most. Keep 25 mm away from each heater.</p>'+btn('newCase','New hidden case'))
  html='<h3>Source identification</h3>'+block('Centre probe · P',num(fmt(25+ref[t][center]))+'<p>Both positions produce this reading. The map shows how much their predictions differ elsewhere.</p>')+
  block('Second probe · Q',row('Position',q===null?'Unplaced':pos(i))+row('Prediction A',q===null?'—':fmt(25+a))+row('Prediction B',q===null?'—':fmt(25+b))+row('Gap',q===null?'—':fmt(Math.abs(a-b)))+btn('recommend','Suggest probe',true)+btn('test','Read hidden case'))+
  block('Result',read?row('Observed',fmt(25+obs))+'<b class="cool">'+(A&&B?'Both still fit':A?'A · Left heater':B?'B · Right heater':'Neither fits')+'</b><p>Matching tolerance ±0.10°C. Observation from the independent solver.</p>':'<p>Choose Q, then read a virtual measurement from the hidden reference case.</p>')
  $('inspector').innerHTML=html
  $('test').disabled=q===null;$('test').onclick=()=>{pause();read=true;update()}
  $('recommend').disabled=t===0;$('recommend').onclick=()=>{pause();q=suggest(t);read=false;update()}
  plotTitle=q===null?'Centre history · P':'Candidate histories · Q'
  chart(pred.map(v=>25+v[i]),pred.map(v=>25+v[mirror(i)]),['Left heater','Right heater'])
 }else{
  title='Validation · absolute error';sub='Fixed-scale error surface · PINN vs. finite difference'
  maxVal=.012*P/10;values=residual[t].map((_,i)=>P/10*residual[t][at(i)])
  markers=[[probe,fmt(values[probe],4),blue]]
  ctx=block('Validation',row('Frame RMSE',fmt(rms(values),5))+row('Max error',fmt(Math.max(...values),5))+row('Grid points','52,111')+'<p>Validation uses 31 frames. The benchmark on the right runs a separate fixed 10 W case.</p>')
  let e=rms(residual.map(v=>rms(v)))*P/10
  let rows=bench.rows.map(r=>'<div class="block"><b>'+r.name+'</b>'+row('Fit · 20 steps',r.train.toFixed(2)+' ms')+'<div class="bar"><div style="width:'+100*r.train/Math.max(...bench.rows.map(v=>v.train))+'%"></div></div>'+row('Fit speedup',(bench.rows[0].train/r.train).toFixed(2)+'×')+row('Predict',r.predict.toFixed(3)+' ms')+row('Prediction speedup',(bench.rows[0].predict/r.predict).toFixed(2)+'×')+row('RMSE',fmt(r.rmse,5))+'</div>').join('')
  $('inspector').innerHTML='<h3>Execution benchmark</h3>'+block(bench===sample?'Included CPU run':'Imported run','<b>'+bench.host+' · '+bench.backend+'</b><p>'+(bench===sample?'Workspace measurements. Run benchmark.command on your Mac for local CPU and MPS results.':'Fixed 10 W benchmark. Timings exclude data preparation.')+'</p>'+btn('importRun','Load results.json',true))+rows
  $('importRun').onclick=()=>$('file').click()
  ctx+=block('Live CPU fit',btn('fit','Refit network',true)+'<p id="progress">'+fitInfo+'</p>')
  ctx+=block('All frames · RMSE',num(fmt(e,5))+'<p>Agreement with a simulation, without physical sensor data.</p>')
  plotTitle='Error over time · mK'
  chart(residual.map(v=>Math.max(...v)*P*100),residual.map(v=>rms(v)*P*100),['Maximum','RMSE'],'mK')
 }
 $('context').innerHTML=ctx
 if(mode===2){$('fit').onclick=refit;$('fit').disabled=fitting}
 if(mode===1)$('newCase').onclick=()=>{pause();hiddenSide=Math.random()<.5;q=null;read=false;t=30;update()}
 put('sceneTitle',title);put('subtitle',sub);put('plotTitle',plotTitle)
 let temp=mode===0&&field!==2
 put('hi',fmt((temp?25:0)+maxVal,maxVal<1?3:1));put('lo',temp?'25 °C':'0 °C')
 render($('scene'),values,maxVal,markers)
}
function pause(){clearInterval(run);run=null;put('play','▶')}
let oldPower=P
document.querySelectorAll('[data-mode]').forEach((el,i)=>el.onclick=()=>{
 pause();if(mode!==1)oldPower=P
 mode=i;P=i===1?10:oldPower;$('power').value=P
 if(i===1){camera.tilt=Math.PI/2;camera.yaw=0;camera.zoom=1.02;t=30}
 else{camera.tilt=.66;camera.yaw=-.54;camera.zoom=1}
 update()
})
$('power').oninput=e=>{P=+e.target.value;update()}
$('time').oninput=e=>{pause();t=+e.target.value;update()}
$('heater').onchange=e=>{right=!!+e.target.value;probe=mirror(probe);update()}
$('field').onchange=e=>{field=e.target.selectedIndex;update()}
$('top').onclick=()=>{camera.yaw=0;camera.tilt=Math.PI/2;camera.zoom=1;update()}
$('angle').onclick=$('home').onclick=()=>{camera.yaw=-.54;camera.tilt=.66;camera.zoom=1;update()}
$('mesh').onclick=()=>{camera.wire=!camera.wire;update()}
$('play').onclick=()=>{if(run)return pause();if(t===30)t=0;update();run=setInterval(()=>{t++;if(t>=30)pause();update()},280)}
const scene=$('scene')
scene.onpointerdown=e=>{scene.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,camera.yaw,camera.tilt,false]}
scene.onpointermove=e=>{
 if(!drag)return
 let x=e.clientX-drag[0],y=e.clientY-drag[1];if(Math.hypot(x,y)<4)return
 drag[4]=true;camera.yaw=drag[2]+x*.009;camera.tilt=Math.max(.22,Math.min(Math.PI/2,drag[3]+y*.006));update()
}
scene.onpointercancel=()=>drag=null
scene.onpointerup=e=>{
 let click=drag&&!drag[4];drag=null;if(!click)return
 let box=scene.getBoundingClientRect(),i=pick[Math.floor((e.clientY-box.top)*ratio)*W+Math.floor((e.clientX-box.left)*ratio)]
 if(!(i>=0))return
 if(mode===1){if(!allowed(i)){put('hint','Pick an interior point away from P and at least 25 mm from each heater.');return}q=i;read=false}
 else probe=i
 update()
}
scene.onwheel=e=>{e.preventDefault();camera.zoom=Math.max(.6,Math.min(2.1,camera.zoom*Math.exp(-e.deltaY*.001)));update()}
$('guide').onclick=()=>{pause();$('help').showModal()};$('close').onclick=()=>$('help').close()
$('file').onchange=async e=>{
 try{
 let f=JSON.parse(await e.target.files[0].text())
 if(f.protocol!=='thermoscope-v1'||![2,3].includes(f.rows.length)||![f.host,f.backend,...f.rows.map(r=>r.name)].every(v=>typeof v==='string'&&/^[\w .·-]{1,60}$/.test(v))||!f.rows.every(r=>[r.train,r.predict,r.rmse].every(Number.isFinite)&&r.train>0&&r.predict>0&&r.rmse>=0))throw Error()
 bench=f;update()
 }catch{alert('Select results.json from the included benchmark.')}
 e.target.value=''
}
$('save').onclick=()=>{
 let data=['time_s,x_mm,y_mm,power_W,heater,pinn_C,reference_C,absolute_error_C']
 for(let j=0;j<=30;j++)for(let i=0;i<n2;i++){
 let r=mode===1?hiddenSide:right,k=r?mirror(i):i
 data.push([j,...xy(i),P,r?'B':'A',scale(pred[j][k]).toFixed(6),scale(ref[j][k]).toFixed(6),(P/10*residual[j][k]).toFixed(6)].join(','))}
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data.join('\n')],{type:'text/csv'}));a.download='Plate01.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
window.addEventListener('resize',update);update()
