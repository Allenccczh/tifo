import { modelDraft } from '../../../app/src/utils/notice-model'
import { extractNotice, missing, label } from '../../../app/src/utils/notice-draft'
import { fields } from '../../../app/src/utils/recruitment'
const names =
  '中锋 边锋 前腰 后腰 中前卫 边前卫 中后卫 边后卫 门将 影锋 左边锋 右边锋 右后卫 左后卫 前锋 中场 后卫'.split(
    ' ',
  )
const dict = names.map((name, i) => ({ name, id: i + 1 }))
export function draft(source: string, analysis?: any) {
  const r = analysis
    ? modelDraft(source, dict, analysis)
    : { ...extractNotice(source, dict), confirm: new Set<string>() }
  const data = r.values
  if (data.positions) data.positions = data.positions.map((x: any) => names[x - 1] || x)
  return { data, confirm: [...r.confirm], warnings: r.warnings, missing: missing(data).map(label) }
}
export const labels = Object.fromEntries(
  fields.filter((f) => f.key !== 'consent').map((f) => [f.key, f.label]),
)
