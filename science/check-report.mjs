import {chromium} from '../studio/node_modules/playwright-core/index.mjs'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
const folder=path.resolve('runs',process.argv[2])
const browser=await chromium.launch({channel:'chrome'})
try {
 const p=await browser.newPage({viewport:{width:1280,height:800},offline:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e))
 await p.goto(pathToFileURL(path.join(folder,'review.html')).href)
 assert.deepEqual(errors,[])
 assert.match(await p.innerText('#frame'),/31.787/)
 for(const [i,key] of ['reference_C','saved_C','refined_C'].entries()){
 await p.selectOption('select',key)
 for(const tab of ['Accuracy','Energy balance','Training','Rod & device checks']){
 await p.getByRole('button',{name:tab}).click()
 assert.ok((await p.innerText('#panel')).length>70)
 if(!i)await p.screenshot({path:path.join(folder,tab.split(' ')[0]+'.png'),fullPage:true})
 }
 }
 await p.press('input','Home')
 assert.match(await p.innerText('#frame'),/25.000/)
 assert.deepEqual(errors,[])
 console.log('Offline report passed.')
} finally {await browser.close()}
