import IntroductionDetail from './introduction-detail'
import { INTRODUCTION_PAGES } from './introduction-content'

export default function AboutPage() {
  return <IntroductionDetail page={INTRODUCTION_PAGES[0]} />
}
