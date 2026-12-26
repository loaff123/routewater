import {analyze,project} from '../engine.mjs'
import {indexLine} from '../geometry.mjs'
import data from '../melbourne.json' with {type:'json'}
import {cpus} from 'node:os'
import assert from 'node:assert/strict'

// Baseline assigns each 25 m bin the state at its midpoint. Last bin is truncated.
// Evaluate every single closure on the same bins, including non-contributing IDs.
function sample(points,sites,r){
  const line=indexLine(points)
  let total=0
  for(let i=1;i<points.length;i++) total+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1])
  const bins=[]
  for(let a=0;a<total;a+=25){
    const b=Math.min(a+25,total),[x,y]=line.at((a+b)/2)
    const hit=sites.filter(s=>(s.x-x)**2+(s.y-y)**2<r*r)
    bins.push({length:b-a,n:hit.length,id:hit[0]?.id})
  }
  function test(id){
    let gap=0,longest=0,lost=0,covered=0,gaps=0
    for(const b of bins){
      const failed=b.n===1 && b.id===id
      if(failed) lost+=b.length
      if(b.n===0||failed){
        if(!gap) gaps++
        gap+=b.length
        longest=Math.max(longest,gap)
      }else{gap=0;covered+=b.length}
    }
    return {id,covered,longest,lost,gaps}
  }
  return {...test(null),outages:sites.map(s=>test(s.id)).sort((a,b)=>b.lost-a.lost)}
}
function timing(f){
  for(let i=0;i<8;i++) f()
  const values=[]
  for(let i=0;i<30;i++){
    const t=performance.now();f();values.push(performance.now()-t)
  }
  values.sort((a,b)=>a-b)
  return {median_ms:(values[14]+values[15])/2,p95_ms:values[28],values_ms:values}
}
const cases=[]
let timings,missed=0
for(const route of data.walks){
  const {points,sites}=project({route,sites:data.sites})
  for(const r of [40,50,60,70,80,90,100,110,120,130,140,150]){
    const exact=()=>analyze(points,sites,r), sampled=()=>sample(points,sites,r)
    const a=exact(),b=sampled()
    const describe=v=>({ties:v.outages.filter(o=>o.lost>0&&Math.abs(o.lost-v.outages[0].lost)<1e-8).map(o=>o.id),covered:v.covered,longest:v.longest,gaps:Array.isArray(v.gaps)?v.gaps.length:v.gaps,
      top:v.outages[0].lost>0?v.outages[0].id:null,loss:v.outages[0].lost})
    cases.push({vertices:route.length,r,continuous:describe(a),sample:describe(b)})
    if(a.gaps.length>b.gaps) missed++
    if(r===80&&route.length===1362){
      timings={continuous:timing(exact),sample:timing(sampled)}
      assert(timings.continuous.p95_ms<500)
    }
  }
}
assert(missed>0)
const error=key=>cases.map(x=>Math.abs(x.continuous[key]-x.sample[key]))
const summary={fewerGaps:missed,topMismatch:cases.filter(x=>x.continuous.top!==x.sample.top).length,
  strictReversals:cases.filter(x=>x.continuous.top && x.sample.top && !x.sample.ties.includes(x.continuous.top)).length,
  worstLength:Math.max(...error('covered')),worstLongest:Math.max(...error('longest'))}
console.log(JSON.stringify({environment:{node:process.version,platform:process.platform,cpu:cpus()[0].model},summary,timings,cases},null,2))
