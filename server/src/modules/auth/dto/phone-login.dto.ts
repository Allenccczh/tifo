import { IsNotEmpty, IsString, MinLength, Matches } from 'class-validator';
import { LoginReferralDto } from './login-referral.dto';

export class PhoneLoginDto extends LoginReferralDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^1\d{10}$/, { message: '请输入正确的手机号' })
  phone: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6, { message: '密码至少6位' })
  password: string;
}
