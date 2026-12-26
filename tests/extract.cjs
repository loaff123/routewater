// node tests/extract.cjs directory-of-GeoJSON-exports > melbourne.json
const fs=require('node:fs')
const read=id=>JSON.parse(fs.readFileSync(process.argv[2]+'/'+id+'.json','utf8')).features
const sites=read('drinking-fountains').map(f=>({
  id:String(f.properties.assetid),lon:f.geometry.coordinates[0],lat:f.geometry.coordinates[1]
})).sort((a,b)=>a.id<b.id?-1:1)
const walks=read('self-guided-walks').filter(f=>f.geometry.type==='LineString'&&
  f.properties.name==='Fitzroy Gardens'&&f.geometry.coordinates.length>=500)
  .map(f=>f.geometry.coordinates).sort((a,b)=>b.length-a.length)
if(walks.length!==3||sites.length!==338) throw Error('Snapshot changed. Review before replacing.')
console.log(JSON.stringify({walks,sites}))
