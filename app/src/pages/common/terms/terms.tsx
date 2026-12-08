import LegalDoc from '../legal/legal-doc'
import { TERMS_SECTIONS } from '../legal/legal-content'

export default function TermsPage() {
  return <LegalDoc sections={TERMS_SECTIONS} />
}
