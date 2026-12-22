import { homeCheck } from './home';
import type { TripEndpoint } from './trip';

// Invented places only.
const key = (point: { lat: number; lng: number }) => `${point.lat},${point.lng}`;
const home: TripEndpoint = { name: 'Willow House', location: { lat: 1, lng: 2 }, placeId: 'w' };
const far = { lat: 8, lng: 9 };

describe('homeCheck (F-003-T05, F-008-T08)', () => {
  const isHome = homeCheck(
    home,
    [{ id: 'gate', name: 'willow  house', location: { lat: 1.0004, lng: 2 } }],
    key,
  );

  it('knows home by its place, its exact point and its name in any spelling', () => {
    expect(isHome({ id: 'w', name: 'Other', location: null })).toBe(true);
    expect(isHome({ placeId: null, name: 'My door', location: { lat: 1, lng: 2 } })).toBe(true);
    expect(isHome({ placeId: null, name: ' WILLOW   house ', location: far })).toBe(true);
    expect(isHome({ placeId: null, name: 'Quay', location: far })).toBe(false);
  });

  it('judges a trip end by the name its saved place has now', () => {
    expect(isHome({ placeId: 'gate', name: 'Side Gate', location: far })).toBe(true);
  });

  it('finds no home when none is chosen', () => {
    expect(homeCheck(null, [], key)({ id: 'w', name: 'Willow House', location: far })).toBe(false);
  });
});
