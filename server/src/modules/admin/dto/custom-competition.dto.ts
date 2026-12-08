import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

const COMPETITION_TYPES = ['league', 'cup'];
const COMPETITION_LEVELS = [
  'national',
  'provincial',
  'city',
  'district',
  'township',
  'brand',
];

/** Rename (or clear) the free-text custom competition for every team that uses `source`. */
export class EditCustomCompetitionDto {
  @IsString()
  @IsNotEmpty()
  source: string;

  /** New text. Empty string clears the field (sets it to null). */
  @IsString()
  @MaxLength(100)
  value: string;
}

/** Merge a custom competition value into an existing official Competition entry. */
export class MergeCustomCompetitionDto {
  @IsString()
  @IsNotEmpty()
  source: string;

  @IsInt()
  @Min(1)
  competitionId: number;
}

/** Promote a custom competition value to a new official Competition entry, then merge. */
export class PromoteCustomCompetitionDto {
  @IsString()
  @IsNotEmpty()
  source: string;

  /** Official name; defaults to `source` when omitted. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsString()
  @IsIn(COMPETITION_TYPES)
  type: string;

  @IsString()
  @IsIn(COMPETITION_LEVELS)
  level: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
