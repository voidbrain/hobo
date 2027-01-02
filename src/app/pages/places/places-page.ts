import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { BxButton } from '@voidbrain/bricks/components';
import {
  Subject,
  catchError,
  distinctUntilChanged,
  firstValueFrom,
  map,
  of,
  switchMap,
  timer,
} from 'rxjs';
import type { ImageAttribution, Place, PlaceFields, PlacePatch } from '../../core/place';
import {
  filterPlaces,
  groupPlaces,
  reassignPlaceTaxonomy,
  taxonomyValues,
  validateTaxonomyChange,
  type PlaceGroupBy,
  type TaxonomyChange,
  type TaxonomyKind,
} from '../../core/place-taxonomy';
import type { TripEndpoint } from '../../core/trip';
import { noAnswer, readAnswer, saveAnswer, UnreadError } from '../../data/save-answer';
import { PlacesApi } from '../../data/places-api';
import { TripsApi } from '../../data/trips-api';
import type { GeocodeCandidate, MapPoint } from '../../maps/map-provider';
import { MapsApi, MapsApiError } from '../../maps/maps-api';
import { MapView, type MapMarker } from '../../maps/map-view';
import { revealAlert } from '../reveal-alert';
import { PlaceImages } from './place-images';

interface PlaceFormValue {
  name: string;
  description: string;
  category: string;
  tags: string;
  notes: string;
  privateNotes: string;
  timeSpent: string;
}

const emptyForm = (): PlaceFormValue => ({
  name: '',
  description: '',
  category: '',
  tags: '',
  notes: '',
  privateNotes: '',
  timeSpent: '',
});

const parseTags = (text: string): string[] =>
  text
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

const SAVE_RUNNING =
  'Nothing was saved yet: another place is still being saved. Press Save place again in a moment.';

/** A field changed in the form has another new value on the server. */
class NewerPlaceError extends Error {}

@Component({
  selector: 'hobo-places-page',
  imports: [BxButton, FormField, MapView, PlaceImages],
  templateUrl: './places-page.html',
  styleUrl: './places-page.scss',
})
export class PlacesPage {
  private readonly api = inject(PlacesApi);
  private readonly tripsApi = inject(TripsApi);
  private readonly mapsApi = inject(MapsApi);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly locationQueries = new Subject<string>();
  protected readonly places = signal<Place[]>([]);
  protected readonly loaded = signal(false);
  /** The owner's home: a saved place, or what is left of one that was deleted. */
  protected readonly home = signal<TripEndpoint | null>(null);
  protected readonly homePlace = computed(() =>
    this.places().find((place) => place.id === this.home()?.placeId),
  );
  protected readonly categoryFilter = signal('');
  protected readonly tagFilter = signal('');
  protected readonly groupBy = signal<PlaceGroupBy>('none');
  protected readonly visibleGroups = computed(() =>
    groupPlaces(
      filterPlaces(this.places(), this.categoryFilter(), this.tagFilter()),
      this.groupBy(),
    ),
  );
  protected readonly categories = computed(() => taxonomyValues(this.places(), 'category'));
  protected readonly tags = computed(() => taxonomyValues(this.places(), 'tag'));
  protected readonly taxonomyKind = signal<TaxonomyKind>('category');
  protected readonly taxonomySource = signal('');
  protected readonly taxonomyAction = signal<'rename' | 'merge' | 'delete'>('rename');
  protected readonly taxonomyTarget = signal('');
  protected readonly taxonomySources = computed(() =>
    taxonomyValues(this.places(), this.taxonomyKind()),
  );
  protected readonly taxonomyTargets = computed(() =>
    this.taxonomySources().filter((value) => value !== this.taxonomySource()),
  );
  protected readonly taxonomyStatus = signal('');
  protected readonly taxonomyError = signal('');
  protected readonly formOpen = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly editingPlace = computed(
    () => this.places().find((place) => place.id === this.editingId()) ?? null,
  );
  protected readonly placesTitle = viewChild<ElementRef<HTMLElement>>('placesTitle');
  protected readonly photosTitle = viewChild<ElementRef<HTMLElement>>('photosTitle');
  protected readonly error = signal('');
  protected readonly placeStatus = signal('');
  /** Counts the forms opened and left: an answer that comes for an earlier one stays out of the open form (B-021). */
  private formRun = 0;
  /** The save that waits for its answer, its `formRun` and whether it was saved: the form takes one save at a time. */
  private saving: { run: number; saved: Promise<boolean> } | null = null;
  protected readonly model = signal<PlaceFormValue>(emptyForm());
  protected readonly placeForm = form(this.model, (path) => required(path.name));
  protected readonly imagesBusy = signal(false);
  protected readonly imagesError = signal('');
  protected readonly imageCredits = signal<Readonly<Record<string, ImageAttribution>>>({});
  protected readonly location = signal<MapPoint | null>(null);
  /** The fields of the edited place as the form was opened with them, renames made here included. */
  private openedFields = this.formFields();
  /** The place itself as opened: the form can write it differently, as with a comma in a tag. */
  private openedPlace: Place | null = null;
  protected readonly locationLabel = signal('');
  protected readonly locationQuery = signal('');
  protected readonly suggestions = signal<GeocodeCandidate[]>([]);
  protected readonly searchError = signal('');
  protected readonly searchComplete = signal(false);
  protected readonly locationSearch = viewChild<ElementRef<HTMLInputElement>>('locationSearch');
  protected readonly locationSummary = computed(() => {
    const point = this.location();
    return point ? `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}` : '';
  });
  protected readonly locationMarkers = computed<readonly MapMarker[]>(() => {
    const point = this.location();
    return point ? [{ location: point, label: this.locationLabel() || 'Selected location' }] : [];
  });

