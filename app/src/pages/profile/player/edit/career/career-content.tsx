import { View } from '@tarojs/components'
import { Input, Radio, DatePicker, Form } from '@nutui/nutui-react-taro'
import ImageUploader from '@/components/image-uploader/image-uploader'
import CareerEditor from '@/components/career-editor/career-editor'
import { pickerDate } from '../utils'
import type { PlayerEditSectionProps } from '../utils'
import EditSection from '../EditSection'
import { IconBriefcase, IconList } from '@/components/icons/tifo-icons'
import { toLabelValue, CAREER_STATUS_VALUES } from '@/utils/labels'

const CAREER_STATUSES = toLabelValue(CAREER_STATUS_VALUES)

export default function EditCareerSection({ form, set }: PlayerEditSectionProps) {
  return (
    <>
      <EditSection
        icon={<IconBriefcase size={20} color="var(--tifo-color-primary)" />}
        title="职业状态"
      >
        <Form.Item
          label="职业状态"
          name="careerStatus"
          getValueFromEvent={(v) => { set('careerStatus', String(v)); return String(v) }}
        >
          <Radio.Group direction="horizontal">
            {CAREER_STATUSES.map((s) => <Radio key={s.value} value={s.value}>{s.label}</Radio>)}
          </Radio.Group>
        </Form.Item>
        {form.careerStatus === '前职业' && (
          <Form.Item
            label="合同结束日期"
            name="lastContractEnd"
            trigger="onConfirm"
            getValueFromEvent={pickerDate}
            onClick={(_event, ref: any) => ref.open()}
          >
            <DatePicker
              startDate={new Date('2000-01-01')}
              endDate={new Date('2030-12-31')}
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
        )}
        {form.careerStatus === '业余' && (
          <Form.Item label="去年是否上场" name="playedLastYear">
            <Radio.Group direction="horizontal">
              <Radio value="是">是</Radio>
              <Radio value="否">否</Radio>
            </Radio.Group>
          </Form.Item>
        )}
        <Form.Item label="最近效力球队" name="latestTeam">
          <Input placeholder="请输入球队名称" clearable />
        </Form.Item>
        {form.careerStatus === '前职业' && (
          <Form.Item label="合同证明">
            <ImageUploader
              value={form.contractProofUrl ?? null}
              purpose="contract_proof"
              onChange={(url) => set('contractProofUrl', url)}
            />
          </Form.Item>
        )}
      </EditSection>

      <EditSection
        icon={<IconList size={20} color="var(--tifo-color-primary)" />}
        title="生涯履历"
        subtitle="可添加多段"
      >
        <CareerEditor value={form.careers ?? []} onChange={(c) => set('careers', c)} />
      </EditSection>
    </>
  )
}
