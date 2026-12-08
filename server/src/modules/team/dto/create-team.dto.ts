import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  ArrayMaxSize,
  IsBoolean,
  IsInt,
  MaxLength,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateTeamDto {
  @IsString()
  @IsNotEmpty()
  teamName: string;

  @IsOptional()
  @IsString()
  teamShortName?: string;

  @IsOptional()
  @IsArray()
  formerNames?: string[];

  @IsOptional()
  @IsString()
  logoUrl?: string;

  @IsOptional()
  @IsInt()
  @Min(1900)
  foundedYear?: number;

  @IsOptional()
  @IsString()
  homeStadium?: string;

  @IsOptional()
  @IsString()
  locationProvince?: string;

  @IsOptional()
  @IsString()
  locationCity?: string;

  @IsOptional()
  @IsString()
  locationDistrict?: string;

  @IsOptional()
  @IsString()
  locationStreet?: string;

  @IsOptional()
  @IsArray()
  registrationTypes?: string[];

  @IsOptional()
  @IsBoolean()
  hasBusinessEntity?: boolean;

  @IsOptional()
  @IsString()
  businessLicenseUrl?: string;

  @IsOptional()
  @IsArray()
  competitions?: any[];

  @IsOptional()
  @IsString()
  customCompetition?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  competitionLocationProvince?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  competitionLocationCity?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  competitionName?: string | null;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @Transform(({ value }) => typeof value === 'string' ? value.trim() || null : value)
  @IsString()
  @MaxLength(64)
  wechatId?: string | null;

  @IsOptional()
  @IsString()
  socialQrUrl?: string;

  @IsOptional()
  @IsArray()
  galleryUrls?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(3)
  @IsString({ each: true })
  trophyWallUrls?: string[];
}
