import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  Logger,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Prisma, type User } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { WechatService } from './wechat.service';
import { ContentSecurityService } from '../content-security/content-security.service';
import { WechatLoginDto } from './dto/wechat-login.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { Role, userTypeToRole, roleToUserType } from '../../common/roles';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';

const ROLE_ORDER: Role[] = ['player', 'team', 'agent', 'admin'];

// #144: passwordless accounts can no longer be logged into with an arbitrary
// password. This message is deliberately distinct and actionable. It does leak
// that the number is registered-but-passwordless (an enumeration oracle), but
// case B already leaks registration (existing-password numbers get a password
// error while unregistered numbers silently register), and a generic message
// would instead register a competing duplicate account for the same phone.
// The stricter per-phone/per-IP rate limit on this route is the real
// enumeration defense.
const PASSWORDLESS_ACCOUNT_MESSAGE =
  '该账号未设置密码，请先通过微信登录，并在「我的 - 账户管理 - 更新密码」中设置密码';

// #149: an account disabled by an admin (isActive = false) must be rejected at
// login, before any token is signed. Previously isActive was only checked when
// a token was USED (jwt.strategy / chat.gateway), so a disabled user still got
// HTTP 201 + a valid JWT and only 401'd on the first protected request - login
// appeared to succeed, then every page bounced with no explanation.
//
// We throw ForbiddenException (403), not UnauthorizedException (401):
// credentials are valid, the account is administratively disabled, so 403 is
// the correct semantic. It also stays clear of the client's 401 handler
// (request.ts), which clears auth state and reLaunches - during login there is
// no token yet so that branch would not fire anyway, but 403 keeps the intent
// unambiguous and lets the login forms surface this message directly.
//
// Disclosure: an explicit "disabled" message confirms the phone/account exists
// and is disabled. #144 already established that login/phone inherently leaks
// registration status and that rate limiting is the real enumeration defense,
// so an explicit, actionable message is acceptable here.
const DISABLED_ACCOUNT_MESSAGE = '账号已被停用，请联系客服';

function hasPrismaCode(error: unknown, codes: string[]): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    codes.includes((error as { code?: string }).code ?? '')
  );
}

function isUninitializedUser(user: User): boolean {
  return (
    user.isActive &&
    user.userType === 0 &&
    !user.password &&
    !user.nickname &&
    !user.avatarUrl &&
    !user.incognitoView &&
    !user.profileViewsSeenAt
  );
}

async function hasUserData(
  tx: Prisma.TransactionClient,
  userId: number,
): Promise<boolean> {
  const [{ hasData }] = await tx.$queryRaw<{ hasData: bigint }[]>(Prisma.sql`
    SELECT EXISTS (
      SELECT 1 FROM player_profile WHERE user_id = ${userId}
      UNION ALL SELECT 1 FROM team_profile WHERE user_id = ${userId}
      UNION ALL SELECT 1 FROM player_draft WHERE user_id = ${userId}
      UNION ALL SELECT 1 FROM user_role_v2 WHERE user_id = ${userId} OR granted_by = ${userId}
      UNION ALL SELECT 1 FROM user_role_relation WHERE user_id = ${userId}
      UNION ALL SELECT 1 FROM file_record WHERE user_id = ${userId}
      UNION ALL SELECT 1 FROM favorite WHERE user_id = ${userId}
      UNION ALL SELECT 1 FROM competition_suggestion WHERE user_id = ${userId} OR reviewer_id = ${userId}
      UNION ALL SELECT 1 FROM audit_log WHERE operator_id = ${userId} OR (target_type = 'user' AND target_id = ${userId})
      UNION ALL SELECT 1 FROM admin_permission WHERE user_id = ${userId}
      UNION ALL SELECT 1 FROM conversation_state WHERE initiator_user_id = ${userId} OR recipient_user_id = ${userId}
      UNION ALL SELECT 1 FROM message WHERE sender_id = ${userId} OR recipient_id = ${userId}
      UNION ALL SELECT 1 FROM team_member WHERE invited_by = ${userId}
      UNION ALL SELECT 1 FROM profile_view WHERE viewer_id = ${userId}
      UNION ALL SELECT 1 FROM referral WHERE referrer_id = ${userId} OR referred_user_id = ${userId}
      UNION ALL SELECT 1 FROM referral_reward WHERE user_id = ${userId}
      UNION ALL SELECT 1 FROM referral_reward_link WHERE assigned_user_id = ${userId} OR created_by = ${userId}
      UNION ALL SELECT 1 FROM job WHERE published_by_id = ${userId}
    ) AS hasData
  `);
  return Boolean(hasData);
}

