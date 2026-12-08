import { View, Text } from '@tarojs/components'
import type { DocSection } from './legal-content'
import { LEGAL_UPDATED_AT } from './legal-content'
import './legal-doc.scss'

interface LegalDocProps {
  sections: DocSection[]
  updatedAt?: string
}

/** Renders a long-form legal document (sections of heading + paragraphs). */
export default function LegalDoc({ sections, updatedAt = LEGAL_UPDATED_AT }: LegalDocProps) {
  return (
    <View className="legal-doc page-container">
      <Text className="legal-doc__meta">最近更新：{updatedAt}</Text>
      {sections.map((section) => (
        <View className="legal-doc__section" key={section.heading}>
          <Text className="legal-doc__heading">{section.heading}</Text>
          {section.paragraphs.map((para, i) => (
            <Text className="legal-doc__para" key={i}>{para}</Text>
          ))}
        </View>
      ))}
    </View>
  )
}
