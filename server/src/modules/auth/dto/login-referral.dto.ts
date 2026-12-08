import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class LoginReferralDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(0xffffffff)
  referrerId?: number;
}
