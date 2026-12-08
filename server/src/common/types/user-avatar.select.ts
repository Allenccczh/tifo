import type { Prisma } from '@prisma/client';

export const USER_AVATAR_SELECT = {
  id: true,
  nickname: true,
  avatarUrl: true,
} satisfies Prisma.UserSelect;
