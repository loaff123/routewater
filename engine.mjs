// All linear distances below are metres in a single local Cartesian plane.
const valid = x => Number.isFinite(x) && Math.abs(x) <= 100000
const EPS = 1e-8
function check(points,sites,r) {
  if (!Array.isArray(points) || points.length < 2 || points.length > 20000 ||
      !Array.isArray(sites) || sites.length > 5000 || points.length*sites.length > 5e6)
    throw Error('size')
  if (!Number.isFinite(r) || r < .01 || r > 5000) throw Error('radius')
  if (points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(valid))) throw Error('coordinates')
  const ids=new Set()
  for (const s of sites) {
    if (!s || !valid(s.x) || !valid(s.y)) throw Error('coordinates')
    if (typeof s.id!=='string' || !/^[a-zA-Z0-9_.-]{1,48}$/.test(s.id) || ids.has(s.id))
      throw Error('id')
    ids.add(s.id)
  }
}

export function analyze(points,sites,r) {
  check(points,sites,r)
  const events=[], intersecting=new Set()
  let total=0
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1], [X,Y]=points[i]
    const len=Math.hypot(X-x,Y-y)
    if(!len) continue
    if(len<EPS || total+len>500000) throw Error('length')
    const ux=(X-x)/len, uy=(Y-y)/len
    const west=Math.min(x,X)-r, east=Math.max(x,X)+r
    const south=Math.min(y,Y)-r, north=Math.max(y,Y)+r
    for(const s of sites){
      if(s.x<west || s.x>east || s.y<south || s.y>north) continue
      const dx=s.x-x, dy=s.y-y
      const leftTerm=dx*(Y-y), rightTerm=dy*(X-x)
      const h=Math.abs(leftTerm-rightTerm)/len
      const roundoff=8*Number.EPSILON*(Math.abs(leftTerm)+Math.abs(rightTerm)+r*len)/len
      if(r-h<=roundoff) continue
      const t=dx*ux+dy*uy, half=Math.sqrt((r-h)*(r+h))
      const a=Math.max(0,t-half), b=Math.min(len,t+half)
      if(b-a>EPS){
        if(events.length>=400000) throw Error('density')
        intersecting.add(s.id)
        events.push([total+a,1,s.id],[total+b,-1,s.id])
      }
    }
    total+=len
  }
  if(total<=EPS) throw Error('length')
  events.sort((a,b)=>a[0]-b[0] || a[1]-b[1])
  // Multiplicities keep adjacent visits safe at coincident boundaries.
  const active=new Map(), spans=[]
  let last=0
  function emit(end){
    if(end<=last) return
    const kind=active.size===0?'gap':active.size===1?'single':'shared'
    const id=kind==='single'?active.keys().next().value:null
    const prev=spans.at(-1)
    if(prev && prev.kind===kind && prev.id===id) prev.end=end
    else spans.push({start:last,end,kind,id})
    last=end
  }
  for(let j=0;j<events.length;){
    const p=events[j][0]
    if(p-last>EPS) emit(p)
    while(j<events.length && events[j][0]-p<=EPS){
      const [,delta,id]=events[j++]
      const n=(active.get(id)||0)+delta
      if(n) active.set(id,n)
      else active.delete(id)
    }
  }
  emit(total)
  const gaps=[], byId=new Map(sites.map(s=>[s.id,{id:s.id,lost:0,longest:0}]))
  let covered=0,shared=0,longest=0
  for(let i=0;i<spans.length;i++){
    const {start,end,kind,id}=spans[i], length=end-start
    if(kind==='gap'){
      gaps.push([start,end]);longest=Math.max(longest,length);continue
    }
    covered+=length
    if(kind==='shared'){shared+=length;continue}
    // Stitch exclusive runs across pre-existing gaps in one pass per span.
    const row=byId.get(id), left=spans[i-1], right=spans[i+1]
    const a=left?.kind==='gap'?left.start:start
    const b=right?.kind==='gap'?right.end:end
    row.lost+=length
    row.from=row.to===start?row.from:a
    row.to=b
    row.longest=Math.max(row.longest,b-row.from)
  }
  const outages=Array.from(byId.values(),v=>({id:v.id,lost:v.lost,longest:Math.max(longest,v.longest)}))
  outages.sort((a,b)=>b.lost-a.lost || (a.id<b.id?-1:a.id>b.id?1:0))
  return {total,covered,shared,longest,gaps,spans,outages,intersecting:[...intersecting]}
}

// WGS84 coordinates are linearised on a sphere at the first route point.
export function project(data){
  if(!data || !Array.isArray(data.route)||!Array.isArray(data.sites)||
     data.route.length<2||data.route.length>20000||data.sites.length>5000) throw Error('size')
  const scale=6371008.8*Math.PI/180
  function pair(p){
    if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||
       Math.abs(p[0])>180||Math.abs(p[1])>80) throw Error('coordinates')
    return p
  }
  const [lon,lat]=pair(data.route[0])
  const sx=scale*Math.cos(lat*Math.PI/180)
  function local(p){
    const [a,b]=pair(p),x=(a-lon)*sx,y=(b-lat)*scale
    if(Math.hypot(x,y)>25000) throw Error('extent')
    return [x,y]
  }
  const points=data.route.map(local)
  const sites=data.sites.map(s=>{
    const [x,y]=local([s?.lon,s?.lat])
    return {id:s.id,x,y}
  })
  return {points,sites,origin:[lon,lat],degrees:[1/sx,1/scale]}
}
