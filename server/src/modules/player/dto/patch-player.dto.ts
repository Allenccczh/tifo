import {
  IsString,
  IsOptional,
  IsInt,
  IsArray,
  IsBoolean,
  IsDateString,
  ValidateNested,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CreateCareerDto } from './create-player.dto';

export class PatchPlayerDto {
  @IsOptional() @IsString() realName?: string;
  @IsOptional() @IsString() nationality?: string;
  @IsOptional() @IsString() idNumber?: string;
  @IsOptional() @IsInt() gender?: number;
  @IsOptional() @IsDateString() birthDate?: string;
  @IsOptional() @IsInt() @Min(1) height?: number;
  @IsOptional() @IsInt() @Min(1) weight?: number;
  @IsOptional() @IsString() preferredFoot?: string;
  @IsOptional() @IsString() hukouProvince?: string;
  @IsOptional() @IsString() hukouCity?: string;
  @IsOptional() @IsString() hukouDistrict?: string;
  @IsOptional() @IsString() hukouStreet?: string;
  @IsOptional() currentLocations?: any;
  @IsOptional() @IsString() educationStatus?: string;
  @IsOptional() @IsString() educationDetail?: string;
  @IsOptional() @IsString() socialInsurance?: string;
  @IsOptional() @IsString() insuranceLocation?: string;
  @IsOptional() propertyLocations?: any;
  @IsOptional() @IsArray() matchTypes?: string[];
  @IsOptional() @IsString() careerStatus?: string;
  @IsOptional() @IsDateString() lastContractEnd?: string;
  @IsOptional() @IsString() contractProofUrl?: string;
  @IsOptional() @IsBoolean() playedLastYear?: boolean;
  @IsOptional() @IsString() latestTeam?: string;
  @IsOptional() @IsString() residenceLocation?: string;
  @IsOptional() @IsString() residenceProvince?: string;
  @IsOptional() @IsString() residenceCity?: string;
  @IsOptional() nationalTeamExp?: any;
  @IsOptional() proLeagues?: any;
  @IsOptional() @IsArray() @IsString({ each: true }) proHighlights?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) amateurHighlights?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) campusHighlights?: string[];
  @IsOptional() availabilityTypes?: any;
  @IsOptional() @IsString() socialQrUrl?: string;
  @IsOptional() @IsString() posterPhotoUrl?: string;
  @IsOptional() @IsArray() positionIds?: number[];
  @IsOptional() @IsArray() tacticalRoleIds?: number[];
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => CreateCareerDto) careers?: CreateCareerDto[];
}
