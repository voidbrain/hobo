import { type LegMetrics, type RoutePlan, legKey } from './route-totals';
import { applyWhatIf, evaluateWhatIf, whatIfDays } from './what-if';

describe('what-if evaluation (F-005-T01)', () => {
  const saved: RoutePlan = {
    from: 'home',
    to: 'home',
    days: [
      {
        day: '2026-08-01',
        stops: [
          { placeId: 'a', stayMinutes: 30 },
          { placeId: 'b', stayMinutes: 60 },
          { placeId: 'c', stayMinutes: 15 },
        ],
      },
      { day: '2026-08-02', stops: [{ placeId: 'd', stayMinutes: 45 }] },
    ],
  };

  const cache = new Map<string, LegMetrics>([
    [legKey('home', 'a'), { distanceMetres: 10_000, travelMinutes: 10 }],
    [legKey('a', 'b'), { distanceMetres: 5_000, travelMinutes: 6 }],
    [legKey('b', 'c'), { distanceMetres: 7_000, travelMinutes: 8 }],
    [legKey('c', 'd'), { distanceMetres: 20_000, travelMinutes: 25 }],
    [legKey('d', 'home'), { distanceMetres: 30_000, travelMinutes: 35 }],
    [legKey('a', 'c'), { distanceMetres: 9_000, travelMinutes: 11 }],
  ]);

  const frozen = (): RoutePlan => structuredClone(saved);

  it('scores a subset from cached legs alone', () => {
    const result = evaluateWhatIf(saved, { omit: new Set(['b']) }, cache);

    expect(result.missingLegs).toEqual([]);
    expect(result.matrixPoints).toEqual([]);
    expect(result.totals.total).toEqual({
      distanceMetres: 10_000 + 9_000 + 20_000 + 30_000,
      travelMinutes: 10 + 11 + 25 + 35,
      stayMinutes: 30 + 15 + 45,
      totalMinutes: 10 + 11 + 25 + 35 + 30 + 15 + 45,
    });
  });

  it('scores a new order and collects the missing pairs for one matrix request', () => {
    const result = evaluateWhatIf(
      saved,
      { order: new Map([['2026-08-01', ['c', 'a', 'b']]]) },
      cache,
    );

    expect(result.plan.days[0]!.stops.map((stop) => stop.placeId)).toEqual(['c', 'a', 'b']);
    expect(result.missingLegs).toEqual([
      { day: '2026-08-01', from: 'home', to: 'c' },
      { day: '2026-08-01', from: 'c', to: 'a' },
      { day: '2026-08-02', from: 'b', to: 'd' },
    ]);
    expect(result.matrixPoints).toEqual(['home', 'c', 'a', 'b', 'd']);
    expect(result.totals.total.distanceMetres).toBe(5_000 + 30_000);
  });

  it('never mutates the saved plan or the leg cache', () => {
    const before = frozen();
    const cacheBefore = new Map(cache);

    evaluateWhatIf(
      saved,
      { order: new Map([['2026-08-01', ['b', 'c', 'a']]]), omit: new Set(['d']) },
      cache,
    );
    const scenario = applyWhatIf(saved, { omit: new Set(['a']) });

    expect(saved).toEqual(before);
    expect(cache).toEqual(cacheBefore);
    expect(scenario.days).not.toBe(saved.days);
    expect(scenario.days[0]!.stops).not.toBe(saved.days[0]!.stops);
  });

  it('refuses an order that is not exactly the day’s stops', () => {
    expect(() => applyWhatIf(saved, { order: new Map([['2026-08-01', ['a', 'b']]]) })).toThrow(
      /leaves out c/,
    );
    expect(() =>
      applyWhatIf(saved, { order: new Map([['2026-08-01', ['a', 'b', 'c', 'd']]]) }),
    ).toThrow(/d is not on 2026-08-01/);
  });

  it('keeps the plan as it is when nothing changes', () => {
    expect(applyWhatIf(saved, {})).toEqual(saved);
  });
});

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
});