  constructor() {
    void this.loadPlaces();
    void this.loadHome();
    this.locationQueries
      .pipe(
        distinctUntilChanged(),
        switchMap((query) => {
          const normalized = query.trim();
          if (normalized.length < 3) return of({ candidates: [], error: '' });
          return timer(250).pipe(
            switchMap(() => this.mapsApi.autocomplete(normalized, 5)),
            map((candidates) => ({ candidates, error: '' })),
            catchError((error: unknown) =>
              of({
                candidates: [],
                error:
                  error instanceof MapsApiError && error.code === 'missing_key'
                    ? 'Place search needs an OpenRouteService key. Add openRouteServiceApiKey to server/config.local.json; see README for setup.'
                    : error instanceof MapsApiError
                      ? `Could not search for places: ${error.userMessage}`
                      : 'Could not search for places. Check map settings and try again.',
              }),
            ),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ candidates, error }) => {
        this.suggestions.set(candidates);
        this.searchError.set(error);
        this.searchComplete.set(true);
      });
  }

  protected startNew(): void {
    this.formRun++;
    this.error.set('');
    this.placeStatus.set('');
    this.formOpen.set(true);
    this.editingId.set(null);
    this.model.set(emptyForm());
    this.location.set(null);
    this.locationLabel.set('');
    this.locationQuery.set('');
    this.suggestions.set([]);
    this.searchComplete.set(false);
    this.locationQueries.next('');
  }

  protected edit(place: Place): void {
    this.formRun++;
    this.error.set('');
    this.imagesError.set('');
    this.placeStatus.set('');
    this.formOpen.set(true);
    this.editingId.set(place.id);
    this.imageCredits.set({});
    void this.loadImageCredits(place.id);
    this.location.set(place.location);
    this.locationLabel.set(place.name);
    this.locationQuery.set('');
    this.suggestions.set([]);
    this.searchComplete.set(false);
    this.locationQueries.next('');
    this.model.set({
      name: place.name,
      description: place.description,
      category: place.category ?? '',
      tags: place.tags.join(', '),
      notes: place.notes,
      privateNotes: place.privateNotes,
      timeSpent: place.timeSpent ?? '',
    });
    this.openedFields = this.formFields();
    this.openedPlace = place;
  }

  /** A failed read leaves the photos without credits; the photos themselves still show. */
  private async loadImageCredits(placeId: string): Promise<void> {
    try {
      const credits = await firstValueFrom(this.api.imageCredits(placeId));
      if (this.editingId() === placeId) this.imageCredits.set(credits);
    } catch {
      return;
    }
  }

  /** Uploads the chosen files one after another, so each upload sees the images the previous one added. */
  protected async addImages(placeId: string, files: File[]): Promise<void> {
    this.imagesBusy.set(true);
    this.imagesError.set('');
    try {
      for (const file of files) {
        try {
          this.replacePlace(await firstValueFrom(this.api.uploadImage(placeId, file)));
        } catch {
          this.imagesError.set(
            `Could not add ${file.name}. Use a JPEG, PNG or WebP photo and try again.`,
          );
          return;
        }
      }
    } finally {
      this.imagesBusy.set(false);
    }
  }

  protected async removeImage(placeId: string, name: string): Promise<void> {
    this.imagesBusy.set(true);
    this.imagesError.set('');
    try {
      await firstValueFrom(this.api.removeImage(placeId, name));
      this.places.update((places) =>
        places.map((saved) =>
          saved.id === placeId
            ? { ...saved, images: saved.images.filter((image) => image !== name) }
            : saved,
        ),
      );
      // The pressed Remove button is gone: keep keyboard focus in the Photos section.
      this.photosTitle()?.nativeElement.focus();
    } catch {
      this.imagesError.set('Could not remove the photo. Try again.');
    } finally {
      this.imagesBusy.set(false);
    }
  }

  private replacePlace(saved: Place): void {
    this.places.update((places) => places.map((place) => (place.id === saved.id ? saved : place)));
  }

  protected cancel(): void {
    this.formRun++;
    this.error.set('');
    this.formOpen.set(false);
    this.editingId.set(null);
    this.locationQueries.next('');
    this.placesTitle()?.nativeElement.focus();
  }

  /** Makes the place home, or removes home with null. Saved trips keep the start and end they have. */
  protected async setHome(place: Place | null): Promise<void> {
    const before = this.homePlace()?.name ?? this.home()?.name;
    this.error.set('');
    this.placeStatus.set('');
    try {
      const home = place && { name: place.name, location: place.location, placeId: place.id };
      this.home.set((await firstValueFrom(this.tripsApi.updateSettings({ home }))).home);
      this.placeStatus.set(
        [
          place && `${place.name} is now home. New trips start and end there.`,
          place && !place.location && 'Add its location to get distances.',
          before &&
            `${before} is no longer home. Saved trips stay as they are. NERV can see it like any other place.`,
        ]
          .filter(Boolean)
          .join(' '),
      );
    } catch {
      this.error.set('Could not change home. Try again.');
    }
  }

  /** For a home whose place was deleted: its line goes away with the button, so focus moves on. */
  protected async removeLostHome(): Promise<void> {
    await this.setHome(null);
    if (!this.home()) this.placesTitle()?.nativeElement.focus();
  }

  protected async deletePlace(place: Place): Promise<void> {
    if (!globalThis.confirm(`Delete "${place.name}"? This cannot be undone.`)) return;
    this.error.set('');
    this.placeStatus.set('');
    try {
      await firstValueFrom(this.api.remove(place.id));
      this.places.update((places) => places.filter((saved) => saved.id !== place.id));
      if (this.editingId() === place.id) {
        this.editingId.set(null);
        this.formOpen.set(false);
      }
      this.placeStatus.set(`${place.name} was deleted.`);
      this.placesTitle()?.nativeElement.focus();
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        const response = error.error as { errors?: unknown } | null;
        if (
          Array.isArray(response?.errors) &&
          response.errors.every((message: unknown) => typeof message === 'string')
        ) {
          this.error.set((response.errors as string[]).join(' '));
          return;
        }
      }
      this.error.set(`Could not delete ${place.name}. Try again.`);
    }
  }

