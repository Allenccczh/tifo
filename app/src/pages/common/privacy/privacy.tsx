import LegalDoc from '../legal/legal-doc'
import { PRIVACY_SECTIONS } from '../legal/legal-content'

export default function PrivacyPage() {
  return <LegalDoc sections={PRIVACY_SECTIONS} />
}
