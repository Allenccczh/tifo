import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const AGENT_SUBJECTS = ['individual', 'company'] as const;
export type AgentSubject = (typeof AGENT_SUBJECTS)[number];

export class AgentQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize = 20;
  @IsOptional() @IsString() keyword?: string;
  @IsOptional() @IsString() province?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsIn(AGENT_SUBJECTS) subjectType?: AgentSubject;
}

export class SubmitAgentDto {
  @IsIn(AGENT_SUBJECTS) subjectType: AgentSubject;
  @IsString() @MaxLength(100) name: string;
  @IsOptional() @IsString() @MaxLength(50) nationality?: string;
  @IsOptional() @IsIn([1, 2]) gender?: number;
  @IsOptional() @IsInt() @Min(1900) @Max(9999) foundedYear?: number;
  @IsString() @MaxLength(30) locationProvince: string;
  @IsString() @MaxLength(30) locationCity: string;
  @IsArray() @IsString({ each: true }) @MaxLength(100, { each: true }) resources: string[];
  @IsOptional() @IsString() @MaxLength(200) description?: string;
  @IsOptional() @IsString() @MaxLength(500) socialQrUrl?: string;
  @IsArray() @ArrayMaxSize(9) @IsString({ each: true }) @MaxLength(500, { each: true }) galleryUrls: string[];
  @IsOptional() @IsInt() @Min(1) proofFileId?: number;
}
