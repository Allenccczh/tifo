import Taro from '@tarojs/taro'
import type { PlayerProfile } from '@/types'
import { parseJsonArray } from '@/utils/helpers'

const savedKey = (userId: number) => `tifo_player_details_saved_${userId}`

export function markPlayerDetailsSaved(userId: number) {
  try { Taro.setStorageSync(savedKey(userId), true) } catch {}
}

export function hasSavedPlayerDetails(profile: PlayerProfile): boolean {
  try { if (Taro.getStorageSync(savedKey(profile.userId)) === true) return true } catch {}
  const textFields = [
    'hukouProvince', 'hukouCity', 'hukouDistrict', 'hukouStreet', 'residenceLocation',
    'residenceProvince', 'residenceCity', 'educationStatus', 'educationDetail', 'socialInsurance',
    'insuranceLocation', 'careerStatus', 'latestTeam', 'lastContractEnd', 'contractProofUrl', 'socialQrUrl', 'posterPhotoUrl',
  ] as const
  const arrayFields = [
    'currentLocations', 'propertyLocations', 'matchTypes', 'nationalTeamExp', 'proLeagues',
    'proHighlights', 'amateurHighlights', 'campusHighlights', 'availabilityTypes', 'careers', 'positions', 'tacticalRoles',
  ] as const
  // Names/gender and the role-creation defaults do not prove the certification form was filled.
  return textFields.some(key => !!profile[key]?.trim())
    || arrayFields.some(key => parseJsonArray(profile[key]).length > 0)
    || !!profile.nationality && profile.nationality !== '中国'
    || !!profile.birthDate && profile.birthDate.slice(0, 10) !== '2000-01-01'
    || profile.height > 0 && profile.height !== 170
    || profile.weight > 0 && profile.weight !== 65
    || !!profile.preferredFoot && profile.preferredFoot !== '右脚'
    || profile.playedLastYear != null
}
