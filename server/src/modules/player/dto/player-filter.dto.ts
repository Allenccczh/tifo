import { Transform } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { RegionFilters, type BrowseRegion } from '../../../common/utils/browse-region';
import { toNumberArray, toStringArray } from '../../../common/utils/query-transform';

export class PlayerFilterDto {
  @RegionFilters()
  regions?: BrowseRegion[];

  @RegionFilters()
  hukouRegions?: BrowseRegion[];

  @RegionFilters()
  residenceRegions?: BrowseRegion[];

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
  @IsIn(['hukou', 'residence'])
  regionType?: 'hukou' | 'residence';

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsInt()
  positionId?: number;

  @IsOptional()
  @Transform(({ value }) => toNumberArray(value))
  @IsArray()
  positionIds?: number[];

  @IsOptional()
  @IsString()
  matchType?: string;

  @IsOptional()
  @Transform(({ value }) => toStringArray(value))
  @IsArray()
  matchTypes?: string[];

  @IsOptional()
  @IsString()
  careerStatus?: string;

  @IsOptional()
  @IsString()
  availabilityType?: string;

  @IsOptional()
  @Transform(({ value }) => toStringArray(value))
  @IsArray()
  availabilityTypes?: string[];

  @IsOptional()
  @IsString()
  keyword?: string;
}
