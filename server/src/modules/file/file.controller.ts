import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Res,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import type { Role } from '../../common/roles';
import { FileService } from './file.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('files')
export class FileController {
  constructor(private fileService: FileService) {}

  @Get('agent-proofs/:id')
  async getAgentProof(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: { id: number; roles: Role[] },
    @Res() response: Response,
  ) {
    const { mimeType, data } = await this.fileService.getAgentProof(id, user.id, user.roles.includes('admin'));
    response.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }).type(mimeType).send(Buffer.from(data));
  }

  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { storage: undefined }))
  uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: { id: number },
    @Body('purpose') bodyPurpose?: string,
    @Query('purpose') purpose?: string,
  ) {
    return this.fileService.uploadFile(file, user.id, purpose ?? bodyPurpose);
  }
}