async function registrationReferral(tx: Prisma.TransactionClient, referrerId?: number) {
  if (!referrerId) return undefined;
  const referrer = await tx.user.findUnique({ where: { id: referrerId, isActive: true }, select: { id: true } });
  return referrer ? { create: { referrer: { connect: referrer } } } : undefined;
}

@Injectable()
export class AuthService {
  async recordActivity(userId: number) {
    const now = new Date();
    try {
      await this.prisma.user.updateMany({
        where: { id: userId, OR: [{ lastActiveAt: null }, { lastActiveAt: { lt: now } }] },
        data: { lastActiveAt: now },
      });
    } catch {
      this.logger.warn(`Activity update failed for user ${userId}`);
    }
  }

  private readonly logger = new Logger(AuthService.name);
  private readonly uploadDir: string;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private wechatService: WechatService,
    private contentSecurity: ContentSecurityService,
    private configService: ConfigService,
  ) {
    this.uploadDir = this.configService.get<string>(
      'UPLOAD_DIR',
      './runtime/uploads',
    );
  }

  /**
   * Load the user's role set, ordered player→team→admin.
   * Roles come from user_role_v2, unioned with roles derived from profile
   * ownership: holding a PlayerProfile implies 'player', a TeamProfile 'team'.
   * This keeps role availability in sync when a user creates a new profile
   * without an explicit grant.
   */
  private async loadRoles(userId: number): Promise<Role[]> {
    const [rows, hasPlayer, hasTeam] = await Promise.all([
      this.prisma.userRole.findMany({
        where: { userId },
        select: { role: true },
      }),
      this.prisma.playerProfile.count({ where: { userId } }),
      this.prisma.teamProfile.count({ where: { userId } }),
    ]);
    const set = new Set(rows.map((r) => r.role));
    if (hasPlayer > 0) set.add('player');
    if (hasTeam > 0) set.add('team');
    return ROLE_ORDER.filter((r) => set.has(r));
  }

  private async sessionRoles(userId: number, userType: number, includeAgent: boolean) {
    const owned = await this.loadRoles(userId);
    const roles = includeAgent ? owned : owned.filter((role) => role !== 'agent');
    const fallback = roles[0] ? roleToUserType(roles[0]) : 0;
    return { roles, userType: !includeAgent && userType === roleToUserType('agent') ? fallback : userType };
  }

  /** Reject login for an administratively disabled account (#149). */
  private assertActive(user: User): void {
    if (!user.isActive) {
      this.logger.warn(`Login rejected: account ${user.id} is disabled`);
      throw new ForbiddenException(DISABLED_ACCOUNT_MESSAGE);
    }
  }

  /** Sign a JWT carrying the role set + active role pointer. */
  private signToken(userId: number, roles: Role[], userType: number): string {
    const activeRole = userTypeToRole(userType) ?? roles[0] ?? null;
    return this.jwtService.sign({ sub: userId, roles, activeRole });
  }

  private rejectWechatIdentityConflict(reason: string): never {
    this.logger.warn(`WeChat identity reconciliation rejected: ${reason}`);
    throw new ConflictException('微信身份与已有账号冲突，请联系管理员');
  }

  private async repairAppIdDuplicates(
    tx: Prisma.TransactionClient,
    users: User[],
    phoneUsers: User[],
    openid: string,
    unionid: string | undefined,
    phone: string | null,
  ): Promise<User | null> {
    if (!phone) return null;

    const storedUnionids = new Set(
      users.flatMap((user) => (user.unionid ? [user.unionid] : [])),
    );
    if (unionid) storedUnionids.add(unionid);
    if (storedUnionids.size > 1) return null;
    const reconciledUnionid =
      unionid ?? users.find((user) => user.unionid)?.unionid ?? undefined;

    const usersWithData = await Promise.all(
      users.map(async (user) => ({
        user,
        hasData: await hasUserData(tx, user.id),
      })),
    );
    const established = usersWithData.filter(
      ({ user, hasData }) => !isUninitializedUser(user) || hasData,
    );
    if (established.length !== 1) return null;

    const canonical = established[0].user;
    const duplicates = usersWithData.filter(
      ({ user }) => user.id !== canonical.id,
    );
    if (
      !phoneUsers.some((user) => user.id === canonical.id) ||
      duplicates.some(
        ({ user, hasData }) =>
          hasData ||
          !isUninitializedUser(user) ||
          (user.phone !== null && user.phone !== phone),
      )
    ) {
      return null;
    }

    for (const { user } of duplicates) {
      await tx.user.delete({ where: { id: user.id } });
    }

    const data = {
      ...(canonical.openid !== openid ? { openid } : {}),
      ...(reconciledUnionid && canonical.unionid !== reconciledUnionid
        ? { unionid: reconciledUnionid }
        : {}),
    };
    const repaired = Object.keys(data).length
      ? await tx.user.update({ where: { id: canonical.id }, data })
      : canonical;
    this.logger.warn(
      `Recovered App ID duplicate users for canonical user ${canonical.id}`,
    );
    return repaired;
  }

  private async resolveWechatUser(
    openid: string,
    unionid: string | undefined,
    phone: string | null,
    referrerId?: number,
  ) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const [openidUser, phoneUsers, unionidUser] = await Promise.all([
            tx.user.findUnique({ where: { openid } }),
            phone
              ? tx.user.findMany({
                  where: { phone },
                  orderBy: { id: 'asc' },
                })
              : [],
            unionid ? tx.user.findUnique({ where: { unionid } }) : null,
          ]);

          const phoneUser = phoneUsers[0] ?? null;
          const matchedUsers = [
            ...new Map(
              [openidUser, ...phoneUsers, unionidUser]
                .filter((user): user is User => user !== null)
                .map((user) => [user.id, user]),
            ).values(),
          ];
          // #149: reject here, inside the transaction and before any repair,
          // update, create or delete. isUninitializedUser() requires isActive,
          // so a disabled row counts as "established" and could be picked as
          // the canonical account by repairAppIdDuplicates - which then deletes
          // the active duplicates and rebinds the WeChat identity onto the
          // disabled row. Checking only the resolved user would let those
          // writes commit before the 403. Throwing here rolls the transaction
          // back, so a rejected login never mutates account identity and a
          // disabled account is never a merge target.
          for (const matched of matchedUsers) this.assertActive(matched);

          if (matchedUsers.length > 1) {
            const repaired = await this.repairAppIdDuplicates(
              tx,
              matchedUsers,
              phoneUsers,
              openid,
              unionid,
              phone,
            );
            if (repaired) return repaired;
            this.rejectWechatIdentityConflict(
              'openid, phone, or unionid belong to different users',
            );
          }

          if (openidUser) {
            if (
              unionid &&
              openidUser.unionid &&
              openidUser.unionid !== unionid
            ) {
              this.rejectWechatIdentityConflict(
                'openid user has a different unionid',
              );
            }

            const data = {
              ...(phone && !openidUser.phone ? { phone } : {}),
              ...(unionid && !openidUser.unionid ? { unionid } : {}),
            };
            return Object.keys(data).length
              ? tx.user.update({ where: { id: openidUser.id }, data })
              : openidUser;
          }

          if (phoneUser) {
            if (unionid && phoneUser.unionid && phoneUser.unionid !== unionid) {
              this.rejectWechatIdentityConflict(
                'phone user has a different unionid',
              );
            }
            return tx.user.update({
              where: { id: phoneUser.id },
              data: { openid, ...(unionid ? { unionid } : {}) },
            });
          }

          if (unionidUser) {
            this.rejectWechatIdentityConflict(
              'unionid belongs to a user without the verified phone',
            );
          }

          return tx.user.create({
            data: {
              openid,
              unionid: unionid || null,
              phone,
              userType: 0,
              referralReceived: await registrationReferral(tx, referrerId),
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      if (hasPrismaCode(error, ['P2002', 'P2034'])) {
        this.rejectWechatIdentityConflict('identity changed concurrently');
      }
      throw error;
    }
  }

  async loginByWechat(dto: WechatLoginDto, includeAgent = true) {
    if (!dto.phoneCode && (!dto.encryptedData || !dto.iv)) {
      throw new BadRequestException(
        'phoneCode or encryptedData/iv is required',
      );
    }

    const { openid, session_key, unionid } =
      await this.wechatService.code2session(dto.code);

    let phone: string | null = null;
    if (dto.phoneCode) {
      try {
        phone = await this.wechatService.getPhoneNumberByCode(dto.phoneCode);
      } catch (error) {
        if (!dto.encryptedData || !dto.iv) {
          this.logger.warn(
            `WeChat phone code exchange failed: ${String(error)}`,
          );
          throw error;
        }
        this.logger.warn(
          `WeChat phone code exchange failed, using legacy payload: ${String(error)}`,
        );
      }
    }
    if (!phone && dto.encryptedData && dto.iv) {
      try {
        phone = this.wechatService.decryptPhone(
          session_key,
          dto.encryptedData,
          dto.iv,
        );
      } catch (error) {
        this.logger.warn(
          `Legacy WeChat phone decryption failed: ${String(error)}`,
        );
      }
    }
    if (!phone) {
      this.logger.warn('WeChat login completed without a phone');
    }

    const user = await this.resolveWechatUser(openid, unionid, phone, dto.referrerId);

    // #149: defense in depth. The authoritative check runs inside
    // resolveWechatUser before any write; this re-checks the resolved account
    // so nothing can reach signToken if that path is ever restructured. A
    // freshly created account is always active, so it never trips this.
    this.assertActive(user);

    const { roles, userType } = await this.sessionRoles(user.id, user.userType, includeAgent);
    const token = this.signToken(user.id, roles, userType);
    await this.recordActivity(user.id);

    return {
      token,
      userId: user.id,
      userType,
      roles,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
    };
  }

  async loginByPhone(phone: string, password: string, referrerId?: number, includeAgent = true) {
    let resolved: {
      users: User[];
      verifyPassword: boolean;
      duplicatePhone: boolean;
    };
    try {
      resolved = await this.prisma.$transaction(
        async (tx) => {
          const users = await tx.user.findMany({
            where: { phone },
            orderBy: { id: 'asc' },
          });
          if (users.length > 1) {
            const passwordUsers = users.filter((user) => user.password);
            if (!passwordUsers.length) {
              this.logger.warn(
                'Phone login rejected: phone belongs to multiple passwordless users',
              );
              throw new ConflictException('手机号关联多个账号，请联系管理员');
            }
            return {
              users: passwordUsers,
              verifyPassword: true,
              duplicatePhone: true,
            };
          }

          const existing = users[0];
          if (!existing) {
            return {
              users: [
                await tx.user.create({
                  data: {
                    openid: `phone_${phone}`,
                    phone,
                    password: await bcrypt.hash(password, 10),
                    userType: 0,
                    referralReceived: await registrationReferral(tx, referrerId),
                  },
                }),
              ],
              verifyPassword: false,
              duplicatePhone: false,
            };
          }

          if (existing.password) {
            return {
              users: [existing],
              verifyPassword: true,
              duplicatePhone: false,
            };
          }

          // Case C: the phone belongs to an existing account that has no
          // password (every WeChat-registered user, since resolveWechatUser
          // never sets one). Previously this branch silently wrote the caller's
          // password onto the account and issued a token WITHOUT verifying
          // anything - one anonymous request took over any WeChat user's
          // account (#144, P0). We must NOT authenticate here. The legitimate
          // way to set a first password is `setPassword` (PUT /auth/password),
          // which proves identity with a fresh WeChat phoneCode.
          this.logger.warn(
            `Phone login rejected: account ${existing.id} has no password set`,
          );
          throw new UnauthorizedException(PASSWORDLESS_ACCOUNT_MESSAGE);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      if (error instanceof UnauthorizedException) throw error;
      if (hasPrismaCode(error, ['P2002', 'P2034'])) {
        this.logger.warn('Phone login rejected: identity changed concurrently');
        throw new ConflictException('手机号关联多个账号，请联系管理员');
      }
      throw error;
    }

    const { users, verifyPassword, duplicatePhone } = resolved;
    let user = users[0];
    if (verifyPassword) {
      const matches = (
        await Promise.all(
          users.map(async (candidate) => ({
            candidate,
            matches:
              !!candidate.password &&
              (await bcrypt.compare(password, candidate.password)),
          })),
        )
      ).filter(({ matches }) => matches);
      if (matches.length !== 1) {
        if (matches.length > 1) {
          this.logger.warn(
            'Phone login rejected: password matches multiple users',
          );
          throw new ConflictException('手机号关联多个账号，请联系管理员');
        }
        throw new UnauthorizedException('手机号或密码错误');
      }
      user = matches[0].candidate;
    }
    if (duplicatePhone) {
      this.logger.warn(
        `Recovered duplicate phone login for canonical user ${user.id}`,
      );
    }

    // #149: reject a disabled account before signing. Placed after password
    // verification and duplicate-phone resolution so we check the actual
    // authenticated account (the newly registered case is always active).
    this.assertActive(user);

    const { roles, userType } = await this.sessionRoles(user.id, user.userType, includeAgent);
    const token = this.signToken(user.id, roles, userType);
    await this.recordActivity(user.id);
    return {
      token,
      userId: user.id,
      userType,
      roles,
      nickname: user.nickname,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
    };
  }

  /**
   * Set or change the logged-in user's password (#145).
   *
   * Identity proof is a fresh, single-use WeChat `phoneCode` (NOT the old
   * password): the caller must have just tapped `getPhoneNumber` on their own
   * device. We exchange it for the phone number and require it to match the
   * user's bound `phone`, otherwise A's token + attacker's phoneCode could
   * rewrite A's password.
   *
   * For accounts with no bound phone yet, we bind the WeChat-verified phone,
   * rejecting it if another account already owns it (mirrors the duplicate
   * phone handling from #125). The deprecated encryptedData/iv path is not
   * accepted here (enforced by SetPasswordDto).
   */
  async setPassword(userId: number, phoneCode: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found');

    // Single-use: WeChat invalidates a phoneCode once exchanged, so a replayed
    // code fails here at getPhoneNumberByCode and is rejected.
    const verifiedPhone =
      await this.wechatService.getPhoneNumberByCode(phoneCode);

    if (user.phone) {
      if (user.phone !== verifiedPhone) {
        this.logger.warn(
          `Password change rejected for user ${userId}: phoneCode phone does not match bound phone`,
        );
        throw new ForbiddenException('手机号与当前账号不一致');
      }
      await this.prisma.user.update({
        where: { id: userId },
        data: { password: await bcrypt.hash(password, 10) },
      });
    } else {
      // No bound phone: bind the verified one, but only if it is free. `phone`
      // is only indexed (not unique), so do the owner check + bind in one
      // Serializable transaction to stop two null-phone accounts binding the
      // same number concurrently (mirrors resolveWechatUser's isolation).
      const hashed = await bcrypt.hash(password, 10);
      try {
        await this.prisma.$transaction(
          async (tx) => {
            const owner = await tx.user.findFirst({
              where: { phone: verifiedPhone, id: { not: userId } },
              select: { id: true },
            });
            if (owner) {
              this.logger.warn(
                `Password change rejected for user ${userId}: verified phone already bound to user ${owner.id}`,
              );
              throw new ConflictException('该手机号已绑定其他账号，请联系管理员');
            }
            await tx.user.update({
              where: { id: userId },
              data: { password: hashed, phone: verifiedPhone },
            });
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      } catch (error) {
        if (error instanceof ConflictException) throw error;
        // A serialization conflict means another request bound a phone first.
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034'
        ) {
          throw new ConflictException('该手机号已绑定其他账号，请联系管理员');
        }
        throw error;
      }
    }

    // jwt.strategy re-reads the user row and rejects inactive accounts, but has
    // no credential-version check, so tokens issued before this change remain
    // valid. Accepted: this is a self-service credential update, not a
    // compromise-response revocation.
    return { success: true };
  }

  async getProfile(userId: number, activeRole?: Role | null, includeAgent = true) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        phone: true,
        userType: true,
        nickname: true,
        avatarUrl: true,
        createdAt: true,
      },
    });
    if (!user) throw new UnauthorizedException('User not found');
    const session = await this.sessionRoles(user.id, user.userType, includeAgent);
    const role = activeRole === 'agent' && !includeAgent ? userTypeToRole(session.userType) : activeRole;
    return { ...user, ...session, ...(role !== undefined ? { activeRole: role, userType: role ? roleToUserType(role) : 0 } : {}) };
  }

  /**
   * Switch the user's active role (view pointer). The target role must be one
   * the user actually holds. Re-signs the JWT with the updated active role.
   */
  async setActiveRole(userId: number, role: Role, includeAgent = true) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found');

    const { roles } = await this.sessionRoles(userId, user.userType, includeAgent);
    if (!roles.includes(role)) {
      throw new ForbiddenException('当前账号不具备该身份');
    }

    const userType = roleToUserType(role);
    await this.prisma.user.update({
      where: { id: userId },
      data: { userType },
    });

    const token = this.signToken(userId, roles, userType);
    return { token, userType, roles, activeRole: role };
  }

  /** Legacy alias: PUT /auth/user-type takes a numeric userType. */
  async setUserType(userId: number, userType: number) {
    const role = userTypeToRole(userType);
    if (!role) throw new ForbiddenException('无效的身份');
    return this.setActiveRole(userId, role);
  }

  async getUserRoles(id: number) {
    const roles = await this.loadRoles(id);
    return { roles };
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new UnauthorizedException('User not found');

    if (dto.nickname !== undefined) {
      await this.contentSecurity.assertTextSafe(dto.nickname, userId);
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.nickname !== undefined && { nickname: dto.nickname }),
        ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
      },
      select: {
        id: true,
        nickname: true,
        phone: true,
        avatarUrl: true,
        userType: true,
      },
    });

    return updated;
  }

  /**
   * Permanently delete the logged-in user's account (#146).
   *
   * Data policy (see PR body for the full rationale):
   * - Hard delete of the User row. Personally identifying data (phone, openid,
   *   unionid, encrypted idNumber, nickname, avatarUrl and the profiles that
   *   carry them) is genuinely removed. Most tables cascade from User /
   *   PlayerProfile / TeamProfile.
   * - Files: FileRecord and its ImageBackup cascade, but the bytes on disk do
   *   not, so we unlink personal uploads explicitly AFTER the DB delete commits.
   *   Shared business assets (purpose=ad_banner) are left on disk because rows
   *   this user does not own still reference them.
   * - Chat: ConversationState / Message have no FK to User. We delete the
   *   deleting user's ConversationState rows (the first-reply gate is moot once
   *   they are gone) but KEEP Message rows so the other party's history stays
   *   intact; the deleted sender simply no longer resolves to a profile.
   * - AuditLog.operator is SetNull (schema), preserving the audit trail. Its
   *   targetId has no FK, so we redact before/after snapshots targeting this
   *   user's user/player/team rows (they hold realName + encrypted idNumber).
   * - Last active admin is blocked (mirrors AdminService.revokeRole).
   * - Immediate, no cooling-off period. Re-registration with the same WeChat is
   *   a brand-new account because openid/unionid are removed.
   */
  async deleteAccount(userId: number) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found');

    const isAdmin = await this.prisma.userRole.findUnique({
      where: { userId_role: { userId, role: 'admin' } },
    });

    // Only personal uploads are unlinked from disk. Files uploaded for shared
    // business assets (e.g. ad banners) are referenced by rows this user does
    // not own, so removing their bytes would orphan those rows to 404s.
    const SHARED_PURPOSES = ['ad_banner'];
    const files = await this.prisma.fileRecord.findMany({
      where: { userId, OR: [{ purpose: null }, { purpose: { notIn: SHARED_PURPOSES } }] },
      select: { fileUrl: true },
    });

    // Profile ids drive the RESTRICT-guarded cleanup and audit redaction below.
    const player = await this.prisma.playerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    const team = await this.prisma.teamProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    const agent = await this.prisma.agentProfile.findUnique({ where: { userId }, select: { id: true } });

    await this.prisma.$transaction(async (tx) => {
      if (isAdmin) {
        // Count admins backed by an account that can actually log in, so the
        // last usable administrator can't delete themselves.
        const activeAdmins = await tx.userRole.count({
          where: { role: 'admin', user: { isActive: true } },
        });
        if (activeAdmins <= 1) {
          throw new ForbiddenException('不能注销最后一名管理员');
        }
      }

      // Chat has no FK cascade: drop the user's conversation gates, keep the
      // messages so the counterpart's thread survives.
      await tx.conversationState.deleteMany({
        where: {
          OR: [{ initiatorUserId: userId }, { recipientUserId: userId }],
        },
      });

      // AuditLog.targetId has no FK, so profile/user snapshots (which include
      // realName and encrypted idNumber) survive the cascade. Redact the
      // snapshots for logs targeting this user's user/player/team rows so no
      // PII is retained, while keeping the audit event (operator/action/time).
      const auditOr: Prisma.AuditLogWhereInput[] = [
        { targetType: 'user', targetId: userId },
      ];
      if (player?.id !== undefined) {
        auditOr.push({ targetType: 'player', targetId: player.id });
      }
      if (team?.id !== undefined) {
        auditOr.push({ targetType: 'team', targetId: team.id });
      }
      const jobOwners: Prisma.JobWhereInput[] = [];
      if (team) jobOwners.push({ teamId: team.id });
      if (agent) jobOwners.push({ agentId: agent.id });
      const jobs = jobOwners.length
        ? await tx.job.findMany({ where: { OR: jobOwners }, select: { id: true } })
        : [];
      if (agent) {
        auditOr.push({ targetType: 'agent', targetId: agent.id });
        await tx.application.deleteMany({ where: { agentId: agent.id } });
        await tx.job.deleteMany({ where: { agentId: agent.id } });
      }
      await tx.auditLog.updateMany({
        where: { OR: auditOr },
        data: { beforeData: Prisma.DbNull, afterData: Prisma.DbNull },
      });

      // Application / TeamMember / Job reference PlayerProfile / TeamProfile
      // with ON DELETE RESTRICT (Prisma default), so a raw cascade from User
      // through the profiles would be rejected. Clear them explicitly first,
      // in FK-safe order (applications before the jobs they point at).
      const playerId = player?.id;
      const teamId = team?.id;
      if (playerId !== undefined || teamId !== undefined) {
        const appOr: Prisma.ApplicationWhereInput[] = [];
        if (playerId !== undefined) appOr.push({ playerId });
        if (teamId !== undefined) appOr.push({ teamId });
        await tx.application.deleteMany({ where: { OR: appOr } });

        const memberOr: Prisma.TeamMemberWhereInput[] = [];
        if (playerId !== undefined) memberOr.push({ playerId });
        if (teamId !== undefined) memberOr.push({ teamId });
        await tx.teamMember.deleteMany({ where: { OR: memberOr } });

        if (teamId !== undefined) await tx.job.deleteMany({ where: { teamId } });
      }
      if (jobs.length) await tx.profileReview.updateMany({
        where: { kind: 'job', profileId: { in: jobs.map(({ id }) => id) }, outcome: null },
        data: { outcome: 'cancel', resolvedAt: new Date() },
      });

      // Cascades: PlayerProfile/TeamProfile/PlayerDraft/UserRole/
      // UserRoleRelation/AdminPermission/FileRecord(+ImageBackup)/Favorite/
      // CompetitionSuggestion, and (via profiles) careers, positions, tactical
      // roles. AuditLog.operatorId is set to NULL. granted_by on other users'
      // roles is set to NULL. Match home/away team refs are set to NULL.
      await tx.user.delete({ where: { id: userId } });
    });

    // DB delete succeeded; now remove the physical files. Best-effort: a
    // missing/locked file must not resurrect the account.
    for (const { fileUrl } of files) {
      if (!fileUrl.startsWith('/uploads/')) continue;
      const relative = fileUrl.replace(/^\/uploads\//, '');
      const diskPath = path.join(this.uploadDir, relative);
      try {
        if (fs.existsSync(diskPath)) fs.unlinkSync(diskPath);
      } catch (error) {
        this.logger.warn(
          `Failed to unlink file ${diskPath} for deleted user ${userId}: ${String(error)}`,
        );
      }
    }

    this.logger.warn(`User ${userId} account deleted`);
    return { success: true };
  }
}
