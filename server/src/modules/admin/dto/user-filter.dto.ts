import { IsOptional, IsInt, IsString, IsIn, Min } from 'class-validator';

export class UserFilterDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @IsInt()
  @Min(1)
  pageSize?: number = 20;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  nickname?: string;

  @IsOptional()
  @IsInt()
  userType?: number;

  @IsOptional()
  @IsString()
  @IsIn(['player', 'team', 'agent', 'admin'])
  role?: string;
}
