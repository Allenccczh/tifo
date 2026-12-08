import {
  IsString,
  IsNotEmpty,
  IsInt,
  IsOptional,
  IsArray,
  IsBoolean,
  IsDateString,
  ValidateNested,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCareerDto {
  @IsString()
  @IsNotEmpty()
  category: string;

  @IsString()
  @IsNotEmpty()
  teamName: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  appearances?: number;

  @IsOptional()
  @IsString()
  honors?: string;
}

export class CreatePlayerDto {
  @IsString()
  @IsNotEmpty()
  realName: string;

  @IsString()
  @IsNotEmpty()
  nationality: string;

  @IsString()
  @IsNotEmpty()
  idNumber: string;

  @IsInt()
  gender: number;

  @IsDateString()
  birthDate: string;

  @IsInt()
  @Min(1)
  height: number;

  @IsInt()
  @Min(1)
  weight: number;

  @IsString()
  @IsNotEmpty()
  preferredFoot: string;

  @IsString()
  @IsNotEmpty()
  hukouProvince: string;

  @IsOptional()
  @IsString()
  hukouCity?: string;

  @IsOptional()
  @IsString()
  hukouDistrict?: string;

  @IsOptional()
  @IsString()
  hukouStreet?: string;

  @IsOptional()
  currentLocations?: any;

  @IsOptional()
  @IsString()
  educationStatus?: string;

  @IsOptional()
  @IsString()
  educationDetail?: string;

  @IsOptional()
  @IsString()
  socialInsurance?: string;

  @IsOptional()
  @IsString()
  insuranceLocation?: string;

  @IsOptional()
  propertyLocations?: any;

  @IsArray()
  matchTypes: string[];

  @IsOptional()
  @IsString()
  careerStatus?: string;

  @IsOptional()
  @IsDateString()
  lastContractEnd?: string;

  @IsOptional()
  @IsString()
  contractProofUrl?: string;

  @IsOptional()
  @IsBoolean()
  playedLastYear?: boolean;

  @IsOptional()
  @IsString()
  latestTeam?: string;

  @IsOptional()
  @IsString()
  residenceLocation?: string;

  @IsOptional() @IsString() residenceProvince?: string;
  @IsOptional() @IsString() residenceCity?: string;

  @IsOptional()
  nationalTeamExp?: any;

  @IsOptional()
  proLeagues?: any;

  @IsOptional()
  @IsArray() @IsString({ each: true })
  proHighlights?: string[];

  @IsOptional()
  @IsArray() @IsString({ each: true })
  amateurHighlights?: string[];

  @IsOptional()
  @IsArray() @IsString({ each: true })
  campusHighlights?: string[];

  @IsOptional()
  availabilityTypes?: any;

  @IsOptional()
  @IsString()
  socialQrUrl?: string;

  @IsOptional()
  @IsString()
  posterPhotoUrl?: string;

  @IsArray()
  positionIds: number[];

  @IsOptional()
  @IsArray()
  tacticalRoleIds?: number[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateCareerDto)
  careers?: CreateCareerDto[];
}
