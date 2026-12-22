import { formatDistanceKm } from './route-totals';

describe('formatDistanceKm (F-004-T01)', () => {
  it('formats distances in km at the UI edge and rejects invalid numbers', () => {
    expect(formatDistanceKm(0)).toBe('0 km');
    expect(formatDistanceKm(12_000)).toBe('12 km');
    expect(formatDistanceKm(12_500)).toBe('12.5 km');
    expect(() => formatDistanceKm(-10)).toThrow(RangeError);
  });
});
