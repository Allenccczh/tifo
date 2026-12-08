import { Equals, IsString, Length, Matches } from 'class-validator';

export class VerifyPlayerIdentityDto {
  @IsString()
  @Length(2, 50)
  realName!: string;

  @IsString()
  @Matches(/^\d{17}[\dXx]$/)
  idNumber!: string;

  @Equals(true)
  consent!: true;
}
