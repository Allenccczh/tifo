import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { Role } from '../../common/roles';

export const CHAT_ROLES = ['player', 'team', 'agent'] as const;
export type ChatRole = (typeof CHAT_ROLES)[number];
export interface ChatActor { id: number; activeRole?: Role | null; roles?: Role[] }
export interface ChatIdentity { id: number; role: ChatRole }

// Keep the same role union as auth: an owned profile also grants its role.
export function hasChatRole(user: { roleEntries?: { role: string }[]; playerProfile?: unknown; teamProfile?: unknown; agentProfile?: unknown }, role: ChatRole): boolean {
  if (role === 'agent') return !!user.agentProfile;
  return user.roleEntries?.some(entry => entry.role === role) === true || !!(role === 'player' ? user.playerProfile : user.teamProfile);
}

export function isChatRole(role: unknown): role is ChatRole {
  return role === 'player' || role === 'team' || role === 'agent';
}

export function actorIdentity(actor: ChatActor): ChatIdentity {
  if (!isChatRole(actor.activeRole) || (actor.roles && !actor.roles.includes(actor.activeRole))) {
    throw new ForbiddenException('请先切换为球员、球队或经纪身份');
  }
  return { id: actor.id, role: actor.activeRole };
}

export function buildRoleConversationId(a: ChatIdentity, b: ChatIdentity): string {
  if (a.id === b.id) throw new BadRequestException('不能给自己的账号发消息');
  const [first, second] = a.id < b.id ? [a, b] : [b, a];
  return `C2Cv2_${first.id}_${first.role}_${second.id}_${second.role}`;
}

export function parseRoleConversationId(id: string): [ChatIdentity, ChatIdentity] {
  const match = /^C2Cv2_([1-9]\d*)_(player|team|agent)_([1-9]\d*)_(player|team|agent)$/.exec(id);
  if (!match) throw new BadRequestException('会话不存在');
  const first = { id: Number(match[1]), role: match[2] as ChatRole };
  const second = { id: Number(match[3]), role: match[4] as ChatRole };
  if (first.id >= second.id || second.id > 4294967295) throw new BadRequestException('会话不存在');
  return [first, second];
}

export function roleCounterpart(actor: ChatIdentity, conversationId: string): ChatIdentity {
  const pair = parseRoleConversationId(conversationId);
  const mine = pair.findIndex(identity => identity.id === actor.id && identity.role === actor.role);
  if (mine < 0) throw new ForbiddenException('当前身份无法访问该会话，请切换到对应身份');
  return pair[1 - mine];
}
