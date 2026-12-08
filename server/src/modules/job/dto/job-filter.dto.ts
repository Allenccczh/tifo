import { IsArray, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { RegionFilters, type BrowseRegion } from '../../../common/utils/browse-region';

export class JobFilterDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number = 20;

  @IsOptional()
  @IsString()
  keyword?: string;

  @IsOptional()
  @IsString()
  province?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @RegionFilters()
  regions?: BrowseRegion[];

  @IsOptional()
  @IsString()
  salaryUnit?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  salaryMin?: number;

  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  positionIds?: number[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  teamId?: number;
}
