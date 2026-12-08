export const AGENT_CLIENT_HEADER = 'x-tifo-agent';

export type Role = 'player' | 'team' | 'agent' | 'admin';

export const ROLE_TO_USER_TYPE: Record<Role, number> = {
  player: 1,
  team: 2,
  agent: 3,
  admin: 9,
};

export const USER_TYPE_TO_ROLE: Record<number, Role | null> = {
  0: null,
  1: 'player',
  2: 'team',
  3: 'agent',
  9: 'admin',
};

export function roleToUserType(role: Role): number {
  return ROLE_TO_USER_TYPE[role];
}

export function userTypeToRole(userType: number): Role | null {
  return USER_TYPE_TO_ROLE[userType] ?? null;
}

/** Shared REST/WS interpretation of current and legacy JWT role claims. */
export function normalizeTokenRole(payload: { roles?: Role[]; activeRole?: Role | null; userType?: number }) {
  const legacyRole = payload.userType != null ? userTypeToRole(payload.userType) : null;
  const roles: Role[] = payload.roles ?? (legacyRole ? [legacyRole] : []);
  const activeRole = payload.activeRole ?? legacyRole ?? roles[0] ?? null;
  const userType = payload.userType ?? (activeRole ? roleToUserType(activeRole) : 0);
  return { roles, activeRole, userType };
}
