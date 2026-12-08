import { validate } from 'class-validator';
import { UpdatePlayerDto } from './update-player.dto';

const completeUpdate = () => Object.assign(new UpdatePlayerDto(), {
  nationality: '中国',
  gender: 1,
  birthDate: '2000-01-01',
  height: 180,
  weight: 75,
  preferredFoot: '右脚',
  hukouProvince: '北京',
  matchTypes: ['11人制'],
  positionIds: [1],
});

describe('UpdatePlayerDto', () => {
  it('accepts a full update without already verified identity fields', async () => {
    expect(await validate(completeUpdate())).toEqual([]);
  });

  it('still requires the other full-profile fields', async () => {
    const dto = completeUpdate();
    delete (dto as Partial<typeof dto>).nationality;
    expect(await validate(dto)).toEqual(expect.arrayContaining([
      expect.objectContaining({ property: 'nationality' }),
    ]));
  });
});
