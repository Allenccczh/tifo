import { IsInt, Min, Max, IsObject } from 'class-validator';

export class SaveDraftDto {
  @IsInt()
  @Min(0)
  @Max(4)
  step: number;

  @IsObject()
  data: Record<string, any>;
}
