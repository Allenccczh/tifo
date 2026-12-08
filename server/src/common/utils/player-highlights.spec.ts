import { playerHighlightsData } from './player-highlights';

describe('playerHighlightsData', () => {
  it('preserves item boundaries, newlines and more than three items', () => {
    const items = ['first\nsecond', 'two', 'three', 'four'];
    expect(playerHighlightsData({ proHighlights: items })).toEqual({ proHighlights: items });
  });

  it('distinguishes omitted fields from clearing and removes blank items', () => {
    expect(playerHighlightsData({})).toEqual({});
    expect(playerHighlightsData({ campusHighlights: [' ', '\n'] })).toEqual({ campusHighlights: [] });
    expect(playerHighlightsData({ amateurHighlights: [] })).toEqual({ amateurHighlights: [] });
  });

  it.each(['legacy text', [123], null, {}])('rejects invalid values: %j', (value) => {
    expect(() => playerHighlightsData({ proHighlights: value })).toThrow();
  });
});
