import { useState } from 'react'
import { View, Image, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import contacts from './contacts.json'
import './index.scss'

type Contact = typeof contacts[number]
const base = '/pages/common/contact/'
const icons = ['wx', 'official', 'official', 'red', 'douyin']
const assistant = contacts[0]

export default function ContactPage() {
  const [qr, setQr] = useState<Contact | null>(null)
  const [manual, setManual] = useState('')
  const [zoom, setZoom] = useState(false)
  const copy = async (item: Contact) => {
    try {
      const options = { data: item.copy, showToast: false }
      await Taro.setClipboardData(options)
      Taro.showToast({ icon: 'none', title: item === assistant ? '微信号已复制，请到微信添加好友' :
        '已复制，请到' + (item.qr ? '微信' : item.channel) + '搜索' })
    } catch {
      setManual(item.copy)
    }
  }
  const row = (item: Contact, index: number) => (
    <View className='ft-contact__row' key={item.channel}>
      <Image className='ft-contact__icon' src={base + 'assets/' + icons[index] + '.png'} mode='aspectFit' />
      <View className='ft-contact__info'>
        <View className='ft-contact__title'>{item.channel}</View>
        {item.name && <View>{item.name}</View>}
        <View>{index === 0 ? '微信号　' : item.name ? item.channel + '号 ' : ''}{item.copy}</View>
      </View>
      {index > 0 && <View className='ft-contact__actions'>
        {item.qr && <Button className='ft-contact__btn' onClick={() => setQr(item)}>二维码</Button>}
        <Button className='ft-contact__btn' onClick={() => copy(item)}>{item.button}</Button>
      </View>}
    </View>
  )
  return (
    <View className='ft-contact'>
      <Image className='ft-contact__hero' src={base + 'assets/hero.jpg'} mode='widthFix' aria-label='和找踢保持联系' />
      <View className='ft-contact__body'>
        <View className='ft-contact__card ft-contact__help'>
          {row(assistant, 0)}
          <View className='ft-contact__services'>活动咨询 · 使用帮助 · 意见反馈 · 商务合作</View>
          <View className='ft-contact__buttons'>
            <Button className='ft-contact__btn' onClick={() => setQr(assistant)}>查看二维码</Button>
            <Button className='ft-contact__btn' onClick={() => copy(assistant)}>{assistant.button}</Button>
          </View>
        </View>
        <View className='ft-contact__heading'>关注我们</View>
        <View className='ft-contact__card'>{contacts.slice(1).map((item, i) => row(item, i + 1))}</View>
        <View className='ft-contact__hint' aria-live='polite'>复制后，前往对应平台搜索</View>
      </View>
      {(qr || manual) && <View className='ft-contact__mask' catchMove
        onClick={() => { setQr(null); setManual(''); setZoom(false) }}>
        <View className={zoom ? 'ft-contact__dialog ft-contact__zoom' : 'ft-contact__dialog'} onClick={event => event.stopPropagation()}>
          {qr ? <>
            <View className='ft-contact__title'>{qr.channel}</View>
            <Text userSelect>{qr.copy}</Text>
            <Image className='ft-contact__code' src={base + qr.qr} mode='aspectFit' webp
              onClick={() => setZoom(!zoom)} />
            <View>点击二维码{zoom ? '缩小' : '放大'}</View>
          </> : <>
            <View>复制失败，请长按下方账号手动复制</View>
            <Text userSelect>{manual}</Text>
          </>}
          <Button className='ft-contact__btn' onClick={() => { setQr(null); setManual(''); setZoom(false) }}>关闭</Button>
        </View>
      </View>}
    </View>
  )
}
