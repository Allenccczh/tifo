import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type Profile = Record<string, unknown>;

function hasItems(value: unknown, matches?: (item: unknown) => boolean): boolean {
  if (Array.isArray(value)) return matches ? value.some(matches) : value.length > 0;
  if (typeof value !== 'string') return false;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) && hasItems(parsed, matches);
  } catch { return false; }
}

const PLAYER_FIELDS: Array<[string, number, boolean?]> = [
  ['realName', 10], ['gender', 5], ['birthDate', 10], ['height', 5], ['weight', 5],
  ['hukouProvince', 5], ['hukouCity', 5], ['educationStatus', 5], ['matchTypes', 10, true],
  ['positions', 10, true], ['careerStatus', 5], ['latestTeam', 5], ['careers', 5, true],
  ['availabilityTypes', 5, true], ['proHighlights', 5, true], ['idNumber', 5],
];

/** The existing player completeness formula, including masked verified IDs. */
export function calcPlayerProfileScore(profile: Profile | null): number {
  if (!profile) return 0;
  return PLAYER_FIELDS.reduce((score, [key, weight, array]) => score + (
    (array ? hasItems(profile[key]) : !!profile[key] || (key === 'idNumber' && !!profile.identityVerifiedAt)) ? weight : 0
  ), 0);
}

const filled = (value: unknown) => typeof value === 'string' ? !!value.trim() : !!value;
const nonblank = (item: unknown) => typeof item === 'string' && !!item.trim();

export function calcTeamProfileScore(profile: Profile | null): number {
  if (!profile) return 0;
  const fields: Array<[boolean, number]> = [
    [filled(profile.logoUrl), 10], [filled(profile.teamName), 10], [filled(profile.foundedYear), 5],
    [filled(profile.wechatId), 10],
    [filled(profile.locationProvince) || filled(profile.locationCity), 5],
    [filled(profile.description), 10],
    [hasItems(profile.galleryUrls, nonblank), 5],
    [hasItems(profile.registrationTypes) || profile.hasBusinessEntity === true, 10],
    [filled(profile.businessLicenseUrl), 5], [filled(profile.socialQrUrl), 5],
    [filled(profile.teamShortName), 5], [filled(profile.homeStadium), 5],
    [hasItems(profile.trophyWallUrls, nonblank), 5],
    [filled(profile.competitionName) || filled(profile.customCompetition) || hasItems(profile.competitions), 5],
    [filled(profile.competitionLocationProvince) || filled(profile.competitionLocationCity), 5],
  ];
  return fields.reduce((score, [complete, weight]) => score + (complete ? weight : 0), 0);
}

export function calcAgentProfileScore(profile: Profile | null): number {
  if (!profile) return 0;
  const individual = profile.subjectType === 'individual';
  const company = profile.subjectType === 'company';
  const basicScore = individual
    ? Number(filled(profile.nationality)) * 5 + Number(profile.gender === 1 || profile.gender === 2) * 5
    : Number(company && filled(profile.foundedYear)) * 10;
  const fields: Array<[boolean, number]> = [
    [filled(profile.name), 10], [hasItems(profile.galleryUrls, nonblank), 20],
    [filled(profile.locationProvince) && filled(profile.locationCity), 10],
    [individual || company, 10], [filled(profile.description), 20],
    [hasItems(profile.resources, nonblank), 10], [filled(profile.socialQrUrl), 10],
  ];
  return fields.reduce((score, [complete, weight]) => score + (complete ? weight : 0), basicScore);
}

const PROFILE_TABLES = { player: '`player_profile`', team: '`team_profile`', agent: '`agent_profile`' } as const;
type ScoredProfile = keyof typeof PROFILE_TABLES;

/** Serialize calculations with editable/relationship writes on their parent record. */
export async function lockProfileForScore(tx: Pick<Prisma.TransactionClient, '$queryRaw'>, kind: ScoredProfile, id: number, key: 'id' | 'userId' = 'id') {
  const table = Prisma.raw(PROFILE_TABLES[kind]);
  const column = Prisma.raw(key === 'id' ? '`id`' : '`user_id`');
  await tx.$queryRaw(Prisma.sql`SELECT id FROM ${table} WHERE ${column} = ${id} FOR UPDATE`);
}

/** Recalculate after fields/relations are saved, retaining their existing modification time. */
export async function refreshProfileScore(tx: Pick<Prisma.TransactionClient, 'playerProfile' | 'teamProfile' | 'agentProfile' | '$queryRaw'>, kind: ScoredProfile, id: number): Promise<number> {
  await lockProfileForScore(tx, kind, id);
  const where = { id };
  const profile = kind === 'player'
    ? await tx.playerProfile.findUniqueOrThrow({ where, include: { positions: { select: { id: true } }, careers: { select: { id: true } } } })
    : kind === 'team' ? await tx.teamProfile.findUniqueOrThrow({ where }) : await tx.agentProfile.findUniqueOrThrow({ where });
  const calculators = { player: calcPlayerProfileScore, team: calcTeamProfileScore, agent: calcAgentProfileScore };
  const profileScore = calculators[kind](profile);
  if (profileScore !== profile.profileScore) {
    const args = { where: { id, updatedAt: profile.updatedAt }, data: { profileScore, updatedAt: profile.updatedAt } };
    const result = await (kind === 'player' ? tx.playerProfile.updateMany(args)
      : kind === 'team' ? tx.teamProfile.updateMany(args) : tx.agentProfile.updateMany(args));
    if (!result.count) throw new ConflictException('资料已更新，请重新计算评分');
  }
  return profileScore;
}
