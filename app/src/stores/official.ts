import Taro from '@tarojs/taro'
import { create } from 'zustand'

export interface Notice {
  id: string
  title: string
  body: string
  image: string
  time: number
  link: string
  read: boolean
}
export const officialHost = process.env.TARO_APP_LOCAL_MOCK === '1' ? 'http://127.0.0.1:39998' : ''
export const useOfficial = create<{items: Notice[]; offline: boolean}>(() => ({items: [], offline: false}))
export async function officialApi(action: string, id?: string) {
  if (!officialHost) throw new Error('官方助手仅在本地模拟环境可用')
  const res = await Taro.request({
    url: officialHost + '/api/' + action, method: 'POST', data: {id},
    header: {'x-findteam-local': '1','content-type':'application/json'}, timeout: 3500,
  })
  if (res.statusCode !== 200) throw new Error('官方消息暂不可用')
  return res.data
}
let seq = 0
export async function refreshOfficial() {
  if (process.env.TARO_APP_LOCAL_MOCK !== '1') return
  const n = ++seq
  try {
    const items = await officialApi('inbox')
    if (n === seq && Array.isArray(items)) useOfficial.setState({items,offline:false})
  } catch {
    if (n === seq) useOfficial.setState({offline:true})
  }
}
export function watchOfficial() {
  void refreshOfficial()
  const timer = setInterval(refreshOfficial,5000)
  return () => clearInterval(timer)
}
