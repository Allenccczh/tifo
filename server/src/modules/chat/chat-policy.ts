import { HttpException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

export function roleIsolationEnabled(config?: ConfigService): boolean {
  return config?.get<string>('CHAT_ROLE_ISOLATION_ENABLED') === 'true';
}

export function requireLegacyChat(config?: ConfigService): void {
  if (roleIsolationEnabled(config)) {
    throw new HttpException('请更新小程序后使用聊天', 426);
  }
}
