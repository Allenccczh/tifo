import { View, Text } from '@tarojs/components'
import { Popup, Button, Cell } from '@nutui/nutui-react-taro'
import './resume-send-sheet.scss'

interface Props {
  visible: boolean
  isTeam?: boolean
  onClose: () => void
  onPick: (type: 'profile_link' | 'status_image') => void
}

export default function ResumeSendSheet({ visible, isTeam = false, onClose, onPick }: Props) {
  return (
    <Popup visible={visible} position='bottom' onClose={onClose}>
      <View className='resume-sheet'>
        <Text className='resume-sheet__title'>{isTeam ? '发送球队状态图' : '选择简历形式'}</Text>
        {!isTeam && <Cell
          title='完整档案'
          description='发送一条跳转你的档案链接 · 球队可查看你的所有公开信息'
          onClick={() => onPick('profile_link')}
        />}
        <Cell
          title='状态图'
          description={isTeam ? '分享球队资料 · 点击查看最新状态图' : '发送你的状态图 · 一张快速概览'}
          onClick={() => onPick('status_image')}
        />
        <Button block onClick={onClose}>取消</Button>
      </View>
    </Popup>
  )
}
