import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const REFERRAL_REWARD_LINK_STATUSES = ['available', 'assigned'] as const;
export type ReferralRewardLinkStatus = (typeof REFERRAL_REWARD_LINK_STATUSES)[number];

export class ListReferralRewardLinksDto {
  @IsOptional()
  @IsIn(['all', ...REFERRAL_REWARD_LINK_STATUSES])
  status?: 'all' | ReferralRewardLinkStatus;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  keyword?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;
}

export class BatchCreateReferralRewardLinksDto {
  @IsArray()
  @ArrayMinSize(1, { message: '请至少提供一条奖励链接' })
  @ArrayMaxSize(500, { message: '单次最多批量添加 500 条奖励链接' })
  @IsString({ each: true })
  urls!: string[];

  @IsOptional()
  @IsString()
  @MaxLength(100, { message: '批次备注最多 100 个字符' })
  note?: string;
}
