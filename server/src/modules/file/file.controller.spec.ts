import { FileController } from './file.controller';
import { FileService } from './file.service';

describe('FileController', () => {
  const uploadFile = jest.fn();
  const controller = new FileController({ uploadFile } as unknown as FileService);
  const file = {} as Express.Multer.File;
  const user = { id: 7 };

  beforeEach(() => jest.clearAllMocks());

  it('persists the multipart upload purpose', () => {
    controller.uploadFile(file, user, 'poster_photo');

    expect(uploadFile).toHaveBeenCalledWith(file, user.id, 'poster_photo');
  });

  it('keeps query-string purpose compatibility', () => {
    controller.uploadFile(file, user, undefined, 'avatar');

    expect(uploadFile).toHaveBeenCalledWith(file, user.id, 'avatar');
  });
});
