import { useEffect } from 'react'
import Taro from '@tarojs/taro'
import { Tabbar } from '@nutui/nutui-react-taro'
import { Home, Comment, User, Setting } from '@nutui/icons-react-taro'
import { useUnreadStore, unreadStore } from '@/stores/unread'
import { requestChatReminder, shouldPromptChatReminder } from '@/utils/chat-reminder'
import './app-tabbar.scss'

export type TabKey = 'home' | 'chat' | 'profile' | 'dev'

type AppTabbarProps = {
  current: TabKey
}

const tabs = [
  {
    key: 'home' as const,
    title: '发现',
    url: '/pages/home/home',
    icon: Home,
  },
  {
    key: 'chat' as const,
    title: '消息',
    url: '/pages/chat/list/list',
    icon: Comment,
  },
  {
    key: 'profile' as const,
    title: '我的',
    url: '/pages/profile/profile',
    icon: User,
  },
  // Developer tools expose diagnostics (server URL, health, session metadata),
  // so the entry ships only in an explicit development build. The check is
  // fail-closed — an unknown env (`staging`, `ci`, ...) omits it — and mirrors
  // `config/index.ts`, which likewise treats only exact `development` as a dev
  // build. The inline `process.env.NODE_ENV` is replaced at build time, which
  // lets the bundler drop the branch instead of shipping a dead route.
  ...(process.env.NODE_ENV === 'development'
    ? [
      {
        key: 'dev' as const,
        title: '开发',
        url: '/pages/common/dev/dev',
        icon: Setting,
      },
    ]
    : []),
]

function AppTabbar({ current }: AppTabbarProps) {
  const currentIndex = tabs.findIndex((tab) => tab.key === current)
  const unreadTotal = useUnreadStore((s) => s.total)

  useEffect(() => {
    unreadStore.getState().ensureSubscribed()
    void unreadStore.getState().refresh()
  }, [])

  const handleSwitch = (index: number) => {
    const target = tabs[index]
    if (!target) return
    const navigate = () => {
      if (target.key !== current) Taro.redirectTo({ url: target.url })
    }
    if (target.key === 'chat' && shouldPromptChatReminder()) {
      void requestChatReminder().finally(navigate)
    } else {
      navigate()
    }
  }

  return (
    <Tabbar
      defaultValue={currentIndex}
      fixed
      onSwitch={handleSwitch}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon
        const badge = tab.key === 'chat' && unreadTotal > 0
          ? (unreadTotal > 99 ? '99+' : unreadTotal)
          : undefined
        return <Tabbar.Item key={tab.key} title={tab.title} icon={<Icon />} value={badge} />
      })}
    </Tabbar>
  )
}

export default AppTabbar
