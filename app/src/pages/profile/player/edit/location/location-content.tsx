import { View } from '@tarojs/components'
import { Input, Radio, Form } from '@nutui/nutui-react-taro'
import LocationPicker from '@/components/location-picker/location-picker'
import type { PlayerEditSectionProps } from '../utils'
import EditSection, { EditHint } from '../EditSection'
import { IconLocation, IconGraduation, IconShieldCheck } from '@/components/icons/tifo-icons'

const EDUCATION_STATUSES = [
  { text: '大学+', value: '大学及以上' },
  { text: '高中', value: '高中' },
  { text: '初中-', value: '初中及以下' },
]
const SOCIAL_INSURANCE = [
  { text: '有', value: '有' },
  { text: '无', value: '无' },
]

export default function EditLocationSection({ form, set }: PlayerEditSectionProps) {
  const hukouDisplay = [form.hukouProvince, form.hukouCity].filter(Boolean).join(' ')

  return (
    <>
      <EditSection
        icon={<IconLocation size={20} color="var(--tifo-color-primary)" />}
        title="户籍信息"
      >
        <LocationPicker
          province={form.hukouProvince}
          city={form.hukouCity}
          title="户籍地"
          onConfirm={(p, c) => {
            set('hukouProvince', p)
            set('hukouCity', c)
          }}
        >
          <Form.Item label="户籍地" required>
            <View style={{ color: hukouDisplay ? 'inherit' : 'var(--tifo-color-sky-mist-strong)' }}>
              {hukouDisplay || '请选择'}
            </View>
          </Form.Item>
        </LocationPicker>
        <LocationPicker province={form.residenceProvince ?? undefined} city={form.residenceCity ?? undefined} title="常住地" clearable onConfirm={(p, c) => {
          set('residenceProvince', p)
          set('residenceCity', c)
          set('residenceLocation', [p, c === p ? '' : c].filter(Boolean).join(' '))
        }}>
          <Form.Item label="常住地">
            <View>{form.residenceLocation || '请选择'}</View>
          </Form.Item>
        </LocationPicker>
      </EditSection>

      <EditSection
        icon={<IconGraduation size={20} color="var(--tifo-color-primary)" />}
        title="教育背景"
      >
        <Form.Item label="学历" name="educationStatus">
          <Radio.Group direction="horizontal">
            {EDUCATION_STATUSES.map((e) => <Radio key={e.value} value={e.value}>{e.text}</Radio>)}
          </Radio.Group>
        </Form.Item>
        <Form.Item label="学校/专业" name="educationDetail">
          <Input placeholder="如：北京体育大学 / 运动训练" clearable />
        </Form.Item>
      </EditSection>

      <EditSection
        icon={<IconShieldCheck size={20} color="var(--tifo-color-primary)" />}
        title="社会保险"
      >
        <Form.Item label="社保状态" name="socialInsurance">
          <Radio.Group direction="horizontal">
            {SOCIAL_INSURANCE.map((s) => <Radio key={s.value} value={s.value}>{s.text}</Radio>)}
          </Radio.Group>
        </Form.Item>
      </EditSection>
      <EditHint
      icon={<IconShieldCheck size={14} color="var(--tifo-color-primary)" />}
      text="户籍信息仅用于审核，不会公开展示。"
      />

    </>
  )
}
