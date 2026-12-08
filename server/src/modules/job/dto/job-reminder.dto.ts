import { PickType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import { IsDefined, IsIn, IsOptional, IsString, Matches, MaxLength, ValidateNested } from 'class-validator';
import { JobFilterDto } from './job-filter.dto';

export class JobReminderFiltersDto extends PickType(JobFilterDto, [
  'province', 'city', 'positionIds', 'salaryUnit', 'salaryMin', 'keyword',
] as const) {}

export class JobReminderDecisionDto {
  @Matches(/^[a-z0-9-]{16,64}$/)
  attemptId: string;

  @Matches(/^[\w-]{1,64}$/)
  templateId: string;

  @IsIn(['accept', 'reject'])
  decision: 'accept' | 'reject';

  @IsDefined()
  @ValidateNested()
  @Type(() => JobReminderFiltersDto)
  filters: JobReminderFiltersDto;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  code?: string;
}