  protected searchLocation(event: Event): void {
    const query = (event.target as HTMLInputElement).value;
    this.locationQuery.set(query);
    this.searchComplete.set(false);
    this.locationQueries.next(query);
  }

  protected selectSuggestion(candidate: GeocodeCandidate): void {
    this.location.set(candidate.location);
    this.locationLabel.set(candidate.label);
    this.locationQuery.set(candidate.label);
    this.suggestions.set([]);
    this.searchError.set('');
    this.searchComplete.set(false);
    this.locationQueries.next('');
    this.locationSearch()?.nativeElement.focus();
  }

  protected pickLocation(point: MapPoint): void {
    this.location.set(point);
    this.locationLabel.set(this.model().name || 'Selected location');
    this.suggestions.set([]);
    this.searchError.set('');
    this.searchComplete.set(false);
    this.locationQueries.next('');
  }

  protected clearLocation(): void {
    this.location.set(null);
    this.locationLabel.set('');
    this.locationSearch()?.nativeElement.focus();
  }

  protected setCategoryFilter(event: Event): void {
    this.categoryFilter.set((event.target as HTMLSelectElement).value);
  }

  protected setTagFilter(event: Event): void {
    this.tagFilter.set((event.target as HTMLSelectElement).value);
  }

  protected setGroupBy(event: Event): void {
    this.groupBy.set((event.target as HTMLSelectElement).value as PlaceGroupBy);
  }

