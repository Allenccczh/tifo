import { IsIn, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class CreateApplicationDto {
  @IsInt()
  @Min(1)
  teamId!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  jobId?: number;

  @IsIn(['status_image', 'profile_link'])
  resumeType!: 'status_image' | 'profile_link';

  @IsOptional()
  @IsString()
  conversationId?: string;
}
