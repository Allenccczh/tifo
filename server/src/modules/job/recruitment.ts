import { BadRequestException } from '@nestjs/common'
import { validate } from '../../../../shared/recruitment'

export function checkRecruitment(data: Record<string, any>, previous: Record<string, any> = {}) {
  if (data.recruitment && typeof data.recruitment === 'object') {
    for (const key of ['height','weightMin']) {
      const original = previous.recruitment?.[key]
      if (original !== undefined) data.recruitment[key] = original
      else delete data.recruitment[key]
    }
  }
  const merged = { ...previous, ...data }
  if (data.recruitment === null) throw new BadRequestException('招募信息不能为空')
  if (!merged.recruitment) {
    if (
      (data.positions !== undefined && !data.positions?.length) ||
      (data.headcount !== undefined && !(data.headcount > 0))
    )
      throw new BadRequestException('请选择场上位置和招募人数')
    return
  }
  if (merged.deadline instanceof Date) merged.deadline = merged.deadline.toISOString()
  try {
    const error = validate(merged)
    if (error) throw Error(error)
  } catch (e) {
    throw new BadRequestException(e instanceof TypeError ? '招募字段格式无效' : (e as Error).message)
  }
}
