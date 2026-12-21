import { useEffect, useRef } from 'react'
import { View, Text, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useOfficial, watchOfficial, officialHost, officialApi, refreshOfficial } from '@/stores/official'
import type { Notice } from '@/stores/official'
import './official.scss'

function stamp(time: number) {
  const d = new Date(time)
  return [d.getMonth()+1,d.getDate()].join('月') + '日 ' + [d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':')
}
export default function Official() {
  const { items, offline } = useOfficial()
  const busy = useRef(false)
  useEffect(watchOfficial, [])
  async function open(item?: Notice, follow=false) {
    if (busy.current) return
    busy.current=true
    try {
      await officialApi(!item ? 'all' : follow ? 'click' : 'read',item?.id)
      if (follow && item?.link.startsWith('/pages/')) {
        await Taro.navigateTo({url:item.link+'?notice='+item.id})
      }
    } catch {
      Taro.showToast({title:'请检查本地服务或消息状态',icon:'none'})
    } finally {
      busy.current=false
      void refreshOfficial()
    }
  }
  const unread = items.filter(m=>!m.read).length
  return <View className="notices">
    <View className="notice-bar"><Text>{unread ? unread+' 条未读' : '已全部阅读'}</Text>
      {unread > 0 && <Text className="notice-action" onClick={()=>open()}>全部已读</Text>}
    </View>
    {offline && <View className="notice-card" onClick={refreshOfficial}>本地助手未连接，点击重试</View>}
    {!items.length && !offline && <View className="notice-time">暂无官方消息</View>}
    {items.map(item=><View key={item.id}>
      <View className="notice-time">{stamp(item.time)}</View>
      <View className="notice-card" onClick={()=>open(item,Boolean(item.link))}>
        <View className="notice-title">{!item.read && <Text className="notice-dot" />}{item.title}</View>
        {item.image && <Image mode="widthFix" className="notice-image" src={officialHost+item.image}
          onClick={e=>{if(!item.link){e.stopPropagation();void open(item);Taro.previewImage({urls:[officialHost+item.image]})}}} />}
        {item.body && <View className="notice-body">{item.body}</View>}
        <View className="notice-foot">
          <Text onClick={e=>{e.stopPropagation();if(!item.read)void open(item)}}>{item.read?'已读':'标为已读'}</Text>
          {item.link && <Text className="notice-action">{item.link.includes('referral')?'查看活动':'查看详情'}  ›</Text>}
        </View>
      </View>
    </View>)}
  </View>
}
