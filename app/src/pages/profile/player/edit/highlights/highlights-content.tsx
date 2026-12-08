import { View } from '@tarojs/components'
import { Input, Form, Checkbox } from '@nutui/nutui-react-taro'
import ImageUploader from '@/components/image-uploader/image-uploader'
import type { PlayerEditSectionProps } from '../utils'
import HighlightListEditor from './highlight-list-editor'
import EditSection, { EditHint } from '../EditSection'
import { IconMedal, IconTrophy, IconFootball } from '@/components/icons/tifo-icons'
import { AVAILABILITY_TYPE_VALUES } from '@/utils/labels'

export default function EditHighlightsSection({ form, set, toggleChip }: PlayerEditSectionProps) {
  return (
    <>
      <EditSection
        icon={<IconTrophy size={20} color="var(--tifo-color-primary)" />}
        title="高光履历"
      >
        {(form.careerStatus === '现役' || form.careerStatus === '前职业') && (
          <>
            <Form.Item label="职业联赛" name="proLeagues">
              <Input placeholder="如：中超,中甲（逗号分隔）" clearable />
            </Form.Item>
            <Form.Item label="职业高光">
              <View><HighlightListEditor value={form.proHighlights ?? []} onChange={(items) => set('proHighlights', items)} /></View>
            </Form.Item>
          </>
        )}
        {form.careerStatus === '业余' && (
          <Form.Item label="业余高光">
            <View><HighlightListEditor value={form.amateurHighlights ?? []} onChange={(items) => set('amateurHighlights', items)} /></View>
          </Form.Item>
        )}
        <Form.Item label="校园高光">
          <View><HighlightListEditor value={form.campusHighlights ?? []} onChange={(items) => set('campusHighlights', items)} /></View>
        </Form.Item>
      </EditSection>

      <EditSection
        icon={<IconMedal size={20} color="var(--tifo-color-primary)" />}
        title="求职意向"
      >
        <View className="edit-page__chips">
          {AVAILABILITY_TYPE_VALUES.map((t) => (
            <Checkbox
              key={t}
              checked={(form.availabilityTypes ?? []).includes(t)}
              shape="button"
              onChange={() => toggleChip('availabilityTypes', t)}
            >
              {t}
            </Checkbox>
          ))}
        </View>
      </EditSection>

      <EditSection
        icon={<IconFootball size={20} color="var(--tifo-color-primary)" />}
        title="社交账号"
      >
        <ImageUploader
          label="社交二维码"
          value={form.socialQrUrl ?? null}
          purpose="social_qr"
          onChange={(url) => set('socialQrUrl', url)}
        />
      </EditSection>

      <EditSection
        icon={<IconFootball size={20} color="var(--tifo-color-primary)" />}
        title="海报照片"
        subtitle="展示在状态图海报上"
      >
        <ImageUploader
          label="海报照片"
          value={form.posterPhotoUrl ?? null}
          purpose="poster_photo"
          removable
          onChange={(url) => set('posterPhotoUrl', url)}
        />
      </EditSection>
      <EditHint
      icon={<IconMedal size={14} color="var(--tifo-color-primary)" />}
      text="高光履历和求职意向将展示在你的球员卡片和状态图上。"
      />

    </>
  )
}
