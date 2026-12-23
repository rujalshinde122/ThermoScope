const fs=require('fs'),vm=require('vm'),assert=require('assert')
const root=require('path').join(__dirname,'..')
const html=fs.readFileSync(root+'/ThermoScope.html','utf8')
const js=html.split('<script>')[1].split('</script>')[0]
const els={}
const canvas=process.env.CANVAS&&require(process.env.CANVAS)
function element(id){
 const obj=canvas&&['scene','plot'].includes(id)?canvas.createCanvas(800,500):{}
 return Object.assign(obj,{getBoundingClientRect:()=>({width:800,height:id==='scene'?505:132}),classList:{toggle(){}},getContext:obj.getContext||(()=>new Proxy({getImageData:()=>({data:new Uint8Array(800*505*4)})},{get:(o,k)=>o[k]||(()=>{})}))})
}
const modes=[0,1,2].map(element)
let context={document:{getElementById:id=>els[id]??=element(id),querySelectorAll:()=>modes},window:{addEventListener(){}},clearInterval,console,assert,performance,requestAnimationFrame:f=>f()}
vm.runInNewContext(js+`
assert(rms(residual.map(v=>rms(v)))<.0011)
assert(Math.max(...pred[0])===0)
assert(Math.abs(pred[30][840]-2.04)<.001)
assert(Math.abs(gap(suggest(30),30)-3.727)<.001)
assert(pick.includes(830))
`,context)
for(let i=0;i<3;i++){
 modes[i].onclick()
 if(i===1){els.recommend.onclick();els.test.onclick();assert(els.inspector.innerHTML.includes('heater'))}
 if(canvas)for(let name of ['scene','plot'])fs.writeFileSync('/tmp/'+name+i+'.png',els[name].toBuffer('image/png'))
}
modes[0].onclick();els.field.onchange({target:{selectedIndex:2}});els.top.onclick();els.mesh.onclick();els.time.oninput({target:{value:0}})
console.log('Field, probe, mesh, modes and validation checks passed')
modes[2].onclick();els.fit.onclick();console.log(els.context.innerHTML);assert(els.context.innerHTML.includes('Live CPU weights active'))
