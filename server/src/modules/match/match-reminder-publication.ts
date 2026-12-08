import { BadRequestException } from '@nestjs/common';
import type { Match, Prisma } from '@prisma/client';
import type { ConfigService } from '@nestjs/config';
import { PUBLIC_PROFILE_WHERE } from '../../common/utils/profile-visibility';

export function matchReminderSettings(config: ConfigService) {
  const templateId = config.get<string>('MATCH_REMINDER_TEMPLATE_ID', '').trim();
  const mode = config.get<string>('MATCH_REMINDER_MODE');
  const enabled = /^[\w-]{1,64}$/.test(templateId)
    && !!config.get<string>('WECHAT_APPID') && !!config.get<string>('WECHAT_SECRET')
    && (mode === 'formal' || mode === 'trial');
  return { templateId, mode: enabled ? mode : undefined };
}

export function kickoffTime(match: Pick<Match, 'matchDate' | 'matchTime'>) {
  const { matchDate, matchTime } = match;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(matchDate) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(matchTime)) return;
  const day = new Date(`${matchDate}T00:00:00Z`);
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== matchDate) return;
  return new Date(`${matchDate}T${matchTime}:00+08:00`);
}

export function upcomingMatch(match: Pick<Match, 'status' | 'matchDate' | 'matchTime' | 'venue' | 'competition'>, now = new Date()) {
  const start = kickoffTime(match);
  return !!start && start > now && match.status === 'upcoming'
    && typeof match.venue === 'string' && !!match.venue.trim()
    && typeof match.competition === 'string' && !!match.competition.trim();
}

export function matchTeamNames(
  side: 'home' | 'away', team: { teamName: string; teamShortName: string | null }, customShort?: string,
) {
  const name = (typeof customShort === 'string' && customShort.trim()) || team.teamShortName?.trim() || team.teamName;
  return { [`${side}Team`]: team.teamName, [`${side}TeamShort`]: [...name].slice(0, 20).join('') };
}

export async function publishMatchReminder(
  tx: Prisma.TransactionClient, data: Prisma.MatchUncheckedCreateInput, requestId: string,
) {
  if (!upcomingMatch(data as Match)) throw new BadRequestException('请填写赛事名称、未来开赛时间和场地，并选择「即将开始」');
  const homeTeamId = data.homeTeamId ?? null;
  const awayTeamId = data.awayTeamId ?? null;
  if ((homeTeamId != null && (!Number.isSafeInteger(homeTeamId) || homeTeamId <= 0))
    || (awayTeamId != null && (!Number.isSafeInteger(awayTeamId) || awayTeamId <= 0))
    || homeTeamId === awayTeamId) {
    throw new BadRequestException('请从平台球队中选择参赛球队，主客队不能相同');
  }
  const ids = [homeTeamId, awayTeamId].filter((id): id is number => id !== null);
  const teams = await tx.teamProfile.findMany({
    where: { id: { in: ids }, ...PUBLIC_PROFILE_WHERE }, select: { id: true, teamName: true, teamShortName: true },
  });
  if (teams.length !== ids.length) throw new BadRequestException('所选球队不存在或已下架');
  const home = teams.find(({ id }) => id === homeTeamId);
  const away = teams.find(({ id }) => id === awayTeamId);
  const match = await tx.match.create({ data: {
    ...data,
    homeTeamId, awayTeamId,
    ...(home && matchTeamNames('home', home, data.homeTeamShort)),
    ...(away && matchTeamNames('away', away, data.awayTeamShort)),
  } });
  await tx.teamMatchPublication.create({ data: { matchId: match.id, requestId, homeTeamId, awayTeamId } });
  return match;
}
