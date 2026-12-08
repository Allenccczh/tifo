import { IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

export class SaveAdBannerDto {
  @IsString()
  @MaxLength(500)
  imageUrl!: string;

  @IsIn(['none', 'external', 'job', 'team', 'page'])
  linkType!: 'none' | 'external' | 'job' | 'team' | 'page';

  @IsString()
  @MaxLength(500)
  linkValue!: string;

  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsDateString()
  startAt?: string;

  @IsOptional()
  @IsDateString()
  endAt?: string;
}
