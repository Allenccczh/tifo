import { IsIn, IsInt } from 'class-validator';

export class SetUserTypeDto {
  @IsInt()
  @IsIn([1, 2])
  userType: number;
}
