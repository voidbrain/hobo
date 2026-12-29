import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { Subject, of, throwError, type Observable } from 'rxjs';
import { afterEach } from 'vitest';
import autocompleteFixture from '../../../../server/fixtures/ors/geocode-autocomplete.json';
import { PlacesApi } from '../../data/places-api';
import { TripsApi } from '../../data/trips-api';
import type { HoboSettings } from '../../core/trip';
import type { ImageAttribution, Place } from '../../core/place';
import type { GeocodeCandidate, MapPoint } from '../../maps/map-provider';
import { MapsApi, MapsApiError } from '../../maps/maps-api';
import { MapView } from '../../maps/map-view';
import { PlaceImages } from './place-images';
import { PlacesPage } from './places-page';

const pickedPoint: MapPoint = { lat: 45.2, lng: 9.3 };
const candidate: GeocodeCandidate = {
  label: 'Lake Braies, Inventedland',
  location: pickedPoint,
  country: 'Inventedland',
  region: null,
  locality: 'Lake Braies',
};

const place: Place = {
  id: 'place-1',
  name: 'Rocca Calascio',
  description: '',
  images: [],
  category: null,
  tags: [],
  notes: '',
  privateNotes: '',
  location: null,
  timeSpent: null,
  createdAt: '2026-11-27T10:00:00.000Z',
  updatedAt: '2026-11-27T10:00:00.000Z',
};

