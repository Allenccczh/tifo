import { IsOptional, IsString, IsInt, IsBoolean, IsIn } from 'class-validator';

export class EditUserDto {
  @IsOptional()
  @IsString()
  nickname?: string;

  @IsOptional()
  @IsInt()
  @IsIn([0, 1, 2, 9])
  userType?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

}
