import { IsIn, IsInt, Min } from 'class-validator';

export const FAVORITE_TARGET_TYPES = ['job', 'player', 'team'] as const;
export type FavoriteTargetType = (typeof FAVORITE_TARGET_TYPES)[number];

export class SaveFavoriteDto {
  @IsIn(FAVORITE_TARGET_TYPES)
  targetType!: FavoriteTargetType;

  @IsInt()
  @Min(1)
  targetId!: number;
}
