import http from 'node:http'
import fs from 'node:fs'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../../', import.meta.url))
const port = Number(process.env.OFFICIAL_PORT || 39998)
const host = '127.0.0.1:' + port
const file = root + 'server/local/official-' + port + '.json'
const cities = ['杭州','成都','广州','南京']
const users = Array.from({length:12}, (_,i)=>({
  id:i<8 ? 101+i : 193+i, role:i<8?'球员':'球队', city:cities[i%4],
  days:[0,1,3,7,12,24,36,55,1,5,9,31][i], score:[95,80,60,45,90,72,55,30,96,88,70,40][i]
}))
const links = {'':'不跳转','/pages/common/referral/referral':'拉新活动','/pages/common/introduction/manual':'新手指南','/pages/home/home':'发现','/pages/profile/profile':'我的','/pages/common/introduction/introduction':'平台介绍'}
const now = Date.now()
const seed = [
 ['找踢新版本上线，星巴克福利活动开启！','邀请好友加入找踢，查看达标进度，领取你的咖啡福利。','/pages/common/referral/referral',true],
 ['视频上传功能上线，让更多人看到你的实力。','用一段比赛集锦展示你的跑位、传球和射门。请选用你有权分享的比赛画面。','/pages/profile/profile',false],
 ['欢迎加入找踢 Find Team，查看新手使用指南。','完善球员档案，选择擅长的位置，再到发现页寻找合适的球队。','/pages/common/introduction/manual',false]
].map(([title,body,link,image],i)=>({id:randomUUID(),title,body,link,image:image?'banner':'',role:'全部',city:'',days:0,score:0,status:'已发送',time:now-(i+1)*3600000,ids:users.map(u=>u.id),events:{}}))
let rows = fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):seed
function save(){
  fs.writeFileSync(file+'.tmp',JSON.stringify(rows),{mode:0o600})
  fs.renameSync(file+'.tmp',file)
}
function check(ok,msg='请求无效'){if(!ok)throw Error(msg)}
function tick(){
  let dirty=false
  for(const r of rows)if(r.status==='定时中' && r.time<=Date.now()){r.status='已发送';dirty=true}
  if(dirty)save()
}
function prepare(p){
  const {title,body='',link='',image='',role,city,days,score}=p
  check(typeof title==='string' && title.trim() && title.length<=80 && typeof body==='string' && body.length<=2000,'请填写标题并检查长度')
  check(Object.hasOwn(links,link) && ['全部','球员','球队'].includes(role) && (!city||cities.includes(city)))
  check(Number.isInteger(days)&&days>=0&&days<=365 && Number.isInteger(score)&&score>=0&&score<=100)
  check(!image || image==='banner' || (typeof image==='string' && image.length<1500000 && /^data:image\/(png|jpeg|webp);base64,[\w+/=]+$/.test(image)),'配图格式或大小不符合要求')
  const ids=users.filter(u=>(role==='全部'||role===u.role)&&(!city||city===u.city)&&(!days||u.days<=days)&&u.score>=score).map(u=>u.id)
  const plannedAt=p.plannedAt||0
  check(Number.isSafeInteger(plannedAt)&&plannedAt>=0&&plannedAt<8640000000000000)
  return {title:title.trim(),body:body.trim(),link,image,role,city,days,score,ids,plannedAt}
}
function stats(r){
  const events=Object.values(r.events)
  const delivered=['已发送','已撤回'].includes(r.status)?r.ids.length:0
  const count=k=>events.filter(e=>e[k]).length
  return {delivered,read:count('read'),click:count('click'),convert:count('convert')}
}
function api(action,p){
  tick()
  const inbox=()=>rows.filter(r=>r.status==='已发送'&&r.ids.includes(101)).sort((a,b)=>b.time-a.time)
  if(action==='inbox')return inbox().map(r=>({id:r.id,title:r.title,body:r.body,link:r.link,image:r.image?'/image/'+r.id:'',time:r.time,read:!!r.events[101]?.read}))
  if(action==='admin')return {links,cities,rows:rows.map(r=>({...r,events:undefined,stats:stats(r)}))}
  if(action==='estimate')return prepare(p).ids.length
  if(action==='all'){
    for(const r of inbox())(r.events[101]??={}).read=true
    save();return true
  }
  let r=rows.find(m=>m.id===p.id)
  if(['read','click','convert'].includes(action)){
    check(inbox().includes(r),'消息已撤回')
    const e=r.events[101]??={}
    if(action==='convert')check(e.click && r.link==='/pages/common/referral/referral')
    if(action==='click')check(r.link)
    e.read=true;e[action]=true
  }else if(action==='draft'){
    const d=prepare(p)
    check(!p.id||r?.status==='草稿','仅可编辑草稿')
    if(!r){r={id:randomUUID(),events:{},status:'草稿'};rows.unshift(r)}
    Object.assign(r,d,{time:Date.now(),version:randomUUID()})
  }else if(action==='send'){
    check(r?.status==='草稿' && p.version===r.version && p.count===r.ids.length && p.count>0,'草稿已变化、已发送或无人接收，请刷新')
    check((p.time||0)===r.plannedAt,'请确认草稿的定时时间')
    check(!p.time||Number.isSafeInteger(p.time)&&p.time>Date.now(),'定时时间必须晚于当前时间')
    check(!rows.some(m=>['定时中','已发送'].includes(m.status)&&m.title===r.title&&m.body===r.body&&m.image===r.image&&m.link===r.link&&m.ids.join()===r.ids.join()),'相同内容已发送或已定时')
    r.status=p.time?'定时中':'已发送';r.time=p.time||Date.now()
  }else if(action==='revoke'){
    check(['已发送','定时中'].includes(r?.status))
    r.status=r.status==='定时中'?'已取消':'已撤回'
  }else throw Error('未知操作')
  save();return r.id
}
const assets={'/admin/official':['admin/official/index.html','text/html'],'/style.css':['admin/official/style.css','text/css'],'/admin.js':['admin/official/admin.js','text/javascript'],'/logo':['app/src/assets/logo/zhaoti.png','image/png'],'/banner':['app/src/assets/referral-banner.jpg','image/jpeg']}
http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self' http://127.0.0.1:5173 http://localhost:5173")
  try{
    check(req.headers.host===host)
    const url=req.url.split('?')[0]
    if(req.method==='GET'){
      let asset=assets[url==='/'?'/admin/official':url]
      if(url.startsWith('/image/')){
        const row=rows.find(r=>r.id===url.slice(7)&&r.status==='已发送')
        check(row?.image)
        if(row.image==='banner')asset=assets['/banner']
        else {res.setHeader('Content-Type',row.image.split(';')[0].slice(5));return res.end(Buffer.from(row.image.split(',')[1],'base64'))}
      }
      check(asset);res.setHeader('Content-Type',asset[1]+'; charset=utf-8');return res.end(fs.readFileSync(root+asset[0]))
    }
    check(req.method==='POST'&&url.startsWith('/api/')&&req.headers['x-findteam-local']==='1')
    const action=url.slice(5)
    if(['admin','estimate','draft','send','revoke'].includes(action))check(req.headers.origin==='http://'+host)
    let data='';req.setEncoding('utf8')
    for await(const chunk of req){data+=chunk;check(data.length<1600000)}
    res.setHeader('Content-Type','application/json')
    res.end(JSON.stringify(api(action,JSON.parse(data||'{}'))))
  }catch(err){res.writeHead(400);res.end(JSON.stringify({error:err.message}))}
}).listen(port,'127.0.0.1',()=>{save();setInterval(tick,1000);console.log('http://'+host+'/admin/official')})
