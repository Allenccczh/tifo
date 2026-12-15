import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WechatService } from '../auth/wechat.service';
import { OfficialAccount } from './official-account';
import { FollowersService } from './followers.service';

@Injectable()
export class SettingsService {
  constructor(
    private db: PrismaService, private oa: OfficialAccount,
    private wechat: WechatService, private followers: FollowersService,
  ) {}

  private account(userId: number) {
    return this.db.user.findFirstOrThrow({
      where: { id: userId, isActive: true },
      select: { openid: true, unionid: true, reviewNotification: true },
    });
  }

  async status(userId: number, refresh = false) {
    const available = this.oa.allows(userId);
    const user = await this.account(userId);
    const { unionid } = user;
    const enabled = this.oa.consented(user.reviewNotification, user);
    const follower = available && unionid ? await this.followers.find(this.db, unionid) : null;
    let following = !!(follower?.openid && follower.unionid === unionid);
    if (refresh && follower?.openid && unionid) {
      following = await this.followers.verify(follower.openid, unionid);
    }
    return { available, enabled, following, verified: !!unionid, name: available ? this.oa.name : '' };
  }

  private async verifyIdentity(userId: number, code?: string) {
    if (!this.oa.allows(userId)) throw new ServiceUnavailableException('审核提醒暂未开放');
    if (!code) throw new BadRequestException('请在微信小程序中开启提醒');
    const user = await this.account(userId);
    const { openid, unionid } = await this.wechat.code2session(code);
    if (!openid || !unionid || openid !== user.openid || (user.unionid && user.unionid !== unionid)) {
      throw new BadRequestException('暂时无法核验微信身份，请使用当前账号重新微信登录');
    }
    if (!user.unionid) {
      const result = await this.db.user.updateMany({
        where: { id: userId, openid, unionid: null, isActive: true }, data: { unionid },
      }).catch(() => null);
      if (!result?.count) throw new BadRequestException('无法关联微信身份，请重新登录');
    }
    return this.oa.identityKey(openid, unionid);
  }

  async update(userId: number, enabled: boolean, code?: string) {
    if (!enabled) {
      await this.db.reviewNotificationSetting.updateMany({ where: { userId }, data: { enabled: false } });
    } else {
      const identityKey = await this.verifyIdentity(userId, code);
      await this.oa.verifyTemplates().catch(() => { throw new ServiceUnavailableException('审核提醒暂不可用'); });
      const status = await this.status(userId, true);
      const data = { enabled, appId: this.oa.appId, identityKey, consentedAt: new Date() };
      await this.db.reviewNotificationSetting.upsert({ where: { userId }, create: { userId, ...data }, update: data });
      return { ...status, enabled: true };
    }
    return this.status(userId);
  }

  async refresh(userId: number, code?: string) {
    if (code) await this.verifyIdentity(userId, code);
    return this.status(userId, true);
  }
}
