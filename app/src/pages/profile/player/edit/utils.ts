import { useState, useCallback, useEffect } from 'react'
import { getMyPlayer, patchMyPlayer } from '@/services/player.service'
import { getPositions, getTacticalRoles } from '@/services/dict.service'
import type { PlayerProfile, CreatePlayerPayload, PlayerCareer, Position, TacticalRole } from '@/types'
import { parseJsonArray } from '@/utils/helpers'
import { getErrorMessage } from '@/utils/error'
import { normalizeCareersForSave } from '@/utils/career'
import { markPlayerDetailsSaved } from '../../player-details-hint'

export type FormData = Partial<CreatePlayerPayload> & {
  birthDateDisplay?: string
  genderStr?: string
  careers?: PlayerCareer[]
  identityVerifiedAt?: string | null
  idNumberMasked?: string
}

export const PLAYER_EDIT_SECTIONS = [
  { key: 'basic', title: '基础' },
  { key: 'position', title: '位置' },
  { key: 'career', title: '经历' },
  { key: 'highlights', title: '高光' },
  { key: 'location', title: '教育地区' },
] as const

export type PlayerEditSectionKey = typeof PLAYER_EDIT_SECTIONS[number]['key']
export type PlayerEditSectionProps = Pick<ReturnType<typeof useEditSection>, 'form' | 'set' | 'toggleChip' | 'positions' | 'tacticalRoles'>

export function pickerDate(_value: unknown, values: string[]) {
  return new Date(Number(values[0]), Number(values[1]) - 1, Number(values[2]))
}

function dateForSave(value?: Date | string) {
  if (!value) return ''
  if (typeof value === 'string') return value.slice(0, 10)
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}

export function playerFormValues(form: FormData) {
  return {
    realName: form.realName ?? '', nationality: form.nationality ?? '', gender: form.genderStr ?? '1',
    birthDate: form.birthDate ? new Date(`${form.birthDate}T00:00:00`) : undefined,
    height: form.height || 170, weight: form.weight || 65, preferredFoot: form.preferredFoot ?? '右脚',
    careerStatus: form.careerStatus ?? '', latestTeam: form.latestTeam ?? '',
    lastContractEnd: form.lastContractEnd ? new Date(`${form.lastContractEnd}T00:00:00`) : undefined,
    playedLastYear: form.playedLastYear == null ? '' : form.playedLastYear ? '是' : '否',
    proLeagues: (form.proLeagues ?? []).join(','),
    residenceLocation: form.residenceLocation ?? '', educationStatus: form.educationStatus ?? '',
    educationDetail: form.educationDetail ?? '', socialInsurance: form.socialInsurance ?? '',
  }
}

export function preparePlayerSubmission(form: FormData, values: ReturnType<typeof playerFormValues>) {
  const failure = (section: PlayerEditSectionKey, message: string) => ({ error: { section, message }, payload: undefined })
  if (!form.matchTypes?.length) return failure('position', '请选择比赛类型')
  if (!form.positionIds?.length) return failure('position', '请选择场上位置')
  const careers = normalizeCareersForSave(form.careers)
  if (careers.message) return failure('career', careers.message)
  if (!form.hukouProvince) return failure('location', '请选择户籍地')
  const payload: Partial<CreatePlayerPayload> = {
    ...(!form.identityVerifiedAt && { realName: values.realName }),
    nationality: values.nationality, gender: Number(values.gender) || 1,
    birthDate: dateForSave(values.birthDate), height: values.height, weight: values.weight, preferredFoot: values.preferredFoot,
    matchTypes: form.matchTypes, positionIds: form.positionIds, tacticalRoleIds: form.tacticalRoleIds,
    careerStatus: values.careerStatus, latestTeam: values.latestTeam,
    lastContractEnd: dateForSave(values.lastContractEnd) || undefined, contractProofUrl: form.contractProofUrl,
    playedLastYear: values.playedLastYear === '是' ? true : values.playedLastYear === '否' ? false : undefined,
    careers: careers.careers,
    proLeagues: (values.proLeagues ?? '').split(',').map((item) => item.trim()).filter(Boolean),
    proHighlights: (form.proHighlights ?? []).filter((item) => item.trim()), amateurHighlights: (form.amateurHighlights ?? []).filter((item) => item.trim()), campusHighlights: (form.campusHighlights ?? []).filter((item) => item.trim()),
    availabilityTypes: form.availabilityTypes, socialQrUrl: form.socialQrUrl, posterPhotoUrl: form.posterPhotoUrl,
    hukouProvince: form.hukouProvince, hukouCity: form.hukouCity, residenceProvince: form.residenceProvince ?? undefined, residenceCity: form.residenceCity ?? undefined, residenceLocation: form.residenceLocation ?? values.residenceLocation,
    educationStatus: values.educationStatus, educationDetail: values.educationDetail, socialInsurance: values.socialInsurance,
  }
  return { payload, error: undefined }
}

