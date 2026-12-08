import { IsIn, IsInt, IsOptional, Min } from 'class-validator';

export class InviteDto {
  @IsInt()
  @Min(1)
  teamId!: number;

  @IsInt()
  @Min(1)
  playerId!: number;

  @IsOptional()
  @IsIn(['admin', 'member'])
  role?: 'admin' | 'member';
}
