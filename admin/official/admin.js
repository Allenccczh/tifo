const $=id=>document.getElementById(id)
const api=async(action,p={})=>{
  const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json','x-findteam-local':'1'},body:JSON.stringify(p)})
  const result=await res.json()
  if(!res.ok)throw Error(result.error)
  return result
}
const el=(tag,text,parent)=>{const n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
const percent=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—'
const date=t=>new Date(t).toLocaleString('zh-CN',{hour12:false})
const audience=r=>[r.role,r.city,r.days?'近'+r.days+'天活跃':'',r.score?'档案≥'+r.score+'%':''].filter(Boolean).join(' · ')
let records=[],links,editing,uploaded,pending,busy=false,revision=0
async function guarded(fn){
  if(busy)return
  busy=true
  try{await fn()}catch(e){alert(e.message)}finally{busy=false}
}
async function refresh(){
  const result=await api('admin')
  if(!links){
    links=result.links
    for(const [value,name] of Object.entries(links))$('link').add(new Option(name,value))
    result.cities.forEach(c=>$('city').add(new Option(c,c)))
  }
  records=result.rows.sort((a,b)=>b.time-a.time)
  render()
}
function render(){
  $('rows').replaceChildren()
  $('summary').replaceChildren()
  for(const [label,key] of [['累计送达人次','delivered'],['已读人次','read'],['点击人次','click'],['活动转化人次','convert']]){
    const box=el('div',label,$('summary'))
    el('strong',records.reduce((n,r)=>n+r.stats[key],0),box)
  }
  for(const r of records.filter(r=>!$('filter').value||r.status===$('filter').value)){
    const tr=el('tr','',$('rows')), cell=t=>el('td',t,tr)
    el('small',date(r.time),cell(r.title))
    el('em',r.status,cell(''))
    el('small',r.ids.length+' 人',cell(audience(r)))
    const {delivered:d,read:a,click:c,convert:v}=r.stats
    cell(d);cell(a+' / '+(d-a));cell(percent(a,d));cell(c+' / '+percent(c,d));cell(v+' / '+percent(v,c))
    const actions=cell('')
    const button=(label,fn,extra='')=>{const b=el('button',label,actions);b.className='plain '+extra;b.onclick=fn}
    button(r.status==='草稿'?'编辑':'预览',()=>openEditor(r))
    if(['定时中','已发送'].includes(r.status)){
      const label=r.status==='定时中'?'取消定时':'撤回'
      button(label,()=>guarded(async()=>{
        if(confirm('确定'+label+'「'+r.title+'」？')){await api('revoke',{id:r.id});await refresh()}
      }),'danger')
    }
  }
  if(!$('rows').children.length)el('td','此状态暂无消息',el('tr','',$('rows'))).colSpan=9
}
function values(){
  const fields=Object.fromEntries(['title','body','role','city','link'].map(k=>[k,$(k).value]))
  return {...fields,plannedAt:$('time').value?new Date($('time').value).getTime():0,id:editing?.id,days:+$('days').value,score:+$('score').value,image:$('image').value==='upload'?uploaded:$('image').value}
}
async function preview(){
  const n=++revision,p=values()
  $('pt').textContent=p.title||'消息标题'
  $('pb').textContent=p.body
  $('pi').hidden=!p.image
  if(p.image)$('pi').src=p.image==='banner'?'/banner':p.image
  $('pl').textContent=p.link?links[p.link]+'　›':'仅展示内容'
  $('target').textContent=audience(p)
  try{
    const count=await api('estimate',{...p,title:'估算',image:''})
    if(n===revision)$('estimate').textContent='预计接收 '+count+' 人'
  }catch{$('estimate').textContent='请检查筛选条件'}
}
function openEditor(r){
  editing=r
  const view=Boolean(r&&r.status!=='草稿')
  $('form').reset()
  for(const field of $('form').elements)field.disabled=view
  $('heading').textContent=view?'消息预览':r?'编辑草稿':'新建消息'
  $('save').hidden=$('send').hidden=view
  if(r)for(const k of ['title','body','role','city','days','score','link'])$(k).value=r[k]
  if(r?.plannedAt){
    const d=new Date(r.plannedAt)
    $('time').value=new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16)
  }
  uploaded=r?.image?.startsWith('data:')?r.image:''
  $('image').value=uploaded?'upload':r?.image||''
  $('file').hidden=view||$('image').value!=='upload'
  $('time').parentElement.hidden=view
  $('editor').showModal();preview()
}
$('new').onclick=()=>openEditor()
$('close').onclick=()=>$('editor').close()
$('filter').onchange=render
$('form').oninput=()=>{ $('file').hidden=$('image').value!=='upload';preview() }
$('form').onsubmit=e=>e.preventDefault()
$('file').onchange=()=>{
  const f=$('file').files[0];uploaded=''
  if(!f||f.size>1048576){alert('请选择不超过 1 MB 的图片');return}
  const reader=new FileReader()
  reader.onload=()=>{if(f===$('file').files[0]){uploaded=reader.result;preview()}}
  reader.readAsDataURL(f)
}
async function save(){
  if(!$('form').reportValidity())return false
  if($('image').value==='upload'&&!uploaded)throw Error('请选择本机配图')
  const id=await api('draft',values())
  await refresh()
  editing=records.find(r=>r.id===id)
  return true
}
$('save').onclick=()=>guarded(async()=>{if(await save())$('editor').close()})
$('send').onclick=()=>guarded(async()=>{
  const time=$('time').value?new Date($('time').value).getTime():0
  if(time&&time<=Date.now())throw Error('请选择未来时间')
  if(!await save())return
  const count=editing.ids.length
  if(!count)throw Error('没有符合条件的模拟账号，已保存草稿')
  pending={id:editing.id,version:editing.version,count,time}
  $('confirmText').textContent=[editing.title,audience(editing),'预计接收 '+count+' 人',time?date(time):'立即发送','仅写入本机模拟收件箱'].join('\n')
  $('commit').textContent=time?'确认定时':'确认发送'
  $('confirm').showModal()
})
$('cancel').onclick=()=>$('confirm').close()
$('commit').onclick=()=>guarded(async()=>{
  try{await api('send',pending);$('editor').close();$('filter').value=''}
  finally{$('confirm').close();await refresh()}
})
guarded(refresh)
setInterval(()=>{if(!busy&&!$('editor').open)refresh().catch(()=>{})},5000)