export function mapProfileToForm(p: PlayerProfile): FormData {
  return {
    realName: p.realName,
    nationality: p.nationality,
    idNumber: p.idNumber ?? '',
    idNumberMasked: p.idNumberMasked,
    identityVerifiedAt: p.identityVerifiedAt,
    genderStr: String(p.gender ?? 1),
    birthDate: p.birthDate ? String(p.birthDate).slice(0, 10) : undefined,
    height: p.height,
    weight: p.weight,
    preferredFoot: p.preferredFoot,
    hukouProvince: p.hukouProvince,
    hukouCity: p.hukouCity,
    hukouDistrict: p.hukouDistrict,
    residenceProvince: p.residenceProvince,
    residenceCity: p.residenceCity,
    residenceLocation: p.residenceLocation ?? undefined,
    currentLocations: parseJsonArray(p.currentLocations),
    educationStatus: p.educationStatus ?? undefined,
    educationDetail: p.educationDetail ?? undefined,
    socialInsurance: p.socialInsurance ?? undefined,
    insuranceLocation: p.insuranceLocation ?? undefined,
    propertyLocations: parseJsonArray(p.propertyLocations),
    matchTypes: parseJsonArray(p.matchTypes),
    positionIds: p.positions?.map((r: any) => r.positionId ?? r.position?.id).filter(Boolean) ?? [],
    tacticalRoleIds: p.tacticalRoles?.map((r: any) => r.tacticalRoleId ?? r.tacticalRole?.id).filter(Boolean) ?? [],
    careerStatus: p.careerStatus ?? undefined,
    lastContractEnd: p.lastContractEnd ? String(p.lastContractEnd).slice(0, 10) : undefined,
    contractProofUrl: p.contractProofUrl ?? undefined,
    playedLastYear: p.playedLastYear ?? undefined,
    latestTeam: p.latestTeam ?? undefined,
    nationalTeamExp: parseJsonArray(p.nationalTeamExp),
    proLeagues: parseJsonArray(p.proLeagues),
    proHighlights: p.proHighlights ?? undefined,
    amateurHighlights: p.amateurHighlights ?? undefined,
    campusHighlights: p.campusHighlights ?? undefined,
    availabilityTypes: parseJsonArray(p.availabilityTypes),
    socialQrUrl: p.socialQrUrl ?? undefined,
    posterPhotoUrl: p.posterPhotoUrl ?? undefined,
    careers: p.careers?.map((c: any) => ({
      category: c.category,
      teamName: c.teamName,
      startDate: c.startDate ? String(c.startDate).slice(0, 7) : '',
      endDate: c.endDate ? String(c.endDate).slice(0, 7) : '',
      appearances: c.appearances,
      honors: c.honors,
    })) ?? [],
  }
}

export function useEditSection() {
  const [form, setForm] = useState<FormData>({})
  const [auditStatus, setAuditStatus] = useState(0)
  const [rejectReason, setRejectReason] = useState<string | undefined>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [positions, setPositions] = useState<Position[]>([])
  const [tacticalRoles, setTacticalRoles] = useState<TacticalRole[]>([])

  const loadProfile = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [profile, nextPositions, nextRoles] = await Promise.all([getMyPlayer(), getPositions(), getTacticalRoles()])
      setForm(profile ? mapProfileToForm(profile) : {})
      setAuditStatus(profile?.auditStatus ?? 0)
      setRejectReason(profile?.rejectReason)
      setPositions(nextPositions)
      setTacticalRoles(nextRoles)
    } catch (e) {
      setError(getErrorMessage(e, '资料加载失败，请重试'))
    } finally {
      setLoading(false)
    }
  }, [])

  // Returning from the image picker must not reload and unmount an unsaved form.
  useEffect(() => {
    void loadProfile()
  }, [loadProfile])

  const set = useCallback((key: keyof FormData, value: any) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }, [])

  const save = useCallback(async (payload: Partial<CreatePlayerPayload>) => {
    const profile = await patchMyPlayer(payload)
    if (profile) {
      markPlayerDetailsSaved(profile.userId)
      const mapped = mapProfileToForm(profile)
      const keepCareers = payload.careers !== undefined && !Object.prototype.hasOwnProperty.call(profile, 'careers')
      setForm((prev) => ({ ...mapped, careers: keepCareers ? prev.careers ?? payload.careers : mapped.careers }))
      setAuditStatus(profile.auditStatus ?? 0)
      setRejectReason(profile.rejectReason)
    }
    return profile
  }, [])

  const toggleChip = useCallback((key: 'matchTypes' | 'availabilityTypes', item: string) => {
    setForm((prev) => {
      const cur = (prev[key] as string[]) ?? []
      const selected = cur.includes(item)
      return { ...prev, [key]: selected ? cur.filter((x) => x !== item) : [...cur, item] }
    })
  }, [])

  return { form, loading, error, reload: loadProfile, positions, tacticalRoles, auditStatus, rejectReason, set, save, toggleChip }
}
