import {
  TRIP_LIMITS,
  activeVariant,
  applyTripPatchToVariants,
  duplicateVariant,
  firstVariant,
  removeVariant,
  renameVariant,
  tripPlaceIds,
  validateVariantName,
  type TripDay,
  type TripVariant,
} from './trip';

// Invented place ids and dates only.
const days: TripDay[] = [
  { date: '2026-09-01', stops: ['p-1'] },
  { date: '2026-09-02', stops: [] },
];

const plans = (): TripVariant[] => [
  { id: 'a', name: 'Plan 1', days: structuredClone(days) },
  { id: 'b', name: 'Rainy', days: [{ date: '2026-09-01', stops: ['p-2'] }, days[1]] },
];

describe('trip variants (F-006-T01)', () => {
  it('starts a trip with one variant that copies the days', () => {
    const first = firstVariant('a', days);
    expect(first).toEqual({ id: 'a', name: 'Plan 1', days });
    first.days[0].stops.push('p-9');
    expect(days[0].stops).toEqual(['p-1']);
  });

  it('duplicates a variant with its own days, named after the source by default', () => {
    const before = plans();
    const out = duplicateVariant(before, 'a', 'c')!;
    expect(out.map((v) => [v.id, v.name])).toEqual([
      ['a', 'Plan 1'],
      ['b', 'Rainy'],
      ['c', 'Plan 1 copy'],
    ]);
    out[2].days[0].stops.push('p-9');
    expect(out[0].days[0].stops).toEqual(['p-1']);
    expect(before).toEqual(plans());
    expect(duplicateVariant(before, 'a', 'c', 'Sunny')![2].name).toBe('Sunny');
  });

  it('refuses to duplicate an unknown variant or past the limit', () => {
    expect(duplicateVariant(plans(), 'zz', 'c')).toBeNull();
    const full = Array.from({ length: TRIP_LIMITS.variants }, (_, i) => ({
      id: `v${i}`,
      name: `Plan ${i}`,
      days: [],
    }));
    expect(duplicateVariant(full, 'v0', 'extra')).toBeNull();
  });

  it('renames one variant and leaves the others', () => {
    const out = renameVariant(plans(), 'b', 'Sunny')!;
    expect(out.map((v) => v.name)).toEqual(['Plan 1', 'Sunny']);
    expect(renameVariant(plans(), 'zz', 'Sunny')).toBeNull();
  });

  it('removes a variant, moving the active one to the previous variant, and keeps the last', () => {
    expect(removeVariant(plans(), 'a', 'b')).toEqual({
      variants: [plans()[0]],
      activeVariantId: 'a',
    });
    expect(removeVariant(plans(), 'b', 'b')?.activeVariantId).toBe('a');
    expect(removeVariant(plans(), 'a', 'a')?.activeVariantId).toBe('b');
    expect(removeVariant([plans()[0]], 'a', 'a')).toBeNull();
    expect(removeVariant(plans(), 'a', 'zz')).toBeNull();
  });

  it('finds the active variant and falls back to the first', () => {
    expect(activeVariant(plans(), 'b').name).toBe('Rainy');
    expect(activeVariant(plans(), 'gone').id).toBe('a');
  });

  it('puts new days in the active variant and reconciles every variant when dates change', () => {
    const edited = [{ date: '2026-09-01', stops: ['p-1', 'p-3'] }, days[1]];
    const same = applyTripPatchToVariants(plans(), 'a', {
      startDate: '2026-09-01',
      endDate: '2026-09-02',
      startWas: '2026-09-01',
      datesChanged: false,
      days: edited,
    });
    expect(same[0].days).toEqual(edited);
    expect(same[1]).toEqual(plans()[1]);

    const longer = applyTripPatchToVariants(plans(), 'a', {
      startDate: '2026-09-01',
      endDate: '2026-09-03',
      startWas: '2026-09-01',
      datesChanged: true,
      days: [...days, { date: '2026-09-03', stops: [] }],
    });
    expect(longer[0].days.map((d) => d.date)).toEqual(['2026-09-01', '2026-09-02', '2026-09-03']);
    expect(longer[1].days).toEqual([
      { date: '2026-09-01', stops: ['p-2'] },
      { date: '2026-09-02', stops: [] },
      { date: '2026-09-03', stops: [] },
    ]);
  });

  it('moves the days of every variant with the start (F-042-T03)', () => {
    const moved = applyTripPatchToVariants(plans(), 'a', {
      startDate: '2026-10-10',
      endDate: '2026-10-11',
      startWas: '2026-09-01',
      datesChanged: true,
    });
    expect(moved.map((v) => v.days)).toEqual([
      [
        { date: '2026-10-10', stops: ['p-1'] },
        { date: '2026-10-11', stops: [] },
      ],
      [
        { date: '2026-10-10', stops: ['p-2'] },
        { date: '2026-10-11', stops: [] },
      ],
    ]);
  });

  it('collects place ids from every variant', () => {
    expect(
      tripPlaceIds({ from: null, to: null, days: plans()[0].days, variants: plans() }),
    ).toEqual(['p-1', 'p-2']);
  });

  it('validates variant names', () => {
    expect(validateVariantName('  Sunny ')).toEqual({ ok: true, value: 'Sunny' });
    expect(validateVariantName('  ')).toEqual({ ok: false, errors: ['name is required'] });
    expect(validateVariantName(4)).toEqual({ ok: false, errors: ['name must be text'] });
    expect(validateVariantName('x'.repeat(TRIP_LIMITS.name + 1)).ok).toBe(false);
  });
});
