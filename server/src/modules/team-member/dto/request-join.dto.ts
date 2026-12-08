import { IsInt, IsPositive } from 'class-validator';

export class RequestJoinDto {
  @IsInt()
  @IsPositive()
  teamId: number;
}
