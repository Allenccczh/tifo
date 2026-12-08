import { IsIn } from 'class-validator';

export class RespondDto {
  @IsIn(['accept', 'reject'])
  action!: 'accept' | 'reject';
}
