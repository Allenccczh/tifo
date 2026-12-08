import { useState } from 'react'
import { View, Text } from '@tarojs/components'
import {
  Button, Input, Cell, CellGroup, Switch, Radio, Checkbox,
  Dialog, Toast, Popup, Tag, Badge, Avatar, Image,
  Divider, Range, Rate, Row, Col, Space, ConfigProvider,
} from '@nutui/nutui-react-taro'
import { Home, Cart, User, Heart, HeartFill, Star, StarFill, Setting, Search, Location } from '@nutui/icons-react-taro'
import './nutui.scss'

export default function DevNutuiPage() {
  const [popupVisible, setPopupVisible] = useState(false)
  const [switchVal, setSwitchVal] = useState(false)
  const [radioVal, setRadioVal] = useState('1')
  const [inputVal, setInputVal] = useState('')
  const [rangeVal, setRangeVal] = useState(40)
  const [rateVal, setRateVal] = useState(3)
  const [toastMsg, setToastMsg] = useState('')
  const [toastVisible, setToastVisible] = useState(false)
  const [dialogVisible, setDialogVisible] = useState(false)

  return (
    <View className="dev-nutui-page page-container">
      <CellGroup title="Icon 图标">
        <Cell title="基础用法">
          <Space>
            <Home size={20} />
            <Cart size={20} />
            <User size={20} />
            <Setting size={20} />
            <Search size={20} />
            <Location size={20} />
          </Space>
        </Cell>
        <Cell title="颜色与大小">
          <Space align="center">
            <Heart size={16} color="var(--tifo-color-brand-accent)" />
            <HeartFill size={20} color="var(--tifo-color-brand-accent)" />
            <Star size={16} color="var(--tifo-color-surface-gold-strong)" />
            <StarFill size={24} color="var(--tifo-color-surface-gold-strong)" />
          </Space>
        </Cell>
      </CellGroup>

      <Divider />

      <CellGroup title="Image 图片">
        <Cell title="基础用法">
          <Image
            src="https://storage.360buyimg.com/imgtools/e067cd5b69-07c864c0-dd02-11ed-8b2c-d7f58b17086a.png"
            width={80}
            height={80}
          />
        </Cell>
        <Cell title="圆形图片">
          <Image
            src="https://storage.360buyimg.com/imgtools/e067cd5b69-07c864c0-dd02-11ed-8b2c-d7f58b17086a.png"
            width={80}
            height={80}
            radius="50%"
          />
        </Cell>
        <Cell title="加载失败">
          <Image
            src="https://invalid-url.example.com/broken.png"
            width={80}
            height={80}
          />
        </Cell>
      </CellGroup>

      <Divider />

      <CellGroup title="Button 按钮">
        <Cell>
          <Row type="flex" wrap="nowrap" gutter="8" justify='space-between'>
            <Col><Button type="primary" size="small">Primary</Button></Col>
            <Col><Button type="default" size="small">Default</Button></Col>
            <Col><Button type="danger" size="small">Danger</Button></Col>
            <Col><Button type="warning" size="small">Warning</Button></Col>
            <Col><Button type="success" size="small">Success</Button></Col>
          </Row>
        </Cell>
        <Cell>
          <Row type="flex" wrap="nowrap" gutter="8" justify='space-between'>
            <Col><Button type="primary" fill="outline" size="small">Outline</Button></Col>
            <Col><Button type="primary" fill="none" size="small">None</Button></Col>
            <Col><Button type="primary" size="small" disabled>Disabled</Button></Col>
            <Col><Button type="primary" size="small" loading>Loading</Button></Col>
          </Row>
        </Cell>
      </CellGroup>

      <Divider />

      <CellGroup title="Input 输入框">
        <Cell>
          <Input placeholder="请输入内容" value={inputVal} onChange={(v) => setInputVal(v)} />
        </Cell>
      </CellGroup>

      <Divider />

      <CellGroup title="Cell 单元格">
        <Cell title="标题" description="描述" extra="额外信息" />
        <Cell title="带箭头" extra="详情" />
      </CellGroup>

      <Divider />

      <CellGroup title="Switch / Radio / Checkbox">
        <Cell title="Switch">
          <Switch checked={switchVal} onChange={(v) => setSwitchVal(v)} />
        </Cell>
        <Cell title="Radio">
          <Radio.Group value={radioVal} onChange={(v) => setRadioVal(v as string)}>
            <Row type="flex" gutter="16">
              <Col><Radio value="1">选项一</Radio></Col>
              <Col><Radio value="2">选项二</Radio></Col>
            </Row>
          </Radio.Group>
        </Cell>
        <Cell title="Checkbox">
          <Row type="flex" gutter="16">
            <Col><Checkbox>多选A</Checkbox></Col>
            <Col><Checkbox>多选B</Checkbox></Col>
          </Row>
        </Cell>
      </CellGroup>

      <Divider />

      <CellGroup title="Tag / Badge / Avatar">
        <Cell>
          <Row type="flex" gutter="8" align="center">
            <Col><Tag type="primary">标签</Tag></Col>
            <Col><Tag type="success">成功</Tag></Col>
            <Col><Tag type="danger" round>圆角</Tag></Col>
            <Col><Badge value={8}><Avatar size="large" background="var(--tifo-color-brand-accent)">N</Avatar></Badge></Col>
          </Row>
        </Cell>
      </CellGroup>

      <Divider />

      <CellGroup title="Range 滑块 / Rate 评分">
        <Cell title="Range">
          <Range value={rangeVal} onChange={(v) => setRangeVal(v as number)} />
        </Cell>
        <Cell title="Rate">
          <Rate value={rateVal} onChange={(v) => setRateVal(v)} />
        </Cell>
      </CellGroup>

      <Divider />

      <CellGroup title="Space 间距">
        <Cell title="水平排列">
          <Space>
            <Button type="primary" size="small">按钮1</Button>
            <Button type="default" size="small">按钮2</Button>
            <Button type="danger" size="small">按钮3</Button>
          </Space>
        </Cell>
        <Cell title="自动换行">
          <Space wrap>
            <Tag type="primary">标签1</Tag>
            <Tag type="success">标签2</Tag>
            <Tag type="warning">标签3</Tag>
            <Tag type="danger">标签4</Tag>
            <Tag type="primary">标签5</Tag>
            <Tag type="success">标签6</Tag>
          </Space>
        </Cell>
        <Cell title="垂直排列">
          <Space direction="vertical">
            <Button type="primary" size="small">上</Button>
            <Button type="default" size="small">中</Button>
            <Button type="danger" size="small">下</Button>
          </Space>
        </Cell>
      </CellGroup>

      <Divider />

      <CellGroup title="ConfigProvider 主题定制">
        <Cell title="默认主题">
          <Space>
            <Button type="primary" size="small">Primary</Button>
            <Rate defaultValue={3} />
          </Space>
        </Cell>
        <Cell title="自定义主题（天空蓝）">
          <ConfigProvider
            theme={{
              '--nutui-color-primary': 'var(--tifo-color-sky-clear)',
              '--nutui-color-primary-stop-1': 'var(--tifo-color-sky-clear-strong)',
              '--nutui-color-primary-stop-2': 'var(--tifo-color-sky)',
            }}
          >
            <Space>
              <Button type="primary" size="small">Primary</Button>
              <Rate defaultValue={3} />
            </Space>
          </ConfigProvider>
        </Cell>
      </CellGroup>

      <Divider />

      <CellGroup title="Dialog / Toast / Popup">
        <Cell>
          <Row type="flex" gutter="8">
            <Col><Button type="primary" size="small" onClick={() => setDialogVisible(true)}>Dialog</Button></Col>
            <Col><Button type="default" size="small" onClick={() => { setToastMsg('操作成功'); setToastVisible(true) }}>Toast</Button></Col>
            <Col><Button type="warning" size="small" onClick={() => setPopupVisible(true)}>Popup</Button></Col>
          </Row>
        </Cell>
      </CellGroup>

      <Dialog
        title="提示"
        visible={dialogVisible}
        onConfirm={() => setDialogVisible(false)}
        onCancel={() => setDialogVisible(false)}
      >
        这是一个 Dialog 示例
      </Dialog>

      <Toast
        content={toastMsg}
        visible={toastVisible}
        onClose={() => setToastVisible(false)}
      />

      <Popup
        visible={popupVisible}
        position="bottom"
        onClose={() => setPopupVisible(false)}
      >
        <View style={{ padding: '40px 20px' }}>
          <Text>这是底部弹出的 Popup</Text>
          <Button type="primary" block style={{ marginTop: '20px' }} onClick={() => setPopupVisible(false)}>关闭</Button>
        </View>
      </Popup>
    </View>
  )
}
