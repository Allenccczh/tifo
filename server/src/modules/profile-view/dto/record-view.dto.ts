import { IsIn, IsInt, Min } from 'class-validator';

export class RecordViewDto {
  @IsInt()
  @Min(1)
  targetId!: number;

  @IsIn(['player', 'team'])
  targetType!: 'player' | 'team';
}
