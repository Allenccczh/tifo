import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class DecideApplicationDto {
  @IsIn(['accept', 'reject'])
  action!: 'accept' | 'reject';

  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
