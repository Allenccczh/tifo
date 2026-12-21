import {
  IsObject,
  IsNotEmpty,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateJobDto {
  @IsOptional()
  @IsObject()
  recruitment?: Record<string, any>;

  @IsOptional()
  @IsInt()
  @Min(1)
  teamId?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  title!: string;

  @IsArray()
  @Min(1, { each: true })
  @IsInt({ each: true })
  positions!: number[];

  @IsInt()
  @Min(0)
  @Max(255)
  headcount!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  salaryMin?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  salaryMax?: number;

  @IsOptional()
  @IsString()
  salaryUnit?: string;

  @IsOptional()
  @IsString()
  locationProvince?: string;

  @IsOptional()
  @IsString()
  locationCity?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  requirements?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsInt()
  matchId?: number;

  @IsOptional()
  @IsDateString()
  deadline?: string;

  @IsOptional()
  @IsIn(['draft', 'published'])
  status?: 'draft' | 'published';
}
