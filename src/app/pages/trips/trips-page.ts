import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { filterPlaces, taxonomyValues } from '../../core/place-taxonomy';
import { addTripStop, moveTripStop, reconcileTripDays, removeTripStop } from '../../core/trip';
import type { HoboSettings, Trip, TripDay, TripEndpoint, TripFields } from '../../core/trip';
import type { Place } from '../../core/place';
import { formatDistanceKm } from '../../core/route-totals';
import { formatMinutes } from '../../core/time-spent';
import { PlacesApi } from '../../data/places-api';
import { MapsApi, MapsApiError } from '../../maps/maps-api';
import { MapView } from '../../maps/map-view';
import type { MapMarker } from '../../maps/map-view';
import { fetchTripLegs, memoLeg, summarizeTripLegs, tripLegSpecs } from '../../maps/trip-legs';
import type { LegMemo, TripLeg, TripLegSpec } from '../../maps/trip-legs';
import { TripsApi } from '../../data/trips-api';

interface TripEditorModel {
  name: string;
  startDate: string;
  endDate: string;
  fromChoice: string;
  fromCustomName: string;
  toChoice: string;
  toCustomName: string;
  newPlaceName: string;
}

const emptyEditor = (): TripEditorModel => ({
  name: '',
  startDate: '',
  endDate: '',
  fromChoice: 'home',
  fromCustomName: '',
  toChoice: 'home',
  toCustomName: '',
  newPlaceName: '',
});

@Component({
  selector: 'hobo-trips-page',
  imports: [FormField, MapView],
  templateUrl: './trips-page.html',
  styleUrl: './trips-page.scss',
})
export class TripsPage {
  private readonly tripsApi = inject(TripsApi);
  private readonly placesApi = inject(PlacesApi);
  protected readonly trips = signal<Trip[]>([]);
  protected readonly places = signal<Place[]>([]);
  protected readonly settings = signal<HoboSettings>({ home: null });
  protected readonly editorOpen = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly model = signal<TripEditorModel>(emptyEditor());
  protected readonly editorForm = form(this.model, (path) => {
    required(path.name);
    required(path.startDate);
    required(path.endDate);
    required(path.fromCustomName, {
      when: ({ valueOf }) => valueOf(path.fromChoice) === 'custom',
    });
    required(path.toCustomName, {
      when: ({ valueOf }) => valueOf(path.toChoice) === 'custom',
    });
  });
  protected readonly savedDays = signal<TripDay[]>([]);
  protected readonly tripDays = computed(() =>
    reconcileTripDays(this.model().startDate, this.model().endDate, this.savedDays()),
  );
  protected readonly selectedDate = signal('');
  protected readonly activeDate = computed(() => {
    const days = this.tripDays();
    const selected = this.selectedDate();
    return days.some((day) => day.date === selected) ? selected : (days[0]?.date ?? '');
  });
  protected readonly placeSearch = signal('');
  protected readonly categoryFilter = signal('');
  protected readonly tagFilter = signal('');
  protected readonly categories = computed(() => taxonomyValues(this.places(), 'category'));
  protected readonly tags = computed(() => taxonomyValues(this.places(), 'tag'));
  protected readonly filteredPlaces = computed(() => {
    const query = this.placeSearch().trim().toLocaleLowerCase();
    return filterPlaces(this.places(), this.categoryFilter(), this.tagFilter()).filter((place) =>
      place.name.toLocaleLowerCase().includes(query),
    );
  });
  protected readonly pageTitle = viewChild<ElementRef<HTMLElement>>('pageTitle');
  protected readonly error = signal('');
  protected readonly status = signal('');
  private readonly draggedStop = signal<{ date: string; index: number } | null>(null);
  private readonly mapsApi = inject(MapsApi);
  private readonly legMemo: LegMemo = new Map();
  private legRun = 0;
  protected readonly legs = signal<TripLeg[]>([]);
  protected readonly legError = signal('');
  /** True while legs are being asked for: a leg without metrics then reads as loading, not failed. */
  protected readonly legsLoading = signal(false);
  private readonly legSpecs = computed(() => {
    if (!this.editorOpen()) return [];
    const model = this.model();
    return tripLegSpecs(
      this.endpoint(model.fromChoice, model.fromCustomName),
      this.endpoint(model.toChoice, model.toCustomName),
      this.tripDays(),
      this.places(),
    );
  });

  /** Days the summary and the map show; none ticked is the whole trip (F-004-T03). */
  protected readonly shownDays = signal<string[]>([]);
  protected readonly shown = computed(() => {
    const days = this.tripDays();
    // A ticked day the trip no longer has is dropped, so the summary never shows an empty filter.
    const ticked = this.shownDays().filter((date) => days.some((day) => day.date === date));
    return summarizeTripLegs(this.legs(), days, this.places(), ticked);
  });
  protected readonly shownMarkers = computed<MapMarker[]>(() => {
    const markers = new Map<string, MapMarker>();
    for (const leg of this.shown().legs) {
      markers.set(JSON.stringify([leg.from, leg.fromName]), {
        location: leg.from,
        label: leg.fromName,
      });
      markers.set(JSON.stringify([leg.to, leg.toName]), { location: leg.to, label: leg.toName });
    }
    return [...markers.values()];
  });
  protected readonly shownRoutes = computed(() =>
    this.shown()
      .legs.map((leg) => leg.geometry)
      .filter((line) => line.length > 0),
  );

