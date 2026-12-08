import { IsBoolean } from 'class-validator';

export class UpdateViewSettingsDto {
  @IsBoolean()
  incognito!: boolean;
}
