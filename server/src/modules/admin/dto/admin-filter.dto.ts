import { IsOptional, IsInt, Min } from 'class-validator';

export class AdminFilterDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @IsInt()
  @Min(1)
  pageSize?: number = 20;

  @IsOptional()
  @IsInt()
  auditStatus?: number;
}
