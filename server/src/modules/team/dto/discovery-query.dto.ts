import { Transform } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { toStringArray } from '../../../common/utils/query-transform';
import { RegionFilters, type BrowseRegion } from '../../../common/utils/browse-region';
import { AGENT_SUBJECTS, type AgentSubject } from '../../agent/agent.dto';

export class DiscoveryQueryDto {
  @IsOptional() @IsString() keyword?: string;
  @IsOptional() @IsString() province?: string;
  @IsOptional() @IsString() city?: string;
  @RegionFilters() regions?: BrowseRegion[];

  @IsOptional() @Transform(({ value }) => toStringArray(value))
  @IsArray() @IsString({ each: true })
  registrationTypes?: string[];

  @IsOptional() @Transform(({ value }) => toStringArray(value))
  @IsArray() @IsIn(AGENT_SUBJECTS, { each: true })
  agentSubjectTypes?: AgentSubject[];

  @IsOptional() @IsInt() @Min(1) @Max(100) pageSize?: number;
  @IsOptional() @IsString() cursor?: string;
}