  protected setTaxonomyKind(event: Event): void {
    this.taxonomyKind.set((event.target as HTMLSelectElement).value as TaxonomyKind);
    this.taxonomySource.set('');
    this.taxonomyTarget.set('');
    this.taxonomyStatus.set('');
    this.taxonomyError.set('');
  }

  protected setTaxonomySource(event: Event): void {
    this.taxonomySource.set((event.target as HTMLSelectElement).value);
    this.taxonomyTarget.set('');
  }

  protected setTaxonomyAction(event: Event): void {
    this.taxonomyAction.set(
      (event.target as HTMLSelectElement).value as 'rename' | 'merge' | 'delete',
    );
    this.taxonomyTarget.set('');
  }

  protected setTaxonomyTarget(event: Event): void {
    this.taxonomyTarget.set((event.target as HTMLInputElement | HTMLSelectElement).value);
  }

  protected async applyTaxonomy(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const kind = this.taxonomyKind();
    const source = this.taxonomySource();
    const action = this.taxonomyAction();
    const target = this.taxonomyTarget().trim();
    if (!source) {
      this.taxonomyError.set(`Choose a ${kind} to update.`);
      return;
    }
    if (
      action === 'rename' &&
      (!target || target === source || this.taxonomySources().includes(target))
    ) {
      this.taxonomyError.set(
        this.taxonomySources().includes(target)
          ? 'That value already exists. Choose Merge instead.'
          : 'Enter a different name.',
      );
      return;
    }
    if (action === 'merge' && (!target || !this.taxonomyTargets().includes(target))) {
      this.taxonomyError.set(`Choose an existing ${kind} to merge into.`);
      return;
    }
    if (action === 'delete' && target && !this.taxonomyTargets().includes(target)) {
      this.taxonomyError.set(`Choose an existing ${kind} or leave the destination empty.`);
      return;
    }
    const checked = validateTaxonomyChange({ kind, source, target: target || null });
    if (!checked.ok) {
      this.taxonomyError.set(checked.errors.join('. '));
      return;
    }

    this.taxonomyError.set('');
    this.taxonomyStatus.set('');
    try {
      const changed = await firstValueFrom(
        this.api.reassignTaxonomy(checked.value.kind, checked.value.source, checked.value.target),
      );
      const updates = new Map(changed.map((place) => [place.id, place]));
      this.places.update((places) => places.map((place) => updates.get(place.id) ?? place));
      if (this.formOpen()) this.reassignForm(checked.value);
      if (kind === 'category' && this.categoryFilter() === source) {
        this.categoryFilter.set(target);
      }
      if (kind === 'tag' && this.tagFilter() === source) this.tagFilter.set(target);
      this.taxonomySource.set('');
      this.taxonomyTarget.set('');
      this.taxonomyStatus.set(`Updated ${changed.length} places.`);
    } catch {
      this.taxonomyError.set(`Could not update ${kind}s. Try again.`);
    }
  }

  /** Makes the same change in the open form, so saving it does not undo the change (B-011). */
  private reassignForm({ kind, source, target }: TaxonomyChange): void {
    this.model.update((model) => {
      const fields = { category: model.category.trim() || null, tags: parseTags(model.tags) };
      const changed = reassignPlaceTaxonomy(fields, kind, source, target);
      return changed
        ? { ...model, category: changed.category ?? '', tags: changed.tags.join(', ') }
        : model;
    });
    this.openedFields =
      reassignPlaceTaxonomy(this.openedFields, kind, source, target) ?? this.openedFields;
    this.openedPlace =
      this.openedPlace &&
      (reassignPlaceTaxonomy(this.openedPlace, kind, source, target) ?? this.openedPlace);
  }

  private formFields(): Omit<PlaceFields, 'images'> {
    const value = this.model();
    return {
      name: value.name,
      location: this.location(),
      description: value.description,
      category: value.category.trim() || null,
      tags: parseTags(value.tags),
      notes: value.notes,
      privateNotes: value.privateNotes,
      timeSpent: value.timeSpent
        ? (value.timeSpent as NonNullable<PlaceFields['timeSpent']>)
        : null,
    };
  }