describe('PlacesPage', () => {
  /** The place as the server has it: as last listed, or changed since by a rename in Settings or the page. */
  const savedPlace = (id: string): Place => {
    const last = (mock: { results: { value: unknown }[] }) => {
      let seen: Place[] = [];
      (mock.results.at(-1)?.value as Observable<Place[]> | undefined)?.subscribe((v) => (seen = v));
      return seen.find((saved) => saved.id === id);
    };
    return last(api.reassignTaxonomy.mock) ?? last(api.list.mock)!;
  };
  const api = {
    list: vi.fn(() => of([place])),
    create: vi.fn(() => of(place)),
    get: vi.fn((id: string) => of(savedPlace(id))),
    update: vi.fn(() => of(place)),
    remove: vi.fn(() => of(undefined)),
    reassignTaxonomy: vi.fn(() => of([] as Place[])),
    uploadImage: vi.fn((_id: string, _data: Blob) => of(place)),
    removeImage: vi.fn((_id: string, _name: string) => of(undefined)),
    imageCredits: vi.fn((_id: string) => of({} as Record<string, ImageAttribution>)),
  };

  const tripsApi = {
    getSettings: vi.fn(() => of({ home: null } as HoboSettings)),
    updateSettings: vi.fn((patch: Partial<HoboSettings>) => of({ home: null, ...patch })),
  };

  afterEach(() => vi.restoreAllMocks());

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [PlacesPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PlacesApi, useValue: api },
        { provide: TripsApi, useValue: tripsApi },
      ],
    });
  });

  it('lists saved places and opens the add form', async () => {
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).toContain('Rocca Calascio');
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();

    expect(root.querySelector('#place-form')).not.toBeNull();
    expect(root.querySelector<HTMLInputElement>('#place-name')?.value).toBe('');
  });

  it('filters by category and tag, and groups the visible places by tag', async () => {
    const places: Place[] = [
      {
        ...place,
        id: 'place-outdoors',
        name: 'Harbour',
        category: 'Outdoors',
        tags: ['water', 'family'],
      },
      { ...place, id: 'place-culture', name: 'Museum', category: 'Culture', tags: ['family'] },
      { ...place, id: 'place-unassigned', name: 'Picnic', category: null, tags: [] },
    ];
    api.list.mockReturnValueOnce(of(places));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const category = root.querySelector<HTMLSelectElement>('#filter-category')!;
    category.value = 'Outdoors';
    category.dispatchEvent(new Event('change', { bubbles: true }));
    const tag = root.querySelector<HTMLSelectElement>('#filter-tag')!;
    tag.value = 'family';
    tag.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect(root.querySelectorAll('.place-list li h2')).toHaveLength(1);
    expect(root.querySelector('.place-list li h2')?.textContent).toContain('Harbour');

    category.value = '';
    category.dispatchEvent(new Event('change', { bubbles: true }));
    tag.value = '';
    tag.dispatchEvent(new Event('change', { bubbles: true }));
    const groupBy = root.querySelector<HTMLSelectElement>('#group-places')!;
    groupBy.value = 'tag';
    groupBy.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();

    expect(
      [...root.querySelectorAll('.place-group h3')].map((heading) => heading.textContent?.trim()),
    ).toEqual(['family', 'No tags', 'water']);
  });

  it('renames a category across its places and announces the result', async () => {
    const places: Place[] = [
      { ...place, id: 'place-one', name: 'Harbour', category: 'Outdoors' },
      { ...place, id: 'place-two', name: 'Shore', category: 'Outdoors' },
    ];
    const renamed = places.map((item) => ({ ...item, category: 'Nature' }));
    api.list.mockReturnValueOnce(of(places));
    api.reassignTaxonomy.mockReturnValueOnce(of(renamed));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    const kind = root.querySelector<HTMLSelectElement>('#taxonomy-kind')!;
    kind.value = 'category';
    kind.dispatchEvent(new Event('change', { bubbles: true }));
    const source = root.querySelector<HTMLSelectElement>('#taxonomy-source')!;
    source.value = 'Outdoors';
    source.dispatchEvent(new Event('change', { bubbles: true }));
    const action = root.querySelector<HTMLSelectElement>('#taxonomy-action')!;
    action.value = 'rename';
    action.dispatchEvent(new Event('change', { bubbles: true }));
    const target = root.querySelector<HTMLInputElement>('#taxonomy-target-name')!;
    target.value = 'Nature';
    target.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector<HTMLFormElement>('#taxonomy-form')!.requestSubmit();
    await fixture.whenStable();

    expect(api.reassignTaxonomy).toHaveBeenCalledWith('category', 'Outdoors', 'Nature');
    expect(root.textContent).toContain('Updated 2 places.');
    expect(root.textContent).toContain('Nature');
  });

  it.each([
    {
      kind: 'category',
      source: 'Outdoors',
      target: 'Nature',
      category: 'Nature',
      tags: ['water', 'pier'],
    },
    { kind: 'tag', source: 'water', target: 'sea', category: 'Outdoors', tags: ['sea', 'pier'] },
    { kind: 'tag', source: 'water', target: null, category: 'Outdoors', tags: ['pier'] },
  ])(
    'an open place form keeps a $kind change from $source to $target and the edits made in it (B-011)',
    async ({ kind, source, target, category, tags }) => {
      const saved = { ...place, category: 'Outdoors', tags: ['water'] };
      api.list.mockReturnValueOnce(of([saved]));
      api.reassignTaxonomy.mockReturnValueOnce(
        of([{ ...saved, category, tags: tags.slice(0, -1) }]),
      );
      const fixture = TestBed.createComponent(PlacesPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      const set = (id: string, value: string, type: 'input' | 'change') => {
        const field = root.querySelector<HTMLInputElement | HTMLSelectElement>(id)!;
        field.value = value;
        field.dispatchEvent(new Event(type, { bubbles: true }));
        fixture.detectChanges();
      };
      root.querySelector<HTMLButtonElement>('.edit-place')!.click();
      await fixture.whenStable();
      set('#place-tags', 'water, pier', 'input');
      set('#place-notes', 'Bring a torch', 'input');

      set('#taxonomy-kind', kind, 'change');
      set('#taxonomy-source', source, 'change');
      set('#taxonomy-action', target ? 'rename' : 'delete', 'change');
      if (target) set('#taxonomy-target-name', target, 'input');
      root.querySelector<HTMLFormElement>('#taxonomy-form')!.requestSubmit();
      await fixture.whenStable();
      expect(api.reassignTaxonomy).toHaveBeenCalledWith(kind, source, target);
      root.querySelector<HTMLFormElement>('#place-form')!.requestSubmit();
      await fixture.whenStable();

      // The rename is already on the server: only the user's own edits are sent (B-013).
      expect(api.update).toHaveBeenCalledWith(
        'place-1',
        { tags, notes: 'Bring a torch' },
        place.updatedAt,
      );
    },
  );

  it('keeps a category the user changed in the open form when the old one is renamed (B-011)', async () => {
    const saved = { ...place, category: 'Outdoors' };
    api.list.mockReturnValueOnce(of([saved]));
    api.reassignTaxonomy.mockReturnValueOnce(of([{ ...saved, category: 'Nature' }]));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-place')!.click();
    await fixture.whenStable();
    const category = root.querySelector<HTMLInputElement>('#place-category')!;
    category.value = 'Castles';
    category.dispatchEvent(new Event('input', { bubbles: true }));
    const source = root.querySelector<HTMLSelectElement>('#taxonomy-source')!;
    source.value = 'Outdoors';
    source.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    const target = root.querySelector<HTMLInputElement>('#taxonomy-target-name')!;
    target.value = 'Nature';
    target.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector<HTMLFormElement>('#taxonomy-form')!.requestSubmit();
    await fixture.whenStable();
    root.querySelector<HTMLFormElement>('#place-form')!.requestSubmit();
    await fixture.whenStable();

    expect(api.update).toHaveBeenCalledWith(
      'place-1',
      expect.objectContaining({ category: 'Castles' }),
      place.updatedAt,
    );
  });

  it.each([
    {
      form: 'edit',
      field: '#place-category',
      typed: 'Other',
      kind: 'category',
      to: { category: 'New' },
    },
    {
      form: 'edit',
      field: '#place-tags',
      typed: 'Other, pier',
      kind: 'tag',
      to: { tags: ['New', 'pier'] },
    },
    {
      form: 'add',
      field: '#place-category',
      typed: 'Other',
      kind: 'category',
      to: { category: 'New' },
    },
  ])(
    'a value typed in the open $form form follows a $kind rename the saved place had no part in (B-011)',
    async ({ form, field, typed, kind, to }) => {
      const other = {
        ...place,
        id: 'place-2',
        name: 'Harbour',
        category: 'Other',
        tags: ['Other'],
      };
      api.list.mockReturnValueOnce(of([place, other]));
      api.reassignTaxonomy.mockReturnValueOnce(of([{ ...other, ...to }]));
      const fixture = TestBed.createComponent(PlacesPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      const set = (id: string, value: string, type: 'input' | 'change') => {
        const control = root.querySelector<HTMLInputElement | HTMLSelectElement>(id)!;
        control.value = value;
        control.dispatchEvent(new Event(type, { bubbles: true }));
        fixture.detectChanges();
      };
      const open = form === 'edit' ? '.edit-place' : '.page-header button';
      root.querySelector<HTMLButtonElement>(open)!.click();
      await fixture.whenStable();
      set('#place-name', 'Old Mill', 'input');
      set(field, typed, 'input');

      set('#taxonomy-kind', kind, 'change');
      set('#taxonomy-source', 'Other', 'change');
      set('#taxonomy-target-name', 'New', 'input');
      root.querySelector<HTMLFormElement>('#taxonomy-form')!.requestSubmit();
      await fixture.whenStable();
      root.querySelector<HTMLFormElement>('#place-form')!.requestSubmit();
      await fixture.whenStable();

      const saved = expect.objectContaining({ name: 'Old Mill', ...to });
      if (form === 'edit')
        expect(api.update).toHaveBeenCalledWith('place-1', saved, place.updatedAt);
      else expect(api.create).toHaveBeenCalledWith(saved);
    },
  );

  it('announces a saved place and returns focus to the page after Save and Cancel (B-012)', async () => {
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const title = root.querySelector('#places-title');
    root.querySelector<HTMLButtonElement>('.edit-place')!.click();
    await fixture.whenStable();
    root.querySelector<HTMLFormElement>('#place-form')!.requestSubmit();
    await fixture.whenStable();
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Rocca Calascio was saved.',
    );
    expect(document.activeElement).toBe(title);

    const edit = root.querySelector<HTMLButtonElement>('.edit-place')!;
    edit.focus();
    edit.click();
    await fixture.whenStable();
    [...root.querySelectorAll<HTMLButtonElement>('.form-actions button')]
      .find((button) => button.textContent?.trim() === 'Cancel')!
      .click();
    await fixture.whenStable();
    expect(document.activeElement).toBe(title);
  });

  describe('home (F-003-T05)', () => {
    const mill = { ...place, id: 'place-mill', name: 'Mill Pond', location: pickedPoint };
    const quay = { ...place, id: 'place-quay', name: 'Old Quay' };
    const millHome = { name: mill.name, location: mill.location, placeId: mill.id };
    const open = async (home: HoboSettings['home'], places: Place[] = [mill, quay]) => {
      api.list.mockReturnValueOnce(of(places));
      tripsApi.getSettings.mockReturnValueOnce(of({ home }));
      const fixture = TestBed.createComponent(PlacesPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      const button = (name: string) =>
        [...root.querySelectorAll('button')].find(
          (candidate) => candidate.getAttribute('aria-label') === name,
        );
      const press = async (name: string) => {
        button(name)!.focus();
        button(name)!.click();
        await fixture.whenStable();
      };
      const tagged = () =>
        [...root.querySelectorAll('.home-tag')].map((tag) => tag.closest('h2')?.textContent);
      const said = () => root.querySelector('[role="status"]')?.textContent?.trim();
      return { root, button, press, tagged, said };
    };

    it('makes a saved place home, tags it, says so and keeps the focus', async () => {
      const { press, tagged, said } = await open(null);
      expect(tagged()).toEqual([]);
      await press('Use as home: Mill Pond');
      expect(tripsApi.updateSettings).toHaveBeenCalledWith({ home: millHome });
      expect(tagged()).toEqual([expect.stringContaining('Mill Pond')]);
      expect(said()).toBe('Mill Pond is now home. New trips start and end there.');
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove as home: Mill Pond');
    });

    it('removes home and says that saved trips stay as they are', async () => {
      const { press, tagged, said } = await open(millHome);
      await press('Remove as home: Mill Pond');
      expect(tripsApi.updateSettings).toHaveBeenCalledWith({ home: null });
      expect(tagged()).toEqual([]);
      expect(said()).toBe(
        'Mill Pond is no longer home. Saved trips stay as they are. NERV can see it like any other place.',
      );
    });

    it('says what happens to the old home, and that a place with no location gives no distances', async () => {
      const { press, tagged, said } = await open(millHome);
      await press('Use as home: Old Quay');
      expect(tagged()).toEqual([expect.stringContaining('Old Quay')]);
      expect(said()).toBe(
        'Old Quay is now home. New trips start and end there. Add its location to get distances. ' +
          'Mill Pond is no longer home. Saved trips stay as they are. NERV can see it like any other place.',
      );
    });

    it('can still remove a home whose place was deleted', async () => {
      const { root, press } = await open({ ...millHome, placeId: null }, [quay]);
      expect(root.querySelector('#home-not-saved')?.textContent).toContain('Mill Pond');
      await press('Remove as home: Mill Pond');
      expect(root.querySelector('#home-not-saved')).toBeNull();
      expect(document.activeElement?.id).toBe('places-title');
    });

    it('keeps the old home and says so when the change fails', async () => {
      const { root, press, tagged } = await open(millHome);
      tripsApi.updateSettings.mockReturnValueOnce(throwError(() => new Error('offline')));
      await press('Use as home: Old Quay');
      expect(tagged()).toEqual([expect.stringContaining('Mill Pond')]);
      expect(root.querySelector('[role="alert"]')?.textContent).toContain(
        'Could not change home. Try again.',
      );
    });
  });

  it('creates a place from its name and optional details', async () => {
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();

    const name = root.querySelector<HTMLInputElement>('#place-name')!;
    name.value = 'Lake Braies';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    root
      .querySelector<HTMLFormElement>('#place-form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    expect(api.create).toHaveBeenCalledWith({
      name: 'Lake Braies',
      description: '',
      category: null,
      tags: [],
      notes: '',
      privateNotes: '',
      timeSpent: null,
      location: null,
    });
  });

  it('saves private notes from their own field, said never to be shared (F-008-T07)', async () => {
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();

    const type = (id: string, value: string) => {
      const field = root.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`)!;
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    type('place-name', 'Lake Braies');
    type('place-private-notes', 'Spare key under the blue pot');
    expect(root.querySelector('label[for="place-private-notes"]')?.textContent).toContain(
      'never shared',
    );
    root
      .querySelector<HTMLFormElement>('#place-form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({ privateNotes: 'Spare key under the blue pot' }),
    );
  });

  it('requires a name before saving', async () => {
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
    root
      .querySelector<HTMLFormElement>('#place-form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    expect(api.create).not.toHaveBeenCalled();
    const name = root.querySelector<HTMLInputElement>('#place-name')!;
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(name.getAttribute('aria-describedby')).toContain('name-error');
    const error = root.querySelector('#name-error[role="alert"]');
    expect(error?.textContent).toContain('A name is required.');
    expect(error?.querySelector('[aria-hidden="true"]')?.textContent).toBe('!');
  });

  it('editing a place shows its photos, uploads chosen files in turn and removes one (B-003)', async () => {
    const first = '11111111-1111-1111-1111-111111111111.png';
    const second = '22222222-2222-2222-2222-222222222222.jpg';
    const uploads = [new Subject<Place>(), new Subject<Place>()];
    api.uploadImage.mockImplementation(() => uploads[api.uploadImage.mock.calls.length - 1]!);
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.place-list .edit-place')?.click();
    await fixture.whenStable();

    const images = fixture.debugElement.query(By.directive(PlaceImages));
    expect(images).not.toBeNull();
    const files = [
      new File(['a'], 'a.png', { type: 'image/png' }),
      new File(['b'], 'b.jpg', { type: 'image/jpeg' }),
    ];
    (images.componentInstance as PlaceImages).filesChosen.emit(files);
    await fixture.whenStable();

    expect(api.uploadImage).toHaveBeenCalledTimes(1);
    expect(api.uploadImage).toHaveBeenLastCalledWith('place-1', files[0]);
    uploads[0]!.next({ ...place, images: [first] });
    uploads[0]!.complete();
    await fixture.whenStable();
    expect(api.uploadImage).toHaveBeenCalledTimes(2);
    expect(api.uploadImage).toHaveBeenLastCalledWith('place-1', files[1]);
    uploads[1]!.next({ ...place, images: [first, second] });
    uploads[1]!.complete();
    await fixture.whenStable();

    const thumbs = [...root.querySelectorAll<HTMLImageElement>('hobo-place-images img')];
    expect(thumbs.map((img) => img.getAttribute('src'))).toEqual([
      `/api/places/place-1/images/${first}`,
      `/api/places/place-1/images/${second}`,
    ]);

    root.querySelector<HTMLButtonElement>('hobo-place-images .remove button')?.click();
    await fixture.whenStable();
    expect(api.removeImage).toHaveBeenCalledWith('place-1', first);
    expect(
      [...root.querySelectorAll('hobo-place-images img')].map((img) => img.getAttribute('src')),
    ).toEqual([`/api/places/place-1/images/${second}`]);
  });

  it("shows the credits of the edited place's photos (F-018-T04)", async () => {
    const image = '33333333-3333-3333-3333-333333333333.jpg';
    api.list.mockReturnValueOnce(of([{ ...place, images: [image] }]));
    api.imageCredits.mockReturnValueOnce(
      of({
        [image]: {
          source: 'Invented Commons',
          licence: 'CC BY 4.0',
          author: 'Invented Photographer',
          url: 'https://images.example/castle',
        },
      }),
    );
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.place-list .edit-place')?.click();
    await fixture.whenStable();

    expect(api.imageCredits).toHaveBeenCalledWith('place-1');
    const credit = root.querySelector('hobo-place-images .credit');
    expect(credit?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Invented Photographer · CC BY 4.0 · Invented Commons',
    );
    expect(credit?.querySelector('a')?.getAttribute('href')).toBe('https://images.example/castle');
  });

  it('keeps keyboard focus in the Photos section after a photo is removed (B-003)', async () => {
    api.list.mockReturnValueOnce(
      of([{ ...place, images: ['11111111-1111-1111-1111-111111111111.png'] }]),
    );
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    document.body.appendChild(root);
    root.querySelector<HTMLButtonElement>('.place-list .edit-place')?.click();
    await fixture.whenStable();

    root.querySelector<HTMLButtonElement>('hobo-place-images .remove button')?.click();
    await fixture.whenStable();

    expect(document.activeElement?.id).toBe('photos-title');
    root.remove();
  });

  it('reports a failed photo upload and keeps the place open (B-003)', async () => {
    api.uploadImage.mockReturnValueOnce(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.place-list .edit-place')?.click();
    await fixture.whenStable();

    const images = fixture.debugElement.query(By.directive(PlaceImages));
    (images.componentInstance as PlaceImages).filesChosen.emit([
      new File(['a'], 'a.png', { type: 'image/png' }),
    ]);
    await fixture.whenStable();

    expect(root.querySelector('hobo-place-images [role="alert"]')?.textContent).toContain(
      'Could not add a.png',
    );
    expect(root.querySelector('#place-form')).not.toBeNull();
  });

  it('asks to save a new place before adding photos (B-003)', async () => {
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();

    expect(root.querySelector('hobo-place-images')).toBeNull();
    expect(root.textContent).toContain('Save the place to add photos.');
  });

  it('updates an existing place from the edit form', async () => {
    const updated = { ...place, description: 'A mountain fortress' };
    api.update.mockReturnValueOnce(of(updated));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.place-list .edit-place')?.click();
    await fixture.whenStable();

    const description = root.querySelector<HTMLTextAreaElement>('#place-description')!;
    description.value = 'A mountain fortress';
    description.dispatchEvent(new Event('input', { bubbles: true }));
    root
      .querySelector<HTMLFormElement>('#place-form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    expect(api.update).toHaveBeenCalledWith(
      'place-1',
      expect.objectContaining({ description: 'A mountain fortress' }),
      place.updatedAt,
    );
    expect(root.textContent).toContain('A mountain fortress');
  });

  it('sends only the fields changed since the form was opened (B-013)', async () => {
    api.list.mockReturnValueOnce(
      of([{ ...place, category: 'Outdoors', tags: ['water'], location: pickedPoint }]),
    );
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-place')!.click();
    await fixture.whenStable();
    const notes = root.querySelector<HTMLTextAreaElement>('#place-notes')!;
    notes.value = 'Bring a torch';
    notes.dispatchEvent(new Event('input', { bubbles: true }));
    root.querySelector<HTMLFormElement>('#place-form')!.requestSubmit();
    await fixture.whenStable();

    expect(api.update).toHaveBeenCalledWith('place-1', { notes: 'Bring a torch' }, place.updatedAt);
  });

  it.each([
    {
      name: 'a category renamed here and typed back is sent',
      kind: 'category',
      target: 'New',
      field: '#place-category',
      typed: 'Old',
      sent: { category: 'Old' },
    },
    {
      name: 'a tag deleted here and typed back is sent',
      kind: 'tag',
      target: null,
      field: '#place-tags',
      typed: 'Old',
      sent: { tags: ['Old'] },
    },
    {
      name: 'a category renamed here is not sent, so a later rename in another tab stays',
      kind: 'category',
      target: 'New',
      field: '#place-notes',
      typed: 'Bring a torch',
      sent: { notes: 'Bring a torch' },
    },
  ])('$name (B-013)', async ({ kind, target, field, typed, sent }) => {
    const saved = { ...place, category: 'Old', tags: ['Old'] };
    const changed = kind === 'category' ? { ...saved, category: target } : { ...saved, tags: [] };
    api.list.mockReturnValueOnce(of([saved]));
    api.reassignTaxonomy.mockReturnValueOnce(of([changed]));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const set = (id: string, value: string, type: 'input' | 'change') => {
      const control = root.querySelector<HTMLInputElement | HTMLSelectElement>(id)!;
      control.value = value;
      control.dispatchEvent(new Event(type, { bubbles: true }));
      fixture.detectChanges();
    };
    root.querySelector<HTMLButtonElement>('.edit-place')!.click();
    await fixture.whenStable();
    set('#taxonomy-kind', kind, 'change');
    set('#taxonomy-source', 'Old', 'change');
    set('#taxonomy-action', target ? 'rename' : 'delete', 'change');
    if (target) set('#taxonomy-target-name', target, 'input');
    root.querySelector<HTMLFormElement>('#taxonomy-form')!.requestSubmit();
    await fixture.whenStable();
    set(field, typed, 'input');
    root.querySelector<HTMLFormElement>('#place-form')!.requestSubmit();
    await fixture.whenStable();

    expect(api.update).toHaveBeenCalledWith('place-1', sent, place.updatedAt);
  });

  describe('refuses to save over a newer value of the same field (B-020)', () => {
    const REFUSED =
      'Nothing was saved: this place was changed somewhere else in the meantime. What you typed is still here. ' +
      'To see the newer place, cancel and edit it again; note first what you want to keep.';
    async function editNotes(typed: string) {
      const fixture = TestBed.createComponent(PlacesPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      const notes = () => root.querySelector<HTMLTextAreaElement>('#place-notes')!;
      root.querySelector<HTMLButtonElement>('.edit-place')!.click();
      await fixture.whenStable();
      notes().value = typed;
      notes().dispatchEvent(new Event('input', { bubbles: true }));
      const save = async () => {
        root.querySelector<HTMLFormElement>('#place-form')!.requestSubmit();
        await fixture.whenStable();
      };
      await save();
      return {
        root,
        notes,
        save,
        settle: () => fixture.whenStable(),
        alert: () => root.querySelector('[role="alert"]')?.textContent?.trim(),
      };
    }
    const newer = { ...place, notes: 'Closed on Monday', updatedAt: '2026-11-27T11:00:00.000Z' };

    it('keeps what was typed, says why each time, and opens the newer place after Cancel', async () => {
      api.get.mockReturnValueOnce(of(newer)).mockReturnValueOnce(of(newer));
      const page = await editNotes('Bring a torch');
      expect(page.alert()).toBe(REFUSED);
      expect(page.notes().value).toBe('Bring a torch');
      await page.save();
      expect(api.update).not.toHaveBeenCalled();

      const cancel = [...page.root.querySelectorAll<HTMLElement>('#place-form button')].find(
        (b) => b.textContent?.trim() === 'Cancel',
      )!;
      cancel.click();
      await page.settle();
      page.root.querySelector<HTMLButtonElement>('.edit-place')!.click();
      await page.settle();
      expect(page.notes().value).toBe('Closed on Monday');
    });

    it('saves when another field changed, or both sides typed the same', async () => {
      api.get.mockReturnValueOnce(of({ ...newer, notes: '', category: 'Castles' }));
      await editNotes('Bring a torch');
      expect(api.update).toHaveBeenLastCalledWith(
        'place-1',
        { notes: 'Bring a torch' },
        newer.updatedAt,
      );
      api.get.mockReturnValueOnce(of(newer));
      await editNotes('Closed on Monday');
      expect(api.update).toHaveBeenCalledTimes(2);
    });

    it('is refused too when the place changes between that check and the save', async () => {
      api.update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 412 })));
      const page = await editNotes('Bring a torch');
      expect(page.alert()).toBe(REFUSED);
      expect(page.notes().value).toBe('Bring a torch');
    });

    it('says that the place has been deleted', async () => {
      api.get.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 404 })));
      const page = await editNotes('Bring a torch');
      expect(page.alert()).toBe(
        'Nothing was saved: this place has been deleted. What you typed is still here.',
      );
    });
  });

  describe('keeps a late save to the form that asked for it (B-021)', () => {
    const other: Place = { ...place, id: 'place-2', name: 'Lago Verde', notes: 'Quiet' };
    async function open(places = [place, other]) {
      api.list.mockReturnValueOnce(of(places));
      const fixture = TestBed.createComponent(PlacesPage);
      await fixture.whenStable();
      const root = fixture.nativeElement as HTMLElement;
      const settle = async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
        await fixture.whenStable();
      };
      const press = async (name: string) => {
        [...root.querySelectorAll<HTMLElement>('button')]
          .find((b) => b.textContent?.trim() === name)!
          .click();
        await settle();
      };
      const field = (id: string) => root.querySelector<HTMLTextAreaElement>(id);
      const type = async (id: string, value: string) => {
        field(id)!.value = value;
        field(id)!.dispatchEvent(new Event('input', { bubbles: true }));
        await settle();
      };
      const save = async () => {
        root.querySelector<HTMLFormElement>('#place-form')!.requestSubmit();
        await settle();
      };
      return {
        root,
        settle,
        press,
        type,
        save,
        value: (id: string) => field(id)?.value,
        alert: () => root.querySelector('[role="alert"]')?.textContent?.trim(),
      };
    }

    it('leaves the next form open, and Save pressed meanwhile says that nothing was saved', async () => {
      const page = await open();
      const late = new Subject<Place>();
      api.update.mockReturnValueOnce(late);
      await page.press('Edit Rocca Calascio');
      await page.type('#place-notes', 'Bring a torch');
      await page.save();
      await page.save();
      expect(page.alert()).toBeUndefined();
      await page.press('Cancel');
      await page.press('Edit Lago Verde');
      await page.type('#place-notes', 'Typed meanwhile');
      await page.save();
      expect(api.update).toHaveBeenCalledTimes(1);
      expect(page.alert()).toBe(
        'Nothing was saved yet: another place is still being saved. Press Save place again in a moment.',
      );
      late.next({ ...place, notes: 'Bring a torch' });
      late.complete();
      await page.settle();
      expect(page.value('#place-notes')).toBe('Typed meanwhile');
      expect(page.root.textContent).toContain('Rocca Calascio was saved.');
      expect(page.alert()).toBeUndefined();
      await page.save();
      expect(api.update).toHaveBeenLastCalledWith(
        'place-2',
        { notes: 'Typed meanwhile' },
        other.updatedAt,
      );
    });

    it('compares with the place it was opened from, and names a place that was not saved', async () => {
      const page = await open();
      const late = new Subject<Place>();
      api.get.mockReturnValueOnce(late);
      await page.press('Edit Rocca Calascio');
      await page.type('#place-notes', 'Bring a torch');
      await page.save();
      await page.press('Cancel');
      await page.press('Edit Lago Verde');
      // Changed elsewhere to the very notes the second place was opened with.
      late.next({ ...place, notes: 'Quiet' });
      late.complete();
      await page.settle();
      expect(api.update).not.toHaveBeenCalled();
      expect(page.alert()).toBe('Rocca Calascio was not saved.');
      expect(page.value('#place-notes')).toBe('Quiet');
    });

    it('saves changed tags when a saved tag has a comma in it', async () => {
      const comma = { ...place, tags: ['x, y'] };
      const page = await open([comma]);
      api.get.mockReturnValueOnce(of(comma));
      await page.press('Edit Rocca Calascio');
      await page.type('#place-tags', 'x, y, z');
      await page.save();
      expect(page.alert()).toBeUndefined();
      expect(api.update).toHaveBeenLastCalledWith(
        'place-1',
        { tags: ['x', 'y', 'z'] },
        place.updatedAt,
      );
    });

    it('opens the newer place on Edit after a save refused by the server', async () => {
      const page = await open();
      api.update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 412 })));
      api.list.mockReturnValueOnce(of([{ ...place, notes: 'Closed on Monday' }, other]));
      await page.press('Edit Rocca Calascio');
      await page.type('#place-notes', 'Bring a torch');
      await page.save();
      expect(page.value('#place-notes')).toBe('Bring a torch');
      await page.press('Cancel');
      await page.press('Edit Rocca Calascio');
      expect(page.value('#place-notes')).toBe('Closed on Monday');
    });

    it('stops waiting for a save after 30 seconds', async () => {
      const page = await open();
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
      try {
        api.update.mockReturnValueOnce(new Subject<Place>());
        await page.press('Edit Rocca Calascio');
        await page.type('#place-notes', 'Bring a torch');
        await page.save();
        vi.advanceTimersByTime(30_000);
        await page.settle();
        expect(page.alert()).toBe(
          'No answer after 30 seconds: Rocca Calascio may or may not have been saved. Check in another tab before you save it again.',
        );
        expect(page.value('#place-notes')).toBe('Bring a torch');
        await page.save();
        expect(api.update).toHaveBeenCalledTimes(2);
      } finally {
        vi.useRealTimers();
      }
    });

    async function afterThirtySeconds(
      run: (page: Awaited<ReturnType<typeof open>>) => Promise<void>,
    ) {
      const page = await open();
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
      try {
        await page.press('Edit Rocca Calascio');
        await page.type('#place-notes', 'Bring a torch');
        await page.save();
        vi.advanceTimersByTime(30_000);
        await page.settle();
        await run(page);
      } finally {
        vi.useRealTimers();
      }
    }

    it('opens the place as saved on Edit after a save without an answer', async () => {
      api.update.mockImplementationOnce(() => {
        api.list.mockReturnValueOnce(of([{ ...place, notes: 'Read after the save' }, other]));
        return new Subject<Place>();
      });
      await afterThirtySeconds(async (page) => {
        expect(page.alert()).toContain('may or may not have been saved');
        await page.press('Cancel');
        await page.press('Edit Rocca Calascio');
        expect(page.value('#place-notes')).toBe('Read after the save');
      });
    });

    it('says that nothing was saved when the place could not be read first', async () => {
      api.get.mockReturnValueOnce(new Subject<Place>());
      await afterThirtySeconds(async (page) => {
        expect(page.alert()).toBe(
          'Nothing was saved: no answer after 30 seconds. What you typed is still here. Try again.',
        );
        expect(page.value('#place-notes')).toBe('Bring a torch');
        expect(api.update).not.toHaveBeenCalled();
      });
    });

    it('keeps the refusal in view when the list cannot be read again', async () => {
      const page = await open();
      api.update.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 412 })));
      api.list.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 500 })));
      await page.press('Edit Rocca Calascio');
      await page.type('#place-notes', 'Bring a torch');
      await page.save();
      expect(page.alert()).toContain('Nothing was saved: this place was changed somewhere else');
    });

    it('a late new place does not close the next new form', async () => {
      const page = await open();
      const late = new Subject<Place>();
      api.create.mockReturnValueOnce(late);
      await page.press('Add place');
      await page.type('#place-name', 'First');
      await page.save();
      await page.press('Cancel');
      await page.press('Add place');
      await page.type('#place-name', 'Second');
      late.next({ ...place, id: 'place-3', name: 'First' });
      late.complete();
      await page.settle();
      expect(page.value('#place-name')).toBe('Second');
    });
  });

  it('shows an existing location on the edit map and displays its coordinates', async () => {
    api.list.mockReturnValueOnce(of([{ ...place, location: pickedPoint }]));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.place-list .edit-place')?.click();
    await fixture.whenStable();

    expect(root.textContent).toContain('Selected coordinates: 45.20000, 9.30000');
    const map = fixture.debugElement.query(By.directive(MapView)).componentInstance as MapView;
    expect(map.markers()).toEqual([{ location: pickedPoint, label: place.name }]);
  });

  it('returns focus to the location search after clearing the location (B-015)', async () => {
    api.list.mockReturnValueOnce(of([{ ...place, location: pickedPoint }]));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.edit-place')?.click();
    await fixture.whenStable();
    const clear = [...root.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Clear location',
    )!;
    clear.focus();
    clear.click();
    await fixture.whenStable();

    expect(document.activeElement?.id).toBe('location-search');
  });

  it('clears a saved location by sending null when the edited place is saved', async () => {
    api.list.mockReturnValueOnce(of([{ ...place, location: pickedPoint }]));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.place-list .edit-place')?.click();
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('button.secondary')!.click();
    const name = root.querySelector<HTMLInputElement>('#place-name')!;
    name.value = 'Rocca Calascio';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    root
      .querySelector<HTMLFormElement>('#place-form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    expect(api.update).toHaveBeenCalledWith(
      'place-1',
      expect.objectContaining({ location: null }),
      place.updatedAt,
    );
  });

  it('closes the form when editing is cancelled', async () => {
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
    root.querySelector<HTMLButtonElement>('#place-form button.secondary')?.click();
    await fixture.whenStable();

    expect(root.querySelector('#place-form')).toBeNull();
  });

  it('confirms deletion from the place list, announces success, and returns focus to the page', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    root.querySelector<HTMLButtonElement>('.delete-place')?.click();
    await fixture.whenStable();

    expect(confirm).toHaveBeenCalledWith('Delete "Rocca Calascio"? This cannot be undone.');
    expect(api.remove).toHaveBeenCalledWith('place-1');
    expect(root.querySelector('.place-list')).toBeNull();
    expect(root.querySelector('[role="status"]')?.textContent).toContain(
      'Rocca Calascio was deleted.',
    );
    expect(document.activeElement).toBe(root.querySelector('#places-title'));
  });

  it('confirms deletion from the edit form', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('.place-list .edit-place')?.click();
    await fixture.whenStable();

    root.querySelector<HTMLButtonElement>('#delete-place')?.click();
    await fixture.whenStable();

    expect(api.remove).toHaveBeenCalledWith('place-1');
    expect(root.querySelector('#place-form')).toBeNull();
    expect(root.textContent).toContain('Rocca Calascio was deleted.');
  });

  it('announces all trip names when the service refuses a deletion', async () => {
    api.remove.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              errors: [
                'Cannot delete Rocca Calascio because it is used in trips: Ridge Weekend, Bay Trail.',
              ],
            },
          }),
      ),
    );
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    root.querySelector<HTMLButtonElement>('.delete-place')?.click();
    await fixture.whenStable();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Ridge Weekend, Bay Trail');
    expect(root.querySelector('.place-list')).not.toBeNull();
  });

  it('connects confirmed deletion to PlacesApi and announces a service refusal', async () => {
    TestBed.overrideProvider(PlacesApi, { useFactory: () => new PlacesApi() });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const fixture = TestBed.createComponent(PlacesPage);
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/places').flush([place]);
    await fixture.whenStable();

    root.querySelector<HTMLButtonElement>('.delete-place')?.click();
    await fixture.whenStable();

    expect(confirm).toHaveBeenCalled();
    const request = http.expectOne('/api/places/place-1');
    expect(request.request.method).toBe('DELETE');
    request.flush(
      { errors: ['Cannot delete Rocca Calascio because it is used in trips: Ridge Weekend.'] },
      { status: 409, statusText: 'Conflict' },
    );
    await Promise.resolve();
    await fixture.whenStable();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Ridge Weekend');
    expect(root.querySelector('.place-list')).not.toBeNull();
    http.verify();
  });

  it('reports a failed place load', async () => {
    api.list.mockReturnValueOnce(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Could not load places. Try again.',
    );
  });

  it('reports a failed save', async () => {
    api.create.mockReturnValueOnce(throwError(() => new Error('offline')));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
    const name = root.querySelector<HTMLInputElement>('#place-name')!;
    name.value = 'Lake Braies';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    root
      .querySelector<HTMLFormElement>('#place-form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    expect(root.textContent).toContain('Could not save the place. Try again.');
  });

  it('searches autocomplete suggestions, shows the location, and saves it', async () => {
    vi.spyOn(TestBed.inject(MapsApi), 'autocomplete').mockReturnValue(of([candidate]));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();

    const search = root.querySelector<HTMLInputElement>('#location-search')!;
    search.value = 'Lake Braies';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fixture.whenStable();

    expect(TestBed.inject(MapsApi).autocomplete).toHaveBeenCalledWith('Lake Braies', 5);
    const suggestion = root.querySelector<HTMLButtonElement>('.location-suggestions button')!;
    suggestion.focus();
    suggestion.click();
    await fixture.whenStable();
    expect(document.activeElement).toBe(root.querySelector('#location-search'));
    expect(root.querySelector('#location-summary')?.textContent).toContain(
      'Selected coordinates: 45.20000, 9.30000',
    );
    const map = fixture.debugElement.query(By.directive(MapView)).componentInstance as MapView;
    expect(map.markers()).toEqual([{ location: pickedPoint, label: 'Lake Braies, Inventedland' }]);

    const name = root.querySelector<HTMLInputElement>('#place-name')!;
    name.value = 'Lake Braies';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    root
      .querySelector<HTMLFormElement>('#place-form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ location: pickedPoint }));
  });

  it('uses a map pick as the saved place location', async () => {
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
    const map = fixture.debugElement.query(By.directive(MapView)).componentInstance as MapView;
    map.picked.emit(pickedPoint);
    await fixture.whenStable();

    const name = root.querySelector<HTMLInputElement>('#place-name')!;
    name.value = 'Map picked place';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    root
      .querySelector<HTMLFormElement>('#place-form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ location: pickedPoint }));
  });

  it('connects location search to the local autocomplete endpoint', async () => {
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();

    const search = root.querySelector<HTMLInputElement>('#location-search')!;
    search.value = 'Lake Braies';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 300));
    const http = TestBed.inject(HttpTestingController);
    const request = http.expectOne(
      (req) =>
        req.url === '/api/maps/autocomplete' &&
        req.params.get('q') === 'Lake Braies' &&
        req.params.get('limit') === '5',
    );
    const feature = autocompleteFixture.features[0]!;
    const [lng, lat] = feature.geometry.coordinates;
    request.flush([
      {
        label: feature.properties.label,
        location: { lat, lng },
        country: feature.properties.country,
        region: null,
        locality: feature.properties.locality,
      },
    ]);
    await fixture.whenStable();

    expect(root.textContent).toContain('Harbour Quay, Portwind');
    http.verify();
  });

  it('shows a message when search returns no places', async () => {
    vi.spyOn(TestBed.inject(MapsApi), 'autocomplete').mockReturnValue(of([]));
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
    const search = root.querySelector<HTMLInputElement>('#location-search')!;
    search.value = 'Unknown Place';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fixture.whenStable();

    expect(root.textContent).toContain('No places found.');
  });

  it('shows the autocomplete error when a search fails', async () => {
    vi.spyOn(TestBed.inject(MapsApi), 'autocomplete').mockReturnValue(
      throwError(() => new Error('offline')),
    );
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
    const search = root.querySelector<HTMLInputElement>('#location-search')!;
    search.value = 'Unknown Place';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fixture.whenStable();

    expect(root.textContent).toContain(
      'Could not search for places. Check map settings and try again.',
    );
  });

  it('shows what went wrong when the map service refuses a search (B-001)', async () => {
    vi.spyOn(TestBed.inject(MapsApi), 'autocomplete').mockReturnValue(
      throwError(
        () =>
          new MapsApiError(502, 'upstream_error', [
            'OpenRouteService refused the request (status 410).',
          ]),
      ),
    );
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
    const search = root.querySelector<HTMLInputElement>('#location-search')!;
    search.value = 'Treviso';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fixture.whenStable();

    expect(root.textContent).toContain(
      'Could not search for places: OpenRouteService refused the request (status 410).',
    );
  });

  it('explains how to configure OpenRouteService when its key is missing', async () => {
    vi.spyOn(TestBed.inject(MapsApi), 'autocomplete').mockReturnValue(
      throwError(
        () =>
          new MapsApiError(503, 'missing_key', [
            'OpenRouteService API key is not configured. Add openRouteServiceApiKey to server/config.local.json.',
          ]),
      ),
    );
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
    const search = root.querySelector<HTMLInputElement>('#location-search')!;
    search.value = 'Treviso';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fixture.whenStable();

    expect(root.textContent).toContain(
      'Place search needs an OpenRouteService key. Add openRouteServiceApiKey to server/config.local.json; see README for setup.',
    );
  });

  it('does not request autocomplete for a query shorter than three characters', async () => {
    const autocomplete = vi.spyOn(TestBed.inject(MapsApi), 'autocomplete');
    const fixture = TestBed.createComponent(PlacesPage);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
    const search = root.querySelector<HTMLInputElement>('#location-search')!;
    search.value = 'ab';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(autocomplete).not.toHaveBeenCalled();
  });
});
