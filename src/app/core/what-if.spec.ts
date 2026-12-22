import { whatIfDays } from './what-if';

describe('what-if on the editor days (F-005-T02)', () => {
  const days = [
    { date: '2026-08-01', stops: ['a', 'b', 'c'] },
    { date: '2026-08-02', stops: ['d'] },
  ];

  it('reorders and leaves out stops without changing the days it was given', () => {
    const before = structuredClone(days);
    const result = whatIfDays(days, {
      order: new Map([['2026-08-01', ['c', 'a', 'b']]]),
      omit: new Set(['a', 'd']),
    });

    expect(result).toEqual([
      { date: '2026-08-01', stops: ['c', 'b'] },
      { date: '2026-08-02', stops: [] },
    ]);
    expect(days).toEqual(before);
  });

  it('refuses an order that no longer matches the day', () => {
    expect(() => whatIfDays(days, { order: new Map([['2026-08-01', ['a', 'b']]]) })).toThrow(
      RangeError,
    );
  });

  it('names the stop an order leaves out or adds', () => {
    expect(() => whatIfDays(days, { order: new Map([['2026-08-01', ['a', 'b']]]) })).toThrow(
      /leaves out c/,
    );
    expect(() =>
      whatIfDays(days, { order: new Map([['2026-08-01', ['a', 'b', 'c', 'd']]]) }),
    ).toThrow(/d is not on 2026-08-01/);
  });

  it('keeps the days as they are when nothing changes', () => {
    expect(whatIfDays(days, {})).toEqual(days);
  });
});