  /** What differs from the form as opened, so a change made elsewhere meanwhile is kept (B-013). */
  private changedFields(fields: Omit<PlaceFields, 'images'>): PlacePatch {
    return Object.fromEntries(
      Object.entries(fields).filter(
        ([key, value]) =>
          JSON.stringify(value) !== JSON.stringify(this.openedFields[key as keyof typeof fields]),
      ),
    );
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.saving) {
      if (this.saving.run !== this.formRun) this.showError(SAVE_RUNNING);
      return;
    }
    this.placeStatus.set('');
    this.saving = { run: this.formRun, saved: this.send() };
    await this.saving.saved;
    this.saving = null;
  }

  /** For the router: a save that fails after the page is left would tell nobody, so leaving waits for it (B-021). */
  canLeave(): boolean | Promise<boolean> {
    if (!this.saving) return true;
    this.placeStatus.set('Saving the place before leaving…');
    return this.saving.saved;
  }

  /** Sends the form; false when it was not saved. */
  private async send(): Promise<boolean> {
    let done = false;
    await submit(this.placeForm, async () => {
      const fields = this.formFields();
      const run = this.formRun;
      try {
        const currentId = this.editingId();
        const saved = currentId
          ? await this.saveChanges(currentId, this.changedFields(fields))
          : await saveAnswer(this.api.create(fields));
        done = true;
        this.places.update((places) =>
          currentId
            ? places.map((place) => (place.id === saved.id ? saved : place))
            : [...places, saved],
        );
        this.placeStatus.set(`${saved.name} was saved.`);
        if (run !== this.formRun) {
          if (this.error() === SAVE_RUNNING) this.error.set('');
          return;
        }
        this.formRun++;
        this.editingId.set(null);
        this.formOpen.set(false);
        this.error.set('');
        this.placesTitle()?.nativeElement.focus();
      } catch (error) {
        this.placeStatus.set('');
        const unanswered = noAnswer(error, fields.name);
        if (unanswered || (error instanceof HttpErrorResponse && error.status === 412))
          void this.reloadPlaces();
        this.showError(
          unanswered ??
            (run === this.formRun ? this.saveError(error) : `${fields.name} was not saved.`),
        );
      }
    });
    return done;
  }

  private showError(message: string): void {
    this.error.set(message);
    revealAlert(this.host.nativeElement, this.injector);
  }

  /** Reads the place again first: what changed elsewhere stays, and a field changed on both sides is not written (B-020). */
  private async saveChanges(id: string, changes: PlacePatch): Promise<Place> {
    // Another form may be open when the answer comes: its fields say nothing about this place.
    const opened = this.openedPlace!;
    const now = await readAnswer(this.api.get(id));
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    const lost = (Object.keys(changes) as (keyof Omit<PlaceFields, 'images'>)[]).some(
      (key) => !same(now[key], opened[key]) && !same(now[key], changes[key]),
    );
    if (lost) {
      // For Edit after Cancel: the open form keeps what it was opened with.
      this.replacePlace(now);
      throw new NewerPlaceError();
    }
    return saveAnswer(this.api.update(id, changes, now.updatedAt));
  }

  private saveError(error: unknown): string {
    const status = error instanceof HttpErrorResponse ? error.status : 0;
    if (error instanceof NewerPlaceError || status === 412)
      return (
        'Nothing was saved: this place was changed somewhere else in the meantime. What you typed is still here. ' +
        'To see the newer place, cancel and edit it again; note first what you want to keep.'
      );
    if (error instanceof UnreadError)
      return 'Nothing was saved: no answer after 30 seconds. What you typed is still here. Try again.';
    if (status === 404)
      return 'Nothing was saved: this place has been deleted. What you typed is still here.';
    return 'Could not save the place. Try again.';
  }

  private async loadHome(): Promise<void> {
    try {
      this.home.set((await firstValueFrom(this.tripsApi.getSettings())).home);
    } catch {
      this.error.set('Could not load which place is home. Reload the page.');
    }
  }

  /** For Edit after a save that failed; when this fails too, the message about the save stays in view. */
  private async reloadPlaces(): Promise<void> {
    try {
      this.places.set(await firstValueFrom(this.api.list()));
    } catch {
      return;
    }
  }

  private async loadPlaces(): Promise<void> {
    try {
      this.places.set(await firstValueFrom(this.api.list()));
      this.loaded.set(true);
    } catch {
      this.error.set('Could not load places. Try again.');
    }
  }
}
