import {project,analyze} from './engine.mjs'
import {indexLine,gapFeatures} from './geometry.mjs'

const $=id=>document.getElementById(id)
const words={
  kicker:['Fieldwork / Drinking fountains','实地核查 / 饮水点'],
  title:['Where does the water run out?','沿途哪里缺少饮水点？'],
  lead:['Screen a walk by straight-line distance. Check paths, barriers and working taps in person.','按直线距离初筛。通行条件、障碍物和供水状态需到现场核实。'],
  download:['↓  Audit JSON','↓  审核报告 JSON'], walk:['Walk section','步道片段'],
  radius:['Search radius','搜索半径'],upload:['Open local JSON','打开本地 JSON'],
  distance:['Walk length','路线长度'],cover:['Within range','覆盖比例'],backup:['Two or more in range','至少两个点覆盖'],
  long:['Longest gap','最长空白'],gap:['Gap','空白'],one:['One','单点'],many:['Backup','有备用'],site:['Fountain','饮水点'],
  trace:['Follow the walk','沿线查看'],what:['Scenario / 01','情景 / 01'],closure:['Take a fountain offline','模拟单点停用'],
  rank:['Ranked by metres of coverage lost. Includes every site covering part of this walk.','按新增空白长度排序。列出覆盖这段步道的所有点。'],
  inspect:['Find a gap','定位空白段'],geo:['↓  Gaps as GeoJSON','↓  空白段 GeoJSON'],
  notes:['Method & custom input','计算方法与自定义输入'],
  method:['Each line is a separate section, not a full itinerary. The rings show a local flat-earth radius. The dashed line marks gaps. Overlapping visits appear separately in the strip. Tangencies count for zero length. Distinct asset IDs count separately, even at the same location.','每条线是独立片段，并非完整行程。圆圈表示局部平面半径，虚线表示空白。重复经过的路段在下方色带上分别计算。相切不计长度，同址不同编号分开计算。'],
  input:['Use a JSON file up to 2 MB. Supply route as [longitude, latitude] pairs and sites as objects with id, lon and lat. Stay within 25 km of the start. Only the bundled example is fetched. Your file stays in this tab.','可打开 2 MB 以内的 JSON。route 为 [经度, 纬度] 数组，sites 为含 id、lon、lat 的对象数组。所有坐标须在起点 25 公里内。页面只请求内置样例，你的文件仅在本标签页处理。'],
  example:['↓  Example input · A','↓  示例输入 · A'],credit:['Example sections and point coordinates adapted from City of Melbourne','示例路线片段和点位坐标改编自墨尔本市政府'],
  all:['All available','全部可用'],full:['No gaps in this scenario.','此情景无空白段。'],
  dense:['Too many intervals for the map. Use the CLI for this closure.','区间过多，请用命令行分析本次停用。'],
  invalid:['Invalid input. Check the example, unique IDs and size limits.','输入有误。请核对示例、唯一编号和规模限制。'],
  garden:['Fitzroy Gardens','菲茨罗伊花园'],local:['Local file','本地文件'],start:['Start','起点'],
  map:['Walk, coverage circles and cursor. See the gap list for distances.','路线、覆盖圆和当前位置。距离详见空白列表。'],
  source:['Example data unavailable. Serve the static files over HTTP.','无法读取样例。请用 HTTP 提供静态文件。']
}
let zh=0,sample,custom,base,result,model,line,closed=null,position,selected=0
const t=k=>words[k][zh], m=x=>x>0&&x<.05?'<0.05 m':x.toFixed(1)+' m'
const input=()=>selected===3?custom:{route:sample.walks[selected],sites:sample.sites}
const radius=()=>Number($('radius').value)
function download(name,body){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(body)],{type:'application/json'}))
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function saveSource(section=selected){
  return section===3?'User input':'City of Melbourne, Self Guided Walks and Drinking fountains (CC BY 4.0). Extracted coordinates, section '+(section+1)+'. https://data.melbourne.vic.gov.au/ https://creativecommons.org/licenses/by/4.0/'
}
function locale(){
  document.documentElement.lang=zh?'zh-CN':'en'
  $('language').textContent=zh?'English':'简体中文'
  document.querySelectorAll('[data-k]').forEach(el=>el.textContent=t(el.dataset.k))
  $('walk').replaceChildren(...sample.walks.map((_,i)=>new Option(t('garden')+' · '+String.fromCharCode(65+i),i)))
  if(custom) $('walk').add(new Option(t('local'),3))
  $('walk').value=selected
}
function choice(parent,label,value,action,pressed){
  const button=document.createElement('button'), b=document.createElement('b')
  button.className='choice';button.textContent=label;b.textContent=value
  if(pressed!==undefined) button.setAttribute('aria-pressed',pressed)
  button.append(b);button.onclick=action;$(parent).append(button)
  return button
}
function prepare(data){
  const p=project(data)
  if(p.points.length*p.sites.length>1000000||p.sites.length>1000||
    p.points.length>10000) throw Error('size')
  const a=analyze(p.points,p.sites,radius())
  if(a.total<1||a.spans.length>3000) throw Error('density')
  return {p,a}
}
function use({p,a}){
  model=p;base=a;line=indexLine(p.points);closed=null
  $('cursor').value=500
  render()
}
function reload(){
  try{use(prepare(input()));$('error').textContent=''}
  catch{
    $('radius').value=$('metres').textContent.split(' ')[0]
    selected=Number($('walk').dataset.previous||0);$('walk').value=selected
    $('error').textContent=t('invalid')
  }
}
function render(next=closed){
  $('walk').dataset.previous=selected
  const candidate=next===null?base:analyze(model.points,model.sites.filter(s=>s.id!==next),radius())
  if(candidate.spans.length>3000){$('error').textContent=t('dense');return}
  $('error').textContent=''
  closed=next;result=candidate
  $('metres').textContent=m(radius())
  $('distance').textContent=m(result.total)
  const percentage=100*result.covered/result.total
  $('cover').textContent=result.gaps.length&&percentage>=99.95?'>99.9%':percentage.toFixed(1)+'%'
  $('backup').textContent=m(result.shared)
  $('long').textContent=m(result.longest)
  const choices=$('choices'),scroll=choices.scrollTop
  choices.replaceChildren()
  function pick(id){
    render(id)
    choices.querySelector('[aria-pressed=true]').focus({preventScroll:true})
  }
  choice('choices',t('all'),m(0),()=>pick(null),!closed)
  base.outages.filter(o=>base.intersecting.includes(o.id)).forEach((o,i)=>
    choice('choices',(i+1)+' · #'+o.id,(o.lost?'−':'')+m(o.lost),()=>pick(o.id),closed===o.id))
  choices.scrollTop=scroll
  $('impact').textContent=zh?'最长空白变化 '+m(base.longest)+' → '+m(result.longest):
    'Longest gap   '+m(base.longest)+' → '+m(result.longest)
  $('gaps').replaceChildren()
  if(!result.gaps.length) $('gaps').textContent=t('full')
  for(const [a,b] of result.gaps) choice('gaps',m(a)+' – '+m(b),m(b-a),()=>{
    $('cursor').value=Math.round(1000*(a+b)/2/result.total)
    locate((a+b)/2)
    $('cursor').focus()
  })
  draw()
}
function svg(parent,tag,attrs,label){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [key,val] of Object.entries(attrs)) el.setAttribute(key,val)
  if(label!==undefined) el.textContent=label
  parent.append(el)
  return el
}
function draw(){
  const plot=$('plot'),strip=$('strip')
  plot.replaceChildren();strip.replaceChildren();plot.setAttribute('aria-label',t('map'))
  const xs=model.points.map(p=>p[0]),ys=model.points.map(p=>p[1])
  const relevant=model.sites.filter(s=>base.intersecting.includes(s.id))
  for(const s of relevant){xs.push(s.x);ys.push(s.y)}
  const l=Math.min(...xs),r=Math.max(...xs),b=Math.min(...ys),u=Math.max(...ys)
  const pad=Math.min(radius(),Math.max(u-b,r-l)*.22)
  const scale=Math.min(570/(r-l+2*pad),310/(u-b+2*pad))
  position=([x,y])=>[320+(x-(r+l)/2)*scale,185-(y-(b+u)/2)*scale]
  const markers=[]
  const numbers=new Map(base.outages.filter(o=>base.intersecting.includes(o.id)).map((o,i)=>[o.id,i+1]))
  for(const s of relevant){
    const [cx,cy]=position([s.x,s.y]),off=closed===s.id
    if(!off) svg(plot,'circle',{cx,cy,r:radius()*scale,fill:'#79c7bd','fill-opacity':.15,stroke:'#78a99d','stroke-dasharray':'4 4'})
    markers.push({cx,cy,off,id:s.id})
  }
  const path=pts=>pts.map(p=>position(p).join(',')).join(' ')
  svg(plot,'polyline',{points:path(model.points),fill:'none',stroke:'white','stroke-width':10,'stroke-linejoin':'round'})
  for(const s of result.spans){
    svg(plot,'polyline',{points:path(line.slice(s.start,s.end)),class:'route '+s.kind})
    svg(strip,'rect',{x:1000*s.start/result.total,width:1000*(s.end-s.start)/result.total,height:12,class:s.kind})
  }
  for(const {cx,cy,id,off} of markers){
    const number=numbers.get(id)
    const dot=svg(plot,'circle',{cx,cy,r:number?12:6,fill:off?'#b94120':'#15393c',stroke:'white','stroke-width':2})
    svg(dot,'title',{},'#'+id)
    if(number)svg(plot,'text',{x:cx,y:cy+4,fill:'white','text-anchor':'middle','font-size':12},off?'×':number)
  }
  const [x,y]=position(model.points[0])
  svg(plot,'text',{x,y:y-12,fill:'#15393c',stroke:'white','stroke-width':4,'paint-order':'stroke','font-weight':700,'text-anchor':'middle'},t('start'))
  const bar=10**Math.floor(Math.log10(110/scale))
  svg(plot,'path',{d:'M20 342v6h'+bar*scale+'v-6',stroke:'#15393c',fill:'none','stroke-width':2})
  svg(plot,'text',{x:20,y:338,fill:'#15393c','font-size':14},bar+' m')
  svg(plot,'text',{x:596,y:30,fill:'#15393c'},'↑ N')
  svg(plot,'circle',{id:'pin',r:8,fill:'#ffce56',stroke:'#15393c','stroke-width':3})
  locate()
}
function locate(d=Number($('cursor').value)*result.total/1000){
  const p=line.at(d),[cx,cy]=position(p)
  $('pin').setAttribute('cx',cx);$('pin').setAttribute('cy',cy)
  const count=model.sites.filter(s=>s.id!==closed && Math.hypot(p[0]-s.x,p[1]-s.y)<radius()).length
  $('point').textContent=m(d)+' · '+count+(zh?' 个点在范围内':' in range')
  $('cursor').setAttribute('aria-valuetext',$('point').textContent)
}
async function init(){
  sample=await (await fetch('./melbourne.json')).json()
  locale();reload()
  $('language').onclick=()=>{zh=1-zh;locale();render()}
  $('walk').onchange=()=>{selected=Number($('walk').value);reload()}
  $('radius').oninput=reload
  $('cursor').oninput=()=>locate()
  $('download').onclick=()=>download('routewater.json',{source:saveSource(),radius_m:radius(),closed,baseline:base,scenario:result})
  $('geo').onclick=()=>download('gaps.geojson',gapFeatures(line,model,result,radius(),closed,saveSource()))
  $('example').onclick=()=>download('walk.json',{source:saveSource(0),route:sample.walks[0],sites:sample.sites})
  $('upload').onclick=()=>$('file').click()
  $('file').onchange=async()=>{
    const file=$('file').files[0]
    $('file').value=''
    if(!file)return
    try{
      if(file.size>2000000) throw Error('size')
      const d=JSON.parse(await file.text())
      const prepared=prepare(d)
      custom={route:d.route,sites:d.sites};selected=3
      locale();use(prepared);$('error').textContent=''
    }catch{$('error').textContent=t('invalid')}
  }
}
init().catch(()=>{$('error').textContent=t('source')})
