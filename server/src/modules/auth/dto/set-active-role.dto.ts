import { IsIn, IsString } from 'class-validator';
import { Role } from '../../../common/roles';

export class SetActiveRoleDto {
  @IsString()
  @IsIn(['player', 'team', 'agent', 'admin'])
  role: Role;
}
