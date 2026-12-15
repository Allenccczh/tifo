import { Body, Controller, Get, Post, Put, Query, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import type { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { challenge, eventFields } from './callback';
import { OfficialAccount } from './official-account';
import { SettingsService } from './settings.service';
import { FollowersService } from './followers.service';
import { DeliveryService } from './delivery.service';

class RefreshDto {
  @IsOptional() @IsString() @MaxLength(256) code?: string;
}

class UpdateDto extends RefreshDto {
  // Avoid implicit conversion of "false" into true by the global validation pipe.
  @IsBoolean() enabled: unknown;
}

@Controller('review-notifications')
export class NotificationController {
  constructor(private settings: SettingsService) {}

  @Get()
  status(@CurrentUser() user: { id: number }) {
    return this.settings.status(user.id);
  }

  @Put()
  update(@CurrentUser() user: { id: number }, @Body() body: UpdateDto) {
    return this.settings.update(user.id, body.enabled === true, body.code);
  }

  @Post('refresh')
  refresh(@CurrentUser() user: { id: number }, @Body() body: RefreshDto) {
    return this.settings.refresh(user.id, body.code);
  }
}

@Public()
@SkipThrottle({ global: true })
@Controller('wechat/official/callback')
export class CallbackController {
  constructor(private oa: OfficialAccount, private followers: FollowersService, private delivery: DeliveryService) {}

  @Get()
  handshake(@Query() query: Record<string, string>, @Res() res: Response) {
    try {
      res.type('text/plain').send(challenge(this.oa, query));
    } catch {
      res.sendStatus(403);
    }
  }

  @Post()
  async receive(@Query() query: Record<string, string>, @Body() body: string, @Res() res: Response) {
    let event: Record<string, string>;
    try {
      event = eventFields(this.oa, query, body);
    } catch {
      res.sendStatus(403);
      return;
    }
    const { FromUserName, Event, CreateTime, MsgID, Status } = event;
    try {
      if (event.MsgType === 'event') {
        if (Event === 'subscribe' || Event === 'unsubscribe') {
          await this.followers.event(FromUserName, Event === 'subscribe', new Date(Number(CreateTime) * 1000));
        } else if (Event === 'TEMPLATESENDJOBFINISH' && MsgID && Status) {
          await this.delivery.receipt(FromUserName, MsgID, Status);
        }
      }
      res.status(200).type('text/plain').send('success');
    } catch {
      res.sendStatus(503);
    }
  }
}
