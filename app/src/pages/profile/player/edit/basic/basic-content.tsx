import { View } from '@tarojs/components'
import { Input, Radio, InputNumber, DatePicker, Form } from '@nutui/nutui-react-taro'
import { pickerDate } from '../utils'
import type { PlayerEditSectionProps } from '../utils'
import EditSection from '../EditSection'
import { IconJersey, IconShieldCheck } from '@/components/icons/tifo-icons'

const GENDERS = [{ label: '男', value: '1' }, { label: '女', value: '2' }]
const FEET = [{ label: '左脚', value: '左脚' }, { label: '右脚', value: '右脚' }, { label: '双脚', value: '双脚' }]

export default function EditBasicSection({ form }: Pick<PlayerEditSectionProps, 'form'>) {
  const identityLocked = !!form.identityVerifiedAt

  return (
    <>
      <EditSection
        icon={<IconJersey size={20} color="var(--tifo-color-primary)" />}
        title="个人信息"
      >
        <Form.Item
          label="真实姓名"
          name="realName"
          required
          rules={[{ required: true, message: '请输入真实姓名' }]}
        >
          <Input placeholder="请输入真实姓名" maxLength={20} clearable disabled={identityLocked} />
        </Form.Item>
        <Form.Item label="国籍" name="nationality">
          <Input placeholder="如：中国" />
        </Form.Item>
        <Form.Item label="性别" name="gender">
          <Radio.Group direction="horizontal">
            {GENDERS.map((g) => <Radio key={g.value} value={g.value}>{g.label}</Radio>)}
          </Radio.Group>
        </Form.Item>
        <Form.Item
          label="出生日期"
          name="birthDate"
          required
          rules={[{ required: true, message: '请选择出生日期' }]}
          trigger="onConfirm"
          getValueFromEvent={pickerDate}
          onClick={(_event, ref: any) => ref.open()}
        >
          <DatePicker
            startDate={new Date('1960-01-01')}
            endDate={new Date()}
            showChinese
            threeDimensional={false}
          >
            {(value: any) => (
              <View style={{ padding: '4px 0', color: value ? 'var(--tifo-color-brand-deep)' : 'var(--tifo-color-sky-mist-strong)' }}>
                {value ? new Date(value).toLocaleDateString('zh-CN') : '请选择'}
              </View>
            )}
          </DatePicker>
        </Form.Item>
      </EditSection>

      <EditSection
        icon={<IconShieldCheck size={20} color="var(--tifo-color-primary)" />}
        title="身体数据"
      >
        <Form.Item
          label="身高(cm)"
          name="height"
          align="center"
          getValueFromEvent={(...args) => args[0]}
        >
          <InputNumber min={100} max={220} step={1} />
        </Form.Item>
        <Form.Item
          label="体重(kg)"
          name="weight"
          align="center"
          getValueFromEvent={(...args) => args[0]}
        >
          <InputNumber min={30} max={150} step={1} />
        </Form.Item>
        <Form.Item label="惯用脚" name="preferredFoot">
          <Radio.Group direction="horizontal">
            {FEET.map((f) => <Radio key={f.value} value={f.value}>{f.label}</Radio>)}
          </Radio.Group>
        </Form.Item>
      </EditSection>
    </>
  )
}
