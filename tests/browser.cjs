// Runs only against loopback unless a public demo URL is explicitly provided.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {createServer}=require('node:http')
const {readFileSync,writeFileSync}=require('node:fs')
const path=require('node:path')
const root=path.resolve(__dirname,'..')
const types={'index.html':'text/html','engine.mjs':'text/javascript','app.mjs':'text/javascript',
  'geometry.mjs':'text/javascript','style.css':'text/css','melbourne.json':'application/json'}
const server=createServer((req,res)=>{
  const name=req.url.slice('/routewater/'.length)||'index.html'
  if(!req.url.startsWith('/routewater/')||!Object.hasOwn(types,name))return res.writeHead(404).end()
  res.setHeader('Content-Type',types[name]);res.end(readFileSync(path.join(root,name)))
})
async function check(browser,url,width){
  const p=await browser.newPage({viewport:{width,height:width===390?844:940},isMobile:width===390})
  p.setDefaultTimeout(5000)
  const errors=[],network=[]
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('requestfailed',r=>errors.push(r.url()))
  p.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.status()+' '+r.url());network.push(r.url())})
  async function download(id){
    const wait=p.waitForEvent('download')
    await p.click('#'+id)
    const dl=await wait
    return JSON.parse(readFileSync(await dl.path(),'utf8'))
  }
  await p.goto(url)
  const content=id=>p.locator('#'+id).textContent()
  const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.waitForSelector('#pin'); await fits()
  assert.equal(await content('long'),'86.9 m')
  if(process.env.CAPTURE) await p.screenshot({path:path.join(process.env.CAPTURE,width+'.png'),fullPage:true})
  // CSP protects the shipped document. Run test-only analysis in DevTools' page context.
  if(!await p.evaluate(()=>!!window.axe)) await p.evaluate(require('axe-core').source)
  const audit=async()=>p.evaluate(async()=> (await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]))
  const issues=await audit()
  await p.locator('#choices button').nth(1).focus()
  await p.keyboard.press('Enter')
  assert.equal(await content('long'),'292.5 m')
  assert.equal(await p.locator('#choices button:focus').getAttribute('aria-pressed'),'true')
  const report=await download('download')
  assert.equal(report.closed,'1749940')
  assert.equal(report.baseline.outages.length,338)
  assert(Math.abs(report.scenario.longest-report.baseline.outages[0].longest)<1e-6)
  const geo=await download('geo')
  assert.equal(geo.features.length,1)
  assert(geo.features[0].geometry.coordinates.length>3)
  assert.equal(geo.features[0].properties.length_m,report.scenario.longest)
  await p.click('#gaps button');assert((await content('point')).includes('0 in range'))
  await p.click('#language');await fits()
  assert.equal(await p.getAttribute('html','lang'),'zh-CN')
  assert.equal(await content('long'),'292.5 m')
  if(process.env.CAPTURE) await p.screenshot({path:path.join(process.env.CAPTURE,width+'-zh.png'),fullPage:true})
  issues.push(...await audit())
  await p.click('#language')
  await p.focus('#radius')
  for(let i=0;i<6;i++)await p.keyboard.press('ArrowRight')
  assert.equal(await content('long'),'10.2 m')
  await p.selectOption('#walk','1')
  assert.equal(Math.round(parseFloat(await content('distance'))),901)
  await p.click('summary')
  const example=await download('example')
  assert.equal(example.route.length,1362)
  const file=async d=>p.setInputFiles('#file',{name:'walk.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))})
  await file({route:[[144,-37],[144,-37.001]],sites:[]})
  await p.waitForFunction(()=>document.querySelector('#walk').value==='3')
  assert.equal(await content('long'),'111.2 m')
  await file({route:[],sites:[]})
  await p.waitForSelector('#error:visible')
  assert.equal(await content('long'),'111.2 m')
  const dense=await p.evaluate(()=>document.querySelector('#radius').value)
  const unit=6371008.8*Math.PI/180
  const route=Array.from({length:201},(_,i)=>[100*(i%2)/unit,0])
  const sites=[{id:'central',lon:50/unit,lat:0},...Array.from({length:450},(_,i)=>({
    id:'S'+i,lon:(5+i*.2)/unit,lat:Math.sqrt(Number(dense)**2-.15**2)/unit
  }))]
  await file({route,sites})
  await p.waitForFunction(()=>document.querySelector('#distance').textContent==='20000.0 m')
  await p.click('#choices button:nth-child(2)')
  await p.waitForFunction(()=>document.querySelector('#error').textContent.startsWith('Too many'))
  assert.equal(await p.getAttribute('#choices button','aria-pressed'),'true')
  assert.equal(await content('long'),'0.0 m')
  await fits()
  await p.reload();await p.waitForSelector('#pin')
  assert.equal(await content('long'),'86.9 m')
  assert(network.every(n=>n.startsWith(url)))
  console.log(JSON.stringify({width,requests:network.length,errors,issues}))
  assert.deepEqual(errors,[]);assert.deepEqual(issues,[])
  await p.close()
}
async function main(){
  if(!process.argv[2]) await new Promise(done=>server.listen(0,'127.0.0.1',done))
  const url=process.argv[2]||'http://127.0.0.1:'+server.address().port+'/routewater/'
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
  try{for(const w of [1280,390]) await check(browser,url,w)}
  finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>server.close())
