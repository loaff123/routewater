import {analyze,project} from '../engine.mjs'
import {indexLine,gapFeatures} from '../geometry.mjs'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import data from '../melbourne.json' with {type:'json'}
const line=[[0,0],[1,0]],tap={id:'A',x:0,y:0}
for(const [points,sites,r,reason] of [
  [[],[],1,/size/], [[[0,0],[0,0]],[],1,/length/], [line,[tap,tap],1,/id/],
  [line,[{...tap,id:'<img>'}],1,/id/], [line,[{...tap,y:NaN}],1,/coordinates/],
  [line,[tap],Infinity,/radius/], [line,[tap],-1,/radius/], [line,[tap],0,/radius/],
  [Array(20001).fill([0,0]),[],1,/size/], [Array(10001).fill([0,0]),Array(500).fill(tap),1,/size/],
  [Array.from({length:1002},(_,i)=>[i%2,0]),Array.from({length:200},(_,i)=>({...tap,id:String(i)})),5,/density/]
]) assert.throws(()=>analyze(points,sites,r),reason)
assert.throws(()=>project({route:[[179.99,0],[-179.99,0]],sites:[]}),/extent/)
assert.throws(()=>project({route:[[0,89],[0,89.01]],sites:[]}),/coordinates/)
assert.throws(()=>project({route:line,sites:[]}),/extent/)
const raw={route:[[144,-37],[144,-37],[144,-37.001],[144.001,-37.001]],sites:[]}
const p=project(raw),idx=indexLine(p.points)
const all=analyze(p.points,p.sites,1)
const g=gapFeatures(idx,p,all,1,null,'test')
assert.deepEqual(g.features[0].geometry.coordinates,[raw.route[0],...raw.route.slice(2)])
assert.deepEqual(idx.slice(0,20),[[0,0],[0,-20]])
const cli=fileURLToPath(new URL('../cli.mjs',import.meta.url))
const bad=spawnSync(process.execPath,[cli,fileURLToPath(new URL('./corrupt.json',import.meta.url))])
assert.equal(bad.status,1);assert.match(String(bad.stderr),/Cannot analyse input: id/)
const good=spawnSync(process.execPath,[cli,'demo','80','--full'])
assert.equal(good.status,0)
const result=JSON.parse(good.stdout)
assert.equal(result.outages.length,338)
assert.equal(result.outages[0].id,'1749940')
assert(Math.abs(result.outages[0].longest-292.5036551)<1e-6)
let checked=0
for(const route of data.walks){
  const {points,sites}=project({route,sites:data.sites})
  for(let r=40;r<=150;r+=10){
    const base=analyze(points,sites,r)
    assert(Math.abs(base.outages.reduce((sum,row)=>sum+row.lost,base.shared)-base.covered)<1e-6)
    for(const o of base.outages){
      if(!base.intersecting.includes(o.id)){
        assert.equal(o.lost,0);assert.equal(o.longest,base.longest);continue
      }
      const after=analyze(points, sites.filter(s=>s.id!==o.id),r)
      assert(Math.abs(base.covered-after.covered-o.lost)<1e-6)
      assert(Math.abs(after.longest-o.longest)<1e-6)
      checked++
    }
  }
}
console.log(JSON.stringify({realClosureRecomputations:checked,corruptRejected:true}))
