import { Controller, Get } from '@nestjs/common';
import { DictService } from './dict.service';
import { Public } from '../../common/decorators/public.decorator';

@Public()
@Controller('dict')
export class DictController {
  constructor(private dictService: DictService) {}

  @Get('positions')
  getPositions() {
    return this.dictService.getPositions();
  }

  @Get('tactical-roles')
  getTacticalRoles() {
    return this.dictService.getTacticalRoles();
  }

  @Get('competitions')
  getCompetitions() {
    return this.dictService.getCompetitions();
  }

  @Get('role-categories')
  getRoleCategories() {
    return this.dictService.getRoleCategories();
  }
}
