import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { LoginReferralDto } from './login-referral.dto';

export class WechatLoginDto extends LoginReferralDto {
  @IsString()
  @IsNotEmpty()
  code: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  phoneCode?: string;

  /** @deprecated Legacy compatibility; remove after the phoneCode rollout. */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  encryptedData?: string;

  /** @deprecated Legacy compatibility; remove after the phoneCode rollout. */
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  iv?: string;
}
