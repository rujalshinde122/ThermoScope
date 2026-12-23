const $=s=>document.querySelector(s),all=s=>document.querySelectorAll(s)
let view=new URLSearchParams(location.search).get('view')||'studio',dark=view==='dark',sim=dark||view==='studio',lab=view==='lab'
let time=30,power=10,right=false,probe=41*24+16,camera='Perspective',angle=.49,lines=true,drawer=false,timer,tab='Accuracy'
let q=null,read=false,hidden=Math.random()<.5,msg=''
const temp=(x,d=2)=>(25+x).toFixed(d)+' °C',pos=i=>xy(i).join(', ')+' mm'
const icons={play:'M6 4L19 12L6 20Z',pause:'M8 5V19M16 5V19',cube:'M3 7L12 2L21 7V17L12 22L3 17ZM3 7L12 12L21 7M12 12V22',top:'M4 4H20V20H4ZM8 12H16M12 8V16',relief:'M2 18L8 10L11 13L16 5L22 18ZM5 21H19',line:'M2 7Q5 2 12 7T22 7M2 12Q5 7 12 12T22 12M2 17Q5 12 12 17T22 17',setup:'M3 7H8M12 7H21M3 17H13M17 17H21M8 5H12V9H8ZM13 15H17V19H13Z',close:'M5 5L19 19M19 5L5 19',reset:'M4 11A8 8 0 1 1 6 18M4 5V11H10',pin:'M3 12H8M16 12H21M12 3V8M12 16V21M19 12A7 7 0 1 1 5 12A7 7 0 1 1 19 12'}
function icon(k){return '<svg width="18" height="18" viewBox="0 0 24 24" fill="'+(k==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'}
function btn(id,title,k='',active=false,cls=''){return '<button class="'+cls+(active?' active':'')+'" id="'+id+'" '+(active?'aria-pressed="true"':'')+'>'+ (k?icon(k):'')+title+'</button>'}
function row(a,b){return '<div class="row"><span>'+a+'</span><b>'+b+'</b></div>'}
function legend(err=false){
 let ramp=err?errors:thermal
 return '<div class="legend"><b>'+(err?'mK':'°C')+'</b><div class="bar" style="background:linear-gradient(to top,'+ramp.join(',')+')"></div><div class="ticks">'+Array.from({length:ramp.length},(_,i)=>'<span>'+(err?12-i*3:+(25+(7-i)*power/10).toFixed(1))+'</span>').join('')+'</div></div>'
}
function nav(){
 document.body.className=dark?'dark':view
 $('header').innerHTML='<strong><svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M2 20Q5 3 18 3Q32 3 29 15Q26 29 13 29Q0 29 2 20ZM7 19Q9 8 18 8Q27 8 24 16Q22 24 13 24Q6 24 7 19ZM12 18Q13 13 17 13Q21 13 19 17Q18 20 14 20Q11 20 12 18Z"/></svg>ThermoScope</strong><nav>'+
 [['studio','Simulation Studio'],['probe','Thermal Intelligence'],['lab','Research & Compute Lab']].map(([v,s])=>'<a '+((sim?v==='studio':view===v)?'aria-current="page"':'')+' href="?view='+v+'">'+s+'</a>').join('')+'</nav><div class="choice">Study <a href="?view=studio" class="'+(!dark?'active':'')+'">A</a><a href="?view=dark" class="'+(dark?'active':'')+'">B</a></div>'
}
const caseName='<div class="case">'+icon('cube')+'<b>Plate 01</b><span>/</span>Transient conduction</div>'
function tools(){
 return '<div class="tools">'+['Perspective','Top','Relief'].map((s,i)=>btn('cam'+i,i?s:'Angled',['cube','top','relief'][i],camera===s)).join('')+'<i></i>'+(camera==='Relief'?'Height encodes temperature':btn('lines','Contours','line',lines))+btn('reset','Reset','reset')+'</div>'
}
function timeline(){
 return '<footer><button id="play" aria-label="Play or pause">'+icon(timer?'pause':'play')+'</button><output id="sec"></output><div class="track"><input id="time" type="range" min="0" max="30" value="'+time+'" aria-label="Time in seconds"><div>'+Array.from({length:7},(_,i)=>'<span>'+i*5+' s</span>').join('')+'</div></div></footer>'
}
const plotKey=(a,b)=>'<div class="key"><span>'+a+'</span><span>'+b+'</span></div>'
function properties(){
 return '<aside><section><div class="row"><h2>Case setup</h2>'+(dark?btn('close','Close','close'):'')+'</div><details><summary>Plate 01 <small>200 × 200 × 2 mm</small></summary>'+row('Fixed edges & initial','25 °C')+row('Broad faces','Insulated')+row('Diffusivity','80 mm²/s')+'</details><label>Material<select id="material"><option>Aluminium</option><option disabled>Copper — unsupported</option><option disabled>Steel — unsupported</option></select></label><div class="field">Heater position</div><div class="seg">'+btn('left','A · Left','',!right)+btn('right','B · Right','',right)+'</div><label class="row" for="power">Power <b id="watts">'+power+' W</b></label><input id="power" type="range" min="5" max="30" value="'+power+'"><div class="ends"><span>5 W</span><span>30 W</span></div>'+btn('run','Run case','play',false,'primary')+'</section><section><div class="row"><h2>Probe P</h2>'+btn('peak','Find peak','pin')+'</div><div id="sample"></div><canvas class="chart" title="Temperature (°C) vs time (s)" aria-label="Temperature in °C over time in seconds"></canvas>'+plotKey('Prediction','Reference')+'<div id="readout"></div></section></aside>'
}
function studio(){
 return (!dark?'<div class="toolbar">'+caseName+tools()+'</div>':'')+'<div class="work"><article><div class="scene"><canvas id="plate" tabindex="0" aria-label="Plate 01. Use arrows to move probe."></canvas><div class="caption">'+(dark?caseName:'')+'<h1>Temperature field</h1><span id="source"></span></div><div id="scale"></div><div class="hint">Click to probe &nbsp; · &nbsp; Arrow keys to adjust '+(camera==='Top'?'':' &nbsp; · &nbsp; Drag to rotate')+'</div></div>'+(dark?'<div class="dock">'+tools()+btn('drawer','Case setup','setup',drawer)+(drawer?'':btn('runDark','Run case','play',false,'primary'))+'</div>':'')+timeline()+'</article>'+(!dark||drawer?properties():'')+'</div>'
}
function maps(names){
 return '<div class="maps">'+names.map((s,i)=>'<figure><h2>'+s+'</h2><canvas class="map" '+(!lab?'tabindex="0"':'')+' aria-label="'+s+(!lab?' · Use arrows to place Q':'')+'"></canvas></figure>'+(i===1||i===2?legend(i===2):'')).join('')+'</div>'
}
function investigation(){
 return '<div class="toolbar">'+caseName+'<b>10 W &nbsp; · &nbsp; 30 s &nbsp; · &nbsp; Virtual experiment</b>'+btn('new','New hidden case','reset')+'</div><div class="work"><article class="sheet"><h1>Which heater is active?</h1><p>The centre probe reads <b>'+temp(ref[30][center])+'</b> in both cases. Place Q on either prediction to test another point.</p>'+maps(['A &nbsp; Left heater','B &nbsp; Right heater'])+'<p id="note" role="status"></p><div class="strip">PINN predictions &nbsp; · &nbsp; Top view &nbsp; · &nbsp; 200 × 200 mm &nbsp; · &nbsp; Origin at lower left</div></article><aside><section><h2>Second probe Q</h2><div id="compare"></div>'+btn('suggest','Use suggested point','pin')+btn('reveal','Reveal reading','',false,'primary')+'<div id="result" role="status"></div></section><section><h2 id="trace"></h2><canvas class="chart" aria-label="Predicted temperatures in °C over 30 seconds"></canvas>'+plotKey('A · Left','B · Right')+'</section><section><b>Inverse property estimation</b><p>Future workflow · Fit unknown power from probe histories.</p></section></aside></div>'
}
function research(){
 return '<div class="toolbar">'+caseName+'<b>Heater A &nbsp; · &nbsp; 10 W &nbsp; · &nbsp; 41 × 41 samples</b></div><article class="sheet"><h1>Field comparison</h1><p id="summary"></p>'+maps(['PINN prediction','Finite difference','Absolute error'])+timeline()+'<div class="tabs">'+['Accuracy','Training','Device comparison'].map((s,i)=>btn('tab'+i,s,'',tab===s)).join('')+'</div><div id="details"></div></article>'
}
function render(){
 $('main').innerHTML=sim?studio():lab?research():investigation()
 const on=(id,f)=>{let el=$('#'+id);if(el)el.onclick=f}
 if(sim||lab){
 on('play',play)
 $('#time').oninput=e=>{stop();time=+e.target.value;draw()}
 }
 if(sim){
 on('drawer',()=>{drawer=!drawer;render();$(drawer?'#close':'#drawer').focus()});on('close',()=>{drawer=false;render();$('#drawer').focus()})
 for(let id of ['run','runDark'])on(id,()=>{stop();time=0;if(dark){drawer=false;render()}play()})
 for(let id of ['left','right'])on(id,()=>{if(right!==(id==='right')){right=!right;probe=mirror(probe);render();$('#'+id).focus()}})
 if($('#power'))$('#power').oninput=e=>{power=+e.target.value;draw()}
 on('peak',()=>{probe=right?850:830;draw()})
 ;['Perspective','Top','Relief'].forEach((s,i)=>on('cam'+i,()=>{camera=s;render();$('#cam'+i).focus()}))
 on('reset',()=>{angle=.49;camera='Perspective';render()})
 on('lines',()=>{lines=!lines;render();$('#lines').focus()})
 }else if(!lab){
 on('new',()=>{q=null;read=false;hidden=Math.random()<.5;msg='';draw()})
 on('suggest',()=>choose(suggest(30)))
 on('reveal',()=>{read=true;draw()})
 }else ['Accuracy','Training','Device comparison'].forEach((s,i)=>on('tab'+i,()=>{tab=s;render();$('#tab'+i).focus()}))
 if(!lab)all('#plate,.map').forEach(c=>{
 let start
 c.onpointerdown=e=>{start=[e.clientX,e.clientY,angle];c.setPointerCapture(e.pointerId)}
 c.onpointermove=e=>{if(start&&sim&&camera!=='Top'&&Math.abs(e.clientX-start[0])>4){angle=Math.min(1.35,Math.max(.44,start[2]+(e.clientX-start[0])*.006));draw()}}
 c.onpointerup=e=>{
 if(!start)return
 let moved=Math.hypot(e.clientX-start[0],e.clientY-start[1]);start=null;if(moved>5)return
 let best=Infinity,k
 c.points.forEach(([x,y],i)=>{let d=Math.hypot(x-e.offsetX,y-e.offsetY);if(d<best){best=d;k=i}})
 if(best<c.clientWidth/30)choose(k)
 }
 c.onpointercancel=()=>start=null
 c.onkeydown=e=>{
 let step={ArrowUp:41,ArrowDown:-41,ArrowLeft:-1,ArrowRight:1}[e.key]
 if(!step)return;e.preventDefault()
 let i=sim?probe:q??center
 for(let n=i+step;n>=0&&n<n2;n+=step){
 if(Math.abs(step)===1&&Math.floor(n/41)!==Math.floor(i/41))break
 if(sim||allowed(n)){choose(n);break}
 }
 }
 })
 draw()
}
function choose(i){
 if(sim)probe=i
 else if(allowed(i)){q=i;read=false;msg=''}
 else msg='Choose an interior point outside the dashed circles and away from P.'
 draw()
}
function stop(){clearInterval(timer);timer=null;if($('#play'))$('#play').innerHTML=icon('play')}
function play(){
 if(timer)return stop()
 if(time===30)time=0
 $('#play').innerHTML=icon('pause');draw()
 timer=setInterval(()=>{time++;if(time>=30)stop();draw()},320)
}
function draw(){
 if(sim||lab){$('#sec').textContent=time+' s';$('#time').value=time;$('#time').style.setProperty('--fill',time*100/30+'%')}
 if(sim){
 const at=i=>right?mirror(i):i,f=power/10,p=at(probe)
 plate($('#plate'),pred[time].map((_,i)=>pred[time][at(i)]*f),7*f)
 $('#source').textContent='PINN prediction  ·  Heater '+(right?'B':'A')+'  ·  '+power+' W  ·  '+time+' s'
 $('#scale').innerHTML=legend()
 if($('#sample')){
 $('#watts').textContent=power+' W';$('#power').style.setProperty('--fill',(power-5)*4+'%')
 $('#sample').innerHTML=row('Position',pos(probe))+'<small class="units">°C over time (s)</small>'
 chart($('.chart'),pred.map(v=>25+f*v[p]),ref.map(v=>25+f*v[p]),[25,25+Math.max(1,Math.ceil(f*pred[30][p]))])
 $('#readout').innerHTML=row('Prediction',temp(f*pred[time][p],3))+row('Reference',temp(f*ref[time][p],3))+row('Absolute error',(residual[time][p]*f*1000).toFixed(2)+' mK')
 }
 }else{
 all('.map').forEach((c,i)=>map(c,i===0?pred[time]:lab?(i===1?ref:residual)[time]:pred[time].map((_,j)=>pred[time][mirror(j)]),i===2))
 if(lab)return labDetails()
 const i=q??center,s=suggest(30),a=pred[30][i],b=pred[30][mirror(i)],obs=ref[30][hidden?mirror(i):i],A=Math.abs(a-obs)<=.1,B=Math.abs(b-obs)<=.1
 $('#note').textContent=msg||'Keep Q at least 25 mm from both heater centres. Use the arrow keys for 5 mm steps.'
 $('#compare').innerHTML=row('Position',q?pos(i):'Unplaced')+row('Prediction A',q?temp(a):'—')+row('Prediction B',q?temp(b):'—')+row('Your gap',q?gap(i,30).toFixed(2)+' °C':'—')+'<hr>'+row('Best gap · '+pos(s),gap(s,30).toFixed(2)+' °C')
 $('#reveal').disabled=!q||read
 $('#result').innerHTML=read?row('Virtual reading',temp(obs))+'<b>'+(A&&B?'Both still fit':A?'Only A fits':B?'Only B fits':'Neither fits')+'</b> · ±0.10 °C':'<p>Hidden finite difference reading · ±0.10 °C tolerance</p>'
 $('#trace').textContent=(q?'Q':'P')+' history · °C over time (s)'
 chart($('.chart'),pred.map(v=>25+v[i]),pred.map(v=>25+v[mirror(i)]),[25,25+Math.max(1,Math.ceil(Math.max(a,b)))])
 }
}
function labDetails(){
 let e=residual[time],r=report.rows
 $('#summary').innerHTML='At '+time+' s the model differs from the reference by at most <b>'+(Math.max(...e)*1000).toFixed(2)+' mK</b>. Frame RMSE is <b>'+(1000*rms(e)).toFixed(2)+' mK</b>.'
 $('#details').innerHTML=tab==='Accuracy'?'<div><b>Error over time · mK</b>'+plotKey('Maximum','RMSE')+'<p>31 frames · 1 s intervals</p></div><canvas class="chart" aria-label="Error in millikelvin against seconds"></canvas><div>'+row('All frames · RMSE',(1000*rms(residual.map(rms))).toFixed(3)+' mK')+row('Reference','81 × 81 · 0.0125 s')+'<p>Numerical agreement only. No sensor data.</p></div>':tab==='Training'?'<div><b>Saved fit · engine/train.py</b><p>20 × 20 sine modes, each with 24 fixed tanh features. Least squares fits the output coefficients to the projected heat equation at 256 times per mode. No temperature labels.</p></div><div><b>Reference · ui/physics.js</b><p>Explicit diffusion on an independent grid. The comparison samples every second at 5 mm intervals. Energy balance remains unverified.</p></div>':'<div><b>'+report.host+' · '+report.backend+'</b><p>ui/example.json · 10 W<br>Median kernel times only. Utilization unavailable. MPS and CUDA pending.</p></div><table><tr><th>CPU</th><th>Fit · 20 steps</th><th>Speedup</th><th>Predict</th><th>Speedup</th><th>RMSE</th></tr>'+r.map(x=>'<tr><td>'+x.name+'</td><td>'+x.train+' ms</td><td>'+(r[0].train/x.train).toFixed(2)+'×</td><td>'+x.predict+' ms</td><td>'+(r[0].predict/x.predict).toFixed(2)+'×</td><td>'+x.rmse.toFixed(5)+' °C</td></tr>').join('')+'</table>'
 if(tab==='Accuracy')chart($('.chart'),residual.map(v=>1000*Math.max(...v)),residual.map(v=>1000*rms(v)),[0,12])
}
nav();render();window.onresize=draw
document.onkeydown=e=>{if(dark&&drawer&&e.key==='Escape'){drawer=false;render();$('#drawer').focus()}}
