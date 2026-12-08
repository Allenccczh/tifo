import { IsDateString, IsIn, IsOptional, IsString } from 'class-validator';

export type AuditAction = 'approve' | 'reject' | 'takedown' | 'report_reject';

export class AuditActionDto {
  @IsString()
  @IsIn(['approve', 'reject', 'takedown', 'report_reject'])
  action: AuditAction;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class AuditAgentDto extends AuditActionDto {
  @IsDateString()
  updatedAt: string;
}
