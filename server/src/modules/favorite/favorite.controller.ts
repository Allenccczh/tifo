import { BadRequestException, Body, Controller, Delete, Get, Headers, Param, ParseIntPipe, Post } from '@nestjs/common';
import { AGENT_CLIENT_HEADER } from '../../common/roles';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { FavoriteService } from './favorite.service';
import { FAVORITE_TARGET_TYPES, FavoriteTargetType, SaveFavoriteDto } from './dto/save-favorite.dto';

function parseTargetType(value: string): FavoriteTargetType {
  if ((FAVORITE_TARGET_TYPES as readonly string[]).includes(value)) {
    return value as FavoriteTargetType;
  }
  throw new BadRequestException('Invalid favorite target type');
}

@Controller('favorites')
export class FavoriteController {
  constructor(private readonly service: FavoriteService) {}

  @Get('mine')
  listMine(@CurrentUser() user: { id: number }, @Headers(AGENT_CLIENT_HEADER) supported?: string) {
    return this.service.listMine(user.id, supported === '1');
  }

  @Post()
  save(@CurrentUser() user: { id: number }, @Body() dto: SaveFavoriteDto) {
    return this.service.save(user.id, dto);
  }

  @Get(':targetType/:targetId')
  status(
    @CurrentUser() user: { id: number },
    @Param('targetType') targetType: string,
    @Param('targetId', ParseIntPipe) targetId: number,
  ) {
    return this.service.status(user.id, parseTargetType(targetType), targetId);
  }

  @Delete(':targetType/:targetId')
  remove(
    @CurrentUser() user: { id: number },
    @Param('targetType') targetType: string,
    @Param('targetId', ParseIntPipe) targetId: number,
  ) {
    return this.service.remove(user.id, parseTargetType(targetType), targetId);
  }
}