  constructor() {
    void this.load();
    effect(() => {
      const specs = this.legSpecs();
      untracked(() => void this.loadLegs(specs));
    });
  }

  protected toggleShownDay(date: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.shownDays.update((days) =>
      checked ? [...days, date] : days.filter((candidate) => candidate !== date),
    );
  }

  protected showWholeTrip(): void {
    this.shownDays.set([]);
  }

  protected km(metres: number): string {
    return formatDistanceKm(metres);
  }

  protected duration(minutes: number): string {
    return formatMinutes(minutes);
  }

  protected dayLegs(date: string): TripLeg[] {
    return this.legs().filter((leg) => leg.day === date);
  }

  protected legText(leg: TripLeg): string {
    return leg.metrics
      ? `${formatDistanceKm(leg.metrics.distanceMetres)}, ${formatMinutes(leg.metrics.travelMinutes)}`
      : this.legsLoading()
        ? 'loading…'
        : 'not available';
  }

  protected startNew(): void {
    this.shownDays.set([]);
    this.error.set('');
    this.status.set('');
    this.editingId.set(null);
    this.model.set(emptyEditor());
    this.savedDays.set([]);
    this.selectedDate.set('');
    this.resetFilters();
    this.editorOpen.set(true);
  }

  protected editTrip(trip: Trip): void {
    this.shownDays.set([]);
    this.error.set('');
    this.status.set('');
    this.editingId.set(trip.id);
    this.model.set({
      name: trip.name,
      startDate: trip.startDate,
      endDate: trip.endDate,
      fromChoice: this.endpointChoice(trip.from),
      fromCustomName: this.isCustomEndpoint(trip.from) ? trip.from.name : '',
      toChoice: this.endpointChoice(trip.to),
      toCustomName: this.isCustomEndpoint(trip.to) ? trip.to.name : '',
      newPlaceName: '',
    });
    this.savedDays.set(trip.days);
    this.selectedDate.set(trip.startDate);
    this.resetFilters();
    this.editorOpen.set(true);
  }

  protected cancel(): void {
    this.legMemo.clear();
    this.editorOpen.set(false);
    this.editingId.set(null);
    this.error.set('');
    this.pageTitle()?.nativeElement.focus();
  }

  protected setPlaceSearch(event: Event): void {
    this.placeSearch.set((event.target as HTMLInputElement).value);
  }

  protected setCategoryFilter(event: Event): void {
    this.categoryFilter.set((event.target as HTMLSelectElement).value);
  }

  protected setTagFilter(event: Event): void {
    this.tagFilter.set((event.target as HTMLSelectElement).value);
  }

  protected setSelectedDate(event: Event): void {
    this.selectedDate.set((event.target as HTMLSelectElement).value);
  }

  protected addStop(placeId: string): void {
    const date = this.activeDate();
    if (!date) return;
    this.savedDays.set(addTripStop(this.tripDays(), date, placeId));
    const name = this.placeName(placeId);
    this.status.set(`${name} was added to ${date}.`);
  }

  protected removeStop(date: string, index: number): void {
    this.savedDays.set(removeTripStop(this.tripDays(), date, index));
  }

  protected moveStop(date: string, index: number, offset: -1 | 1): void {
    const day = this.tripDays().find((candidate) => candidate.date === date);
    const nextIndex = index + offset;
    if (!day || nextIndex < 0 || nextIndex >= day.stops.length) return;
    this.applyStopMove(date, index, date, nextIndex);
  }

  protected moveStopToDay(fromDate: string, index: number, toDate: string): void {
    const target = this.tripDays().find((day) => day.date === toDate);
    if (!target) return;
    this.applyStopMove(fromDate, index, toDate, target.stops.length);
  }

