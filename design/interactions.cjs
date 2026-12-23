const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1280,height:800}}),errors=[]
 p.on('pageerror',e=>errors.push(e))
 const go=v=>p.goto('http://127.0.0.1:8727/?view='+v)
 const click=id=>p.click('#'+id),shot=name=>p.screenshot({path:'shots/'+name+'.png'}),read=id=>p.innerText('#'+id)
 await go('studio')
 await p.press('#plate','ArrowRight');assert.match(await read('sample'),/85, 120/)
 await click('right');await click('peak');assert.match(await read('sample'),/150, 100/)
 await p.press('#power','End');assert.equal(await read('watts'),'30 W')
 await click('cam1');await shot('top');await click('cam2');await shot('relief')
 await click('run');await p.waitForFunction(()=>document.querySelector('#sec').innerText==='2 s');await click('play')
 await p.press('#time','End');assert.equal(await read('sec'),'30 s')
 await go('dark');await click('drawer');await shot('drawer');await p.keyboard.press('Escape');assert.equal(await p.locator('aside').count(),0)
 await go('probe');await p.locator('.map').first().press('ArrowUp');await click('reveal')
 assert.match(await read('result'),/Both still fit/);await shot('ambiguous')
 await click('suggest');await click('reveal');assert.match(await read('result'),/Only [AB] fits/);await shot('resolved')
 await go('lab');await click('tab1');await click('tab2');assert.match(await read('details'),/0.86×/);await shot('devices')
 await p.press('#time','Home');assert.match(await read('summary'),/0.00 mK/)
 assert.deepEqual(errors,[]);console.log('Chrome interaction checks passed')
 }finally{await b.close()}
})()
