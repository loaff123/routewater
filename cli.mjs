import {analyze,project} from './engine.mjs'
import {readFileSync,statSync} from 'node:fs'
try {
  const [, ,file,r='80',mode]=process.argv
  if(file && file!=='demo' && statSync(file).size>2000000) throw Error('size')
  const sample=!file||file==='demo'
  const d=JSON.parse(readFileSync(sample?new URL('./melbourne.json',import.meta.url):file,'utf8'))
  const {points,sites}=project(sample?{route:d.walks[0],sites:d.sites}:d)
  const result=analyze(points,sites,Number(r))
  console.log(JSON.stringify({radius:Number(r),units:'m',...(mode==='--full'?result:{
    total:result.total,covered:result.covered,shared:result.shared,longest:result.longest,
    gaps:result.gaps.length,largestLoss:result.outages[0]??null
  })},null,2))
}catch(err){
  console.error('Cannot analyse input:',err instanceof SyntaxError?'invalid JSON':err.message)
  process.exitCode=1
}
