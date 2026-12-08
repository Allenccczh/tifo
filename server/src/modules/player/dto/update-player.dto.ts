import { OmitType } from '@nestjs/mapped-types';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { CreatePlayerDto } from './create-player.dto';

export class UpdatePlayerDto extends OmitType(CreatePlayerDto, ['realName', 'idNumber'] as const) {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  realName?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  idNumber?: string;
}
