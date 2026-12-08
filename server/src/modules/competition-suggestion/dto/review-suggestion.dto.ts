import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export const COMPETITION_TYPES = ['league', 'cup'] as const;
export const COMPETITION_LEVELS = [
  'national',
  'provincial',
  'city',
  'district',
  'township',
  'brand',
] as const;

export type ApproveMode = 'merge' | 'create';

/**
 * Approve a suggestion either by merging it into an existing Competition
 * (`mode = 'merge'`, needs `competitionId`) or by creating a new Competition
 * dictionary entry (`mode = 'create'`, needs `type` + `level`).
 */
export class ApproveSuggestionDto {
  @IsIn(['merge', 'create'])
  mode!: ApproveMode;

  // --- merge ---
  @IsOptional()
  @IsInt()
  @Min(1)
  competitionId?: number;

  // --- create ---
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsIn(COMPETITION_TYPES)
  type?: string;

  @IsOptional()
  @IsIn(COMPETITION_LEVELS)
  level?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  parentId?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  reviewNote?: string;
}

export class RejectSuggestionDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  reviewNote?: string;
}
