import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { digest, Follower, OfficialAccount } from './official-account';

@Injectable()
export class FollowersService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(FollowersService.name);
  private timer?: NodeJS.Timeout;
  private stopped = false;

  constructor(private db: PrismaService, private oa: OfficialAccount) {}

  onModuleInit() {
    if (this.oa.enabled) void this.reconcile();
  }

  onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  private async reconcile() {
    let delay = 6 * 3600_000;
    try {
      await this.oa.verifyTemplates();
      await this.sync();
    } catch {
      this.log.warn('服务号模板核验或关注列表同步失败，将于五分钟后重试');
      delay = 300_000;
    }
    if (!this.stopped) this.timer = setTimeout(() => void this.reconcile(), delay);
  }

  async sync() {
    const started = new Date();
    let cursor = '';
    while (!this.stopped) {
      const page = await this.oa.followers(cursor);
      const ids = page.data?.openid ?? [];
      if (ids.length !== page.count) throw new Error('Invalid follower page');
      for (let i = 0; i < ids.length; i += 100) {
        if (this.stopped) return;
        const group = ids.slice(i, i + 100);
        const users = await this.oa.batch(group);
        if (users.length !== group.length || users.some((u, j) => u.openid !== group[j])) {
          throw new Error('Invalid follower batch');
        }
        for (const user of users) await this.record(user, started);
      }
      if (!page.next_openid || !ids.length) break;
      if (page.next_openid === cursor) throw new Error('Repeated follower cursor');
      cursor = page.next_openid;
    }
    // Only a complete scan can invalidate absent followers. Preserve newer callbacks.
    if (!this.stopped) await this.db.wechatOfficialFollower.updateMany({
      where: { appId: this.oa.appId, openid: { not: null }, updatedAt: { lt: started } },
      data: { openid: null, unionid: null, followedAt: null, eventAt: started },
    });
  }

  async record(user: Follower, observed: Date, event?: Date) {
    const appId = this.oa.appId;
    const key = digest(appId, user.openid);
    const followedAt = user.subscribe === 1 && user.subscribe_time ? new Date(user.subscribe_time * 1000) : null;
    // An API snapshot supersedes older events, even when subscribe_time precedes
    // the subscribe callback. A callback committed during the request wins.
    const eventAt = event ?? new Date(Math.floor(observed.getTime() / 1000) * 1000);
    const data = {
      appId, eventAt, followedAt, openid: followedAt ? user.openid : null,
      unionid: followedAt && user.unionid ? user.unionid : null,
    };
    // Keep a watermark for duplicate, delayed events and in-flight list requests.
    const table = this.db.wechatOfficialFollower;
    const inserted = await table.createMany({ data: [{ key, ...data }], skipDuplicates: true });
    if (!inserted.count) await table.updateMany({
      where: event
        ? { key, OR: [{ eventAt: { lt: eventAt } }, { eventAt, ...(followedAt && { openid: { not: null } }) }] }
        : { key, updatedAt: { lte: observed } },
      data,
    });
  }

  async event(openid: string, subscribed: boolean, at: Date) {
    const user = subscribed ? await this.oa.follower(openid) : { openid, subscribe: 0 };
    if (subscribed && (!user.subscribe || !user.subscribe_time)) throw new Error('Subscription not yet visible');
    await this.record(user, new Date(), at);
  }

  find(db: Prisma.TransactionClient, unionid: string) {
    return db.wechatOfficialFollower.findUnique({
      where: { appId_unionid: { appId: this.oa.appId, unionid } },
    });
  }

  async verify(openid: string, unionid: string) {
    const observed = new Date();
    const live = await this.oa.follower(openid);
    await this.record(live, observed);
    return live.subscribe === 1 && !!live.subscribe_time && live.unionid === unionid;
  }
}
