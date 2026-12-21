import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
const port=39997
const file=new URL('./official-39997.json',import.meta.url)
assert(!fs.existsSync(file),'测试文件已存在，停止以免覆盖')
const child=spawn(process.execPath,[fileURLToPath(new URL('official.mjs',import.meta.url))],{env:{...process.env,OFFICIAL_PORT:String(port)}})
const origin='http://127.0.0.1:'+port
async function api(action,data={}){
  const res=await fetch(origin+'/api/'+action,{method:'POST',headers:{origin,'x-findteam-local':'1'},body:JSON.stringify(data)})
  const j=await res.json()
  if(!res.ok)throw Error(j.error)
  return j
}
try{
  await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('测试服务未启动')})])
  const initial=await api('inbox')
  assert.equal(initial.length,3)
  const id=initial[0].id
  for(const action of ['click','click','convert','convert'])await api(action,{id})
  assert.deepEqual((await api('admin')).rows[0].stats,{delivered:12,read:1,click:1,convert:1})
  await api('all')
  assert((await api('inbox')).every(m=>m.read))
  const p={title:'测试',city:'杭州',role:'球员',score:90,days:1}
  assert.equal(await api('estimate',p),1)
  assert.equal(await api('estimate',{...p,role:'球队',city:'',days:0,score:0}),4)
  const draft=await api('draft',{...p,plannedAt:Date.now()+900})
  const row=(await api('admin')).rows[0]
  const task={id:draft,version:row.version,count:1,time:row.plannedAt}
  await assert.rejects(api('send',{...task,time:0}))
  await api('send',task)
  await assert.rejects(api('send',task))
  assert.equal((await api('inbox')).length,3)
  await delay(1100)
  assert.equal((await api('inbox'))[0].id,draft)
  await api('revoke',{id:draft})
  assert.equal((await api('inbox')).length,3)
  await assert.rejects(api('draft',{...p,link:'https://invalid.example'}))
  console.log('PASS audience, deduplication, scheduling, read, conversion, recall, link restrictions')
} finally {
  if(child.exitCode===null){child.kill();await once(child,'exit')}
  if(child.signalCode==='SIGTERM' && fs.existsSync(file))fs.unlinkSync(file)
}