  protected startStopDrag(event: DragEvent, date: string, index: number): void {
    this.draggedStop.set({ date, index });
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', `${date}:${index}`);
    }
  }

  protected allowStopDrop(event: DragEvent): void {
    event.preventDefault();
  }

  protected dropStop(event: DragEvent, toDate: string, toIndex: number): void {
    event.preventDefault();
    event.stopPropagation();
    const source = this.draggedStop();
    this.draggedStop.set(null);
    if (!source) return;
    this.applyStopMove(source.date, source.index, toDate, toIndex);
  }

  protected placeName(id: string): string {
    return this.places().find((place) => place.id === id)?.name ?? 'Unknown place';
  }

  protected async createAndAddPlace(): Promise<void> {
    const name = this.model().newPlaceName.trim();
    const date = this.activeDate();
    this.error.set('');
    this.status.set('');
    try {
      const place = await firstValueFrom(this.placesApi.create({ name }));
      this.places.update((places) => [...places, place]);
      this.savedDays.set(addTripStop(this.tripDays(), date, place.id));
      this.model.update((model) => ({ ...model, newPlaceName: '' }));
      this.status.set(`${place.name} was added to the trip.`);
    } catch {
      this.error.set('Could not create the place. Try again.');
    }
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    this.status.set('');
    await submit(this.editorForm, async () => {
      const model = this.model();
      const fields: TripFields = {
        name: model.name.trim(),
        startDate: model.startDate,
        endDate: model.endDate,
        from: this.endpoint(model.fromChoice, model.fromCustomName),
        to: this.endpoint(model.toChoice, model.toCustomName),
        days: this.tripDays(),
      };
      this.error.set('');
      try {
        const id = this.editingId();
        const saved = id
          ? await firstValueFrom(this.tripsApi.update(id, fields))
          : await firstValueFrom(this.tripsApi.create(fields));
        this.trips.update((trips) =>
          id ? trips.map((trip) => (trip.id === saved.id ? saved : trip)) : [...trips, saved],
        );
        this.editorOpen.set(false);
        this.editingId.set(null);
        this.status.set('Trip saved.');
        this.pageTitle()?.nativeElement.focus();
      } catch (error) {
        this.error.set(
          this.apiError(error) ?? 'Could not save the trip. Check its details and try again.',
        );
      }
    });
  }

  private endpoint(choice: string, customName: string): TripEndpoint | null {
    if (choice === 'home') return this.settings().home;
    if (choice === 'none') return null;
    if (choice === 'custom') return { name: customName.trim(), location: null, placeId: null };
    const placeId = choice.slice('place:'.length);
    const place = this.places().find((candidate) => candidate.id === placeId)!;
    return { name: place.name, location: place.location, placeId: place.id };
  }

  private endpointChoice(endpoint: TripEndpoint | null): string {
    if (endpoint === null) return 'none';
    if (this.sameEndpoint(endpoint, this.settings().home)) return 'home';
    if (endpoint.placeId && this.places().some((place) => place.id === endpoint.placeId)) {
      return `place:${endpoint.placeId}`;
    }
    return 'custom';
  }

  private isCustomEndpoint(endpoint: TripEndpoint | null): endpoint is TripEndpoint {
    return endpoint !== null && this.endpointChoice(endpoint) === 'custom';
  }

  private sameEndpoint(left: TripEndpoint, right: TripEndpoint | null): boolean {
    return (
      right !== null &&
      left.name === right.name &&
      left.placeId === right.placeId &&
      left.location?.lat === right.location?.lat &&
      left.location?.lng === right.location?.lng
    );
  }

  private apiError(error: unknown): string | null {
    if (!(error instanceof HttpErrorResponse)) return null;
    const response = error.error as { errors?: unknown } | null;
    return Array.isArray(response?.errors) &&
      response.errors.every((message: unknown) => typeof message === 'string')
      ? (response.errors as string[]).join('. ')
      : null;
  }

  private resetFilters(): void {
    this.placeSearch.set('');
    this.categoryFilter.set('');
    this.tagFilter.set('');
  }

  private applyStopMove(
    fromDate: string,
    fromIndex: number,
    toDate: string,
    toIndex: number,
  ): void {
    const days = this.tripDays();
    const placeId = days.find((day) => day.date === fromDate)?.stops[fromIndex];
    if (!placeId) return;
    this.savedDays.set(moveTripStop(days, fromDate, fromIndex, toDate, toIndex));
    this.status.set(`${this.placeName(placeId)} moved to ${toDate}.`);
  }

  private async loadLegs(specs: readonly TripLegSpec[]): Promise<void> {
    const run = ++this.legRun;
    this.legs.set(specs.map((spec) => memoLeg(spec, this.legMemo)));
    if (specs.length === 0) {
      this.legError.set('');
      this.legsLoading.set(false);
      return;
    }
    this.legsLoading.set(true);
    const { legs, failure } = await fetchTripLegs(
      specs,
      (request) => firstValueFrom(this.mapsApi.route(request)),
      this.legMemo,
    );
    if (run !== this.legRun) return;
    this.legsLoading.set(false);
    this.legs.set(legs);
    this.legError.set(
      failure
        ? failure instanceof MapsApiError
          ? failure.userMessage
          : 'Could not load legs.'
        : '',
    );
  }

  private async load(): Promise<void> {
    try {
      const [trips, settings, places] = await Promise.all([
        firstValueFrom(this.tripsApi.list()),
        firstValueFrom(this.tripsApi.getSettings()),
        firstValueFrom(this.placesApi.list()),
      ]);
      this.trips.set(trips);
      this.settings.set(settings);
      this.places.set(places);
    } catch {
      this.error.set('Could not load trips and places. Try again.');
    }
  }
}
