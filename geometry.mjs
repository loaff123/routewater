// Distance along the input polyline, including any repeated traversals.
export function indexLine(points){
  const distance=[0]
  for(let i=1;i<points.length;i++){
    distance.push(distance[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]))
  }
  function locate(s){
    if(s<=0) return [0,points[0]]
    if(s>=distance.at(-1)) return [points.length-1,points.at(-1)]
    let lo=0,hi=distance.length-1
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(distance[mid]<=s) lo=mid
      else hi=mid
    }
    const t=(s-distance[lo])/(distance[hi]-distance[lo])
    return [lo,points[lo].map((x,k)=>x+t*(points[hi][k]-x))]
  }
  function slice(a,b){
    const [i,start]=locate(a),[j,end]=locate(b)
    const path=[start]
    for(let k=i+1;k<=j;k++) if(distance[k]>a && distance[k]<b) path.push(points[k])
    path.push(end)
    return path
  }
  return {slice,at:s=>locate(s)[1]}
}

export function gapFeatures(line,projection,result,radius,closed,source){
  const {origin,degrees}=projection
  return {type:'FeatureCollection',source,radius_m:radius,closed,
    features:result.gaps.map(([start,end],i)=>({
      type:'Feature',properties:{gap:i+1,start_m:start,end_m:end,length_m:end-start,radius_m:radius,closed},
      geometry:{type:'LineString',coordinates:line.slice(start,end).map(p=>p.map((v,k)=>origin[k]+v*degrees[k]))}
    }))}
}
