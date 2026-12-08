import { validate } from 'class-validator';
import { CreateTeamDto } from './create-team.dto';

describe('CreateTeamDto trophy wall', () => {
  it.each([undefined, [], ['/uploads/one.png'], ['/1.png', '/2.png', '/3.png']])('accepts up to three images: %j', async (trophyWallUrls) => {
    await expect(validate(Object.assign(new CreateTeamDto(), { teamName: 'TiFo FC', trophyWallUrls }))).resolves.toEqual([]);
  });

  it.each([['/1.png', '/2.png', '/3.png', '/4.png'], [123], '/1.png'])('rejects an invalid wall: %j', async (trophyWallUrls) => {
    const errors = await validate(Object.assign(new CreateTeamDto(), { teamName: 'TiFo FC', trophyWallUrls }));
    expect(errors).toEqual([expect.objectContaining({ property: 'trophyWallUrls' })]);
  });
});

describe('CreateTeamDto participation info', () => {
  it('accepts null participation fields', async () => {
    const dto = Object.assign(new CreateTeamDto(), {
      teamName: 'TiFo FC',
      competitionLocationProvince: null,
      competitionLocationCity: null,
      competitionName: null,
    });

    await expect(validate(dto)).resolves.toEqual([]);
  });

  it('rejects a competition name longer than 100 characters', async () => {
    const dto = Object.assign(new CreateTeamDto(), {
      teamName: 'TiFo FC',
      competitionName: 'a'.repeat(101),
    });

    const errors = await validate(dto);

    expect(errors).toEqual([
      expect.objectContaining({
        property: 'competitionName',
        constraints: expect.objectContaining({ maxLength: expect.any(String) }),
      }),
    ]);
  });
});
