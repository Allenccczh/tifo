# NutUI 文档索引

这个目录存放当前项目整理过的 NutUI Taro React 笔记。当前目录里的官网链接和摘要内容都已经按官方 3.x 页面逐页校准过一遍。

当前项目实际安装版本仍以本地依赖为准，落地顺序建议是：

1. 先看这里的 summary
2. 再对照本地已安装包行为
3. 有分歧时，以本地运行结果为准

## 当前结构

- `nutui-layout-summary.md`：Layout 布局总结
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/layout
- `nutui-space-summary.md`：Space 间距总结
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/space
- `components/`：按单个组件拆分后的文档

## 组件文档

- `components/nutui-icon-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/icon
- `components/nutui-image-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/image
- `components/nutui-configprovider-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/configprovider
- `components/nutui-tabbar-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/tabbar
- `components/nutui-navbar-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/navbar
- `components/nutui-address-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/address
- `components/nutui-calendar-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/calendar
- `components/nutui-checkbox-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/checkbox
- `components/nutui-datepicker-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/datepicker
- `components/nutui-form-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/Form
- `components/nutui-input-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/input
- `components/nutui-menu-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/menu
- `components/nutui-inputnumber-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/inputnumber
- `components/nutui-picker-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/picker
- `components/nutui-rate-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/rate
- `components/nutui-switch-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/switch
- `components/nutui-dialog-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/dialog
- `components/nutui-steps-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/Steps
- `components/nutui-virtuallist-summary.md`
	官网：https://nutui.jd.com/taro/react/3x/#/zh-CN/component/virtuallist

## 使用建议

- 看页面结构和布局：先看 `Layout`、`Space`
- 看导航：先看 `Tabbar`、`NavBar`
- 看数据录入：优先看 `Form`、`Input`、`Picker`、`DatePicker`
- 看反馈和弹层：看 `Dialog`
- 看业务型录入：看 `Address`、`Calendar`

## 当前维护口径

- 每份 summary 都优先记录官方 3.x 已验证的核心 Props、示例模式和限制
- 每份 summary 都补充了当前项目的落地提醒，避免只抄官网
- 当前项目仍在 2.7.x 左右，涉及 `Form`、`Cell`、`Steps` 这类组件时，必须再看本地运行行为

## 维护原则

- 一个组件一份文档，避免继续堆成超长文件
- 记录以当前项目最实用的用法为主，不追求完整搬运官网
- 文件名统一使用 `nutui-xxx-summary.md`