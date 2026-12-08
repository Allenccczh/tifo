import { Transform } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { toBooleanValue, toNumberArray, toStringArray } from '../../../common/utils/query-transform';

export class TeamFilterDto {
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
  province?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  registrationType?: string;

  @IsOptional()
  @Transform(({ value }) => toStringArray(value))
  @IsArray()
  registrationTypes?: string[];

  @IsOptional()
  @Transform(({ value }) => toBooleanValue(value))
  @IsBoolean()
  hasBusinessEntity?: boolean;

  @IsOptional()
  @IsString()
  competition?: string;

  @IsOptional()
  @Transform(({ value }) => toNumberArray(value))
  @IsArray()
  competitions?: number[];

  @IsOptional()
  @IsString()
  keyword?: string;
}
