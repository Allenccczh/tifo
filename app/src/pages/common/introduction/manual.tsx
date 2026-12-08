import IntroductionDetail from './introduction-detail'
import { INTRODUCTION_PAGES } from './introduction-content'

export default function ManualPage() {
  return <IntroductionDetail page={INTRODUCTION_PAGES[1]} />
}
