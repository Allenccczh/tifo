import { useRouter } from '@tarojs/taro'
import AuditSubmittedView from '@/components/audit-submitted-view/audit-submitted-view'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import { parseProfileReviewId } from '@/utils/profile-review-route'

export default function JobResultPage() {
  const jobId = parseProfileReviewId(useRouter().params.id)
  return jobId ? <AuditSubmittedView kind="job" jobId={jobId} /> : <TifoEmpty description="职位链接无效" />
}
