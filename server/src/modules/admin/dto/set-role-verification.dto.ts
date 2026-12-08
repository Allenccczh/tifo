import { IsBoolean } from 'class-validator';
import { Transform } from 'class-transformer';

export class SetRoleVerificationDto {
  @IsBoolean()
  @Transform(({ obj, key }) => obj[key])
  isVerified!: boolean;
}
