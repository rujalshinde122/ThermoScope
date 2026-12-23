const {chromium}=require('playwright-core')
;(async()=>{
const browser=await chromium.launch({channel:'chrome'}),p=await browser.newPage()
p.on('pageerror',console.error)
p.on("requestfailed",r=>console.error(r.url(),r.failure()))
p.on("response",r=>{if(r.status()>399) console.error(r.url(),r.status())})
const original=process.argv.includes('original')
for(const [width,height] of [[1440,900],[1280,800],[960,600]]){
await p.setViewportSize({width,height})
for(const [i,name] of (original?['original-studio','original-investigation','original-lab']:['studio','dark','probe','lab']).entries()){
if(original){
if(!i) await p.goto('file://'+require('path').resolve('../ThermoScope.html'))
else await p.click('[data-mode="'+i+'"]')
}else await p.goto((process.argv.includes('file')?'file://'+__dirname+'/index.html':'http://127.0.0.1:8727/')+'?view='+name)
await p.waitForSelector("canvas");await p.waitForTimeout(200)
await p.screenshot({path:'shots/'+name+width+'.png'})
console.log(name,width,await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight,...Array.from(document.querySelectorAll('aside')).map(a=>a.scrollHeight-a.clientHeight)]))
}}
await browser.close()
})()
