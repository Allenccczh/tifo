import Taro from '@tarojs/taro'
import { View } from '@tarojs/components'
import { Cell, CellGroup } from '@nutui/nutui-react-taro'
import AppTabbar from '@/components/app-tabbar/app-tabbar'
import './dev.scss'

export default function DevPage() {
  return (
    <View className="dev-page page-container">
      <CellGroup title="开发工具">
        <Cell
          title="系统诊断"
          description="Server URL · Health Check · User Metadata"
          onClick={() => Taro.navigateTo({ url: '/pages/common/dev/devinfo/devinfo' })}
        />
      </CellGroup>

      <CellGroup title="设计系统">
        <Cell
          title="踢否 品牌展示"
          description="主题色卡 · 自定义图标 · Hero 插画 · Loading 组件"
          onClick={() => Taro.navigateTo({ url: '/pages/common/dev/brand/brand' })}
        />
        <Cell
          title="NutUI 组件"
          description="Button · Input · Dialog · Toast · Tag · Rate 等"
          onClick={() => Taro.navigateTo({ url: '/pages/common/dev/nutui/nutui' })}
        />
      </CellGroup>

      <AppTabbar current="dev" />
    </View>
  )
}
