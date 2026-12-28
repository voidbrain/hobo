import { HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { firstValueFrom, type Observable } from 'rxjs';
import { filterPlaces, taxonomyValues } from '../../core/place-taxonomy';
import {
  addTripStop,
  customEndpoint,
  moveTripStop,
  daysApart,
  moveDate,
  moveTripDays,
  reconcileTripDays,
  stopsOutside,
  removeTripStop,
} from '../../core/trip';
import type { HoboSettings, Trip, TripDay, TripEndpoint, TripFields } from '../../core/trip';
import { homeCheck } from '../../core/home';
import type { Place } from '../../core/place';
import { buildTripExport, exportFileName, toGpx, toKml } from '../../core/trip-export';
import { describeExport, tripStops } from '../../core/trip-export-message';
import { formatDistanceKm } from '../../core/route-totals';
import { formatMinutes } from '../../core/time-spent';
import { whatIfDays } from '../../core/what-if';
import { noAnswer, saveAnswer } from '../../data/save-answer';
import { PlacesApi } from '../../data/places-api';
import { formatPointKey } from '../../maps/map-provider';
import type { RouteRequest, RouteResult } from '../../maps/map-provider';
import { MapsApi, MapsApiError } from '../../maps/maps-api';
import { MapView } from '../../maps/map-view';
import type { MapMarker } from '../../maps/map-view';
import {
  fetchMatrixLegs,
  fetchTripLegs,
  memoLeg,
  summarizeTripLegs,
  tripLegSpecs,
} from '../../maps/trip-legs';
import type { LegMemo, TripLeg, TripLegSpec } from '../../maps/trip-legs';
import { TripsApi } from '../../data/trips-api';
import { revealAlert } from '../reveal-alert';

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

const SAVE_RUNNING =
  'Nothing was saved yet: another trip is still being saved. Press Save trip again in a moment.';

@Component({
  selector: 'hobo-trips-page',
  imports: [FormField, MapView],
  templateUrl: './trips-page.html',
  styleUrl: './trips-page.scss',
})
export class TripsPage {
  private readonly tripsApi = inject(TripsApi);
  private readonly placesApi = inject(PlacesApi);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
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
  /** The form's start date, or the last one it had while the field holds none. */
  private readonly formStart = linkedSignal<string, string>({
    source: () => this.model().startDate,
    computation: (start, before) => start || (before?.value ?? ''),
  });
  /** What the form ties to a day moves with its start date: day 1 stays day 1 (F-042-T03). */
  private movesWithStart<T>(initial: T, move: (value: T, from: string, to: string) => T) {
    return linkedSignal<string, T>({
      source: this.formStart,
      computation: (start, before) => (before ? move(before.value, before.source, start) : initial),
    });
  }
  protected readonly savedDays = this.movesWithStart<TripDay[]>([], moveTripDays);
  protected readonly tripDays = computed(() =>
    reconcileTripDays(this.model().startDate, this.model().endDate, this.savedDays()),
  );
  protected readonly selectedDate = this.movesWithStart('', moveDate);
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
  /** What-if legs from the matrix call, with no route lines, kept apart from the plan's legs. */
  private readonly whatIfMemo: LegMemo = new Map();
  private readonly routesInFlight = new Map<string, Promise<RouteResult>>();
  private legRun = 0;
  protected readonly legs = signal<TripLeg[]>([]);
  protected readonly legError = signal('');
  /** True while legs are being asked for: a leg without metrics then reads as loading, not failed. */
  protected readonly legsLoading = signal(false);
  private readonly legSpecs = computed(() => {
    if (!this.editorOpen()) return [];
    const model = this.model();
    return tripLegSpecs(
      this.endpoint(model.fromChoice, model.fromCustomName, 'from'),
      this.endpoint(model.toChoice, model.toCustomName, 'to'),
      this.tripDays(),
      this.places(),
    );
  });

  /** Days the summary and the map show; none ticked is the whole trip (F-004-T03). */
  protected readonly shownDays = this.movesWithStart<string[]>([], (dates, from, to) =>
    dates.map((date) => moveDate(date, from, to)),
  );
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
  /** Start and end names for the printed itinerary (F-008-T02). */
  protected readonly endpointNames = computed(() => {
    const model = this.model();
    const name = (endpoint: TripEndpoint | null) => endpoint?.name || 'not set';
    return {
      from: name(this.endpoint(model.fromChoice, model.fromCustomName, 'from')),
      to: name(this.endpoint(model.toChoice, model.toCustomName, 'to')),
    };
  });
  /** The saved trip being edited; null for a new trip. */
  protected readonly editingTrip = computed(
    () => this.trips().find((trip) => trip.id === this.editingId()) ?? null,
  );
  /** `updatedAt` of the trip the form was filled from; `trips` may hold a newer one after a reload (B-020). */
  private openedVersion = '';
  /** Counts the forms opened and left: an answer that comes for an earlier one stays out of the open form (B-021). */
  private formRun = 0;
  /** The save that waits for its answer, its `formRun` and whether it was saved: the form takes one save at a time. */
  private saving: { run: number; saved: Promise<boolean> } | null = null;
  /** The trip Edit is reading again. */
  protected readonly opening = signal('');
  /** The server refused to write over a newer or deleted trip: the list is read again once the form is left. */
  private newerTrip = false;
  protected readonly variants = computed(() => this.editingTrip()?.variants ?? []);

  protected readonly exportNotes = signal(false);
  protected readonly exportStatus = signal('');
  /** What was read for the last export of `editing`; the page's own may be older, from before another tab changed it. */
  private readonly exportData = signal<{
    editing: Trip;
    trip: Trip;
    home: TripEndpoint | null;
    places: Place[];
  } | null>(null);
  private readonly exportHomeAndPlaces = computed(
    () => this.exportData() ?? { home: this.settings().home, places: this.places() },
  );
  private readonly isHome = computed(() => {
    const { home, places } = this.exportHomeAndPlaces();
    return homeCheck(home, places, formatPointKey);
  });
  protected readonly exportHasHome = computed(() => {
    const read = this.exportData();
    const editing = this.editingTrip();
    // Saved or switched to another plan since that export: the page's own is the newer one.
    const trip = read?.editing === editing ? read?.trip : editing;
    if (!trip) return false;
    return [trip.from, trip.to, ...tripStops(trip, this.exportHomeAndPlaces().places)].some(
      (spot) => spot && this.isHome()(spot),
    );
  });
  /**
   * Home goes into a file only when chosen: the file is made to be passed on (F-008-T08). The tick goes with its box:
   * home may leave the trip and come back, in another tab or with another plan.
   */
  protected readonly exportHome = linkedSignal({
    source: this.exportHasHome,
    computation: () => false,
  });
  /** Bumped when legs of the other variants arrive, so their totals are read again. */
  private readonly variantLegsVersion = signal(0);
  /** Each variant on the editor's dates and endpoints: the active one as edited, the others as saved. */
  private readonly variantPlans = computed(() => {
    if (!this.editorOpen()) return [];
    const model = this.model();
    const from = this.endpoint(model.fromChoice, model.fromCustomName, 'from');
    const to = this.endpoint(model.toChoice, model.toCustomName, 'to');
    const plans = this.planDays();
    return this.variants().map((variant, index) => {
      const days = reconcileTripDays(model.startDate, model.endDate, plans[index]!.days);
      return { variant, days, specs: tripLegSpecs(from, to, days, this.places()) };
    });
  });
  /** Whole-trip totals of each variant, side by side (F-006-T02). */
  protected readonly variantTotals = computed(() => {
    this.variantLegsVersion();
    this.legs();
    return this.variantPlans().map(({ variant, days, specs }) => ({
      id: variant.id,
      name: variant.name,
      totals: summarizeTripLegs(
        specs.map((spec) => memoLeg(spec, this.legMemo)),
        days,
        this.places(),
        [],
      ),
    }));
  });
  /** Every plan's days on the form's dates; a trip not saved yet has one plan without a name. */
  private readonly planDays = computed(() => {
    const trip = this.editingTrip();
    if (!trip) return [{ name: '', days: this.savedDays() }];
    return trip.variants.map(({ id, name, days }) => ({
      name,
      days:
        id === trip.activeVariantId
          ? this.savedDays()
          : moveTripDays(days, trip.startDate, this.formStart()),
    }));
  });
  /** Said before Save when the saved stops move with the start date (F-042-T03). */
  protected readonly datesNote = computed(() => {
    const trip = this.editingTrip();
    const days = trip ? daysApart(trip.startDate, this.formStart()) : 0;
    const plans = this.planDays();
    if (!days || !this.tripDays().length) return '';
    if (!plans.some((plan) => plan.days.some((day) => day.stops.length))) return '';
    const by = `${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} ${days > 0 ? 'later' : 'earlier'}`;
    const where = plans.length > 1 ? ', in every plan' : '';
    return `All stops move with the start date, ${by}: day 1 stays day 1${where}.`;
  });
  /** Said before Save: the stops past the form's last day, in any plan, which Save leaves out (F-042-T01). */
  protected readonly datesWarning = computed(() => {
    const { startDate, endDate } = this.model();
    const plans = this.planDays();
    const past = plans
      .map(({ name, days }) => ({ name, stops: stopsOutside(startDate, endDate, days) }))
      .filter(({ stops }) => stops.length);
    const count = past.reduce((sum, { stops }) => sum + stops.length, 0);
    if (count === 0) return '';
    const names = past
      .map(({ name, stops }) => {
        const places = stops.map((id) => this.placeName(id)).join(', ');
        return plans.length > 1 ? `${places} (${name})` : places;
      })
      .join('; ');
    return count === 1
      ? `1 stop is past the last day: ${names}. Saving removes it from the trip. To keep it, choose a later end date.`
      : `${count} stops are past the last day: ${names}. Saving removes them from the trip. To keep them, choose a later end date.`;
  });
  protected readonly hasStops = computed(() => this.tripDays().some((day) => day.stops.length));
  /** What-if scratch (F-005-T02): each day's stop order and the stops left out; null when closed. */
  protected readonly whatIf = this.movesWithStart<{
    order: Map<string, string[]>;
    omit: Set<string>;
  } | null>(
    null,
    (scratch, from, to) =>
      scratch && {
        order: new Map([...scratch.order].map(([date, ids]) => [moveDate(date, from, to), ids])),
        omit: scratch.omit,
      },
  );
  /** The scratch as days, or null when the editor's stops changed under it. */
  protected readonly whatIfScenario = computed(() => {
    const scratch = this.whatIf();
    if (!scratch) return null;
    try {
      return whatIfDays(this.tripDays(), scratch);
    } catch {
      return null;
    }
  });
  private readonly whatIfSpecs = computed(() => {
    const days = this.whatIfScenario();
    if (!days) return [];
    const model = this.model();
    return tripLegSpecs(
      this.endpoint(model.fromChoice, model.fromCustomName, 'from'),
      this.endpoint(model.toChoice, model.toCustomName, 'to'),
      days,
      this.places(),
    );
  });
  /** Whole-trip totals of the editor's plan and of the what-if, side by side. */
  protected readonly whatIfTotals = computed(() => {
    const days = this.whatIfScenario();
    if (!days) return null;
    this.variantLegsVersion();
    this.legs();
    return {
      plan: summarizeTripLegs(this.legs(), this.tripDays(), this.places(), []),
      whatIf: summarizeTripLegs(
        this.whatIfSpecs().map((spec) => {
          const leg = memoLeg(spec, this.legMemo);
          return leg.metrics ? leg : memoLeg(spec, this.whatIfMemo);
        }),
        days,
        this.places(),
        [],
      ),
    };
  });
  protected readonly shownRoutes = computed(() =>
    this.shown()
      .legs.map((leg) => leg.geometry)
      .filter((line) => line.length > 0),
  );

  constructor() {
    void this.load();
    inject(DestroyRef).onDestroy(() => this.formRun++);
    effect(() => {
      const specs = this.legSpecs();
      untracked(() => void this.loadLegs(specs));
    });
    effect(() => {
      const plans = this.variantPlans();
      if (plans.length < 2) return;
      untracked(() => void this.loadVariantLegs(plans.flatMap((plan) => plan.specs)));
    });
    effect(() => {
      const specs = this.whatIfSpecs();
      if (specs.length === 0) return;
      untracked(() => void this.loadWhatIfLegs(specs));
    });
  }

  /** Switches the plan being edited; refused while the current plan has unsaved stop changes. */
  protected async selectVariant(variantId: string): Promise<void> {
    const trip = this.editingTrip();
    if (!trip || variantId === trip.activeVariantId) return;
    if (this.stopsChanged(trip)) {
      this.status.set('Save or cancel your stop changes before switching plans.');
      return;
    }
    await this.applyVariantChange(
      this.tripsApi.setActiveVariant(trip.id, variantId, this.openedVersion),
    );
  }

  /** Copies the plan being edited into a new plan. */
  protected async copyVariant(): Promise<void> {
    const trip = this.editingTrip();
    if (!trip) return;
    if (this.stopsChanged(trip)) {
      this.status.set('Save or cancel your stop changes before copying the plan.');
      return;
    }
    await this.applyVariantChange(
      this.tripsApi.duplicateVariant(trip.id, trip.activeVariantId, this.openedVersion),
    );
  }

  /** Arrow keys, Home and End move between the plan tabs (manual activation). */
  protected onVariantTabKey(event: KeyboardEvent): void {
    const list = (event.target as HTMLElement).closest('[role="tablist"]');
    const tabs = [...(list?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [])];
    const index = tabs.indexOf(event.target as HTMLButtonElement);
    if (index < 0) return;
    const next =
      event.key === 'ArrowRight'
        ? (index + 1) % tabs.length
        : event.key === 'ArrowLeft'
          ? (index - 1 + tabs.length) % tabs.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? tabs.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    tabs[next]!.focus();
  }

  /** Opens a scratch copy of the stops; the plan changes only when it is applied. */
  protected startWhatIf(): void {
    const order = new Map(this.tripDays().map((day) => [day.date, [...day.stops]]));
    this.whatIf.set({ order, omit: new Set() });
    this.focusNext('#what-if-title');
  }

  protected moveWhatIfStop(date: string, index: number, offset: -1 | 1): void {
    const scratch = this.whatIf();
    const stops = scratch?.order.get(date);
    const target = index + offset;
    if (!scratch || !stops || target < 0 || target >= stops.length) return;
    const moved = [...stops];
    [moved[index], moved[target]] = [moved[target]!, moved[index]!];
    this.whatIf.set({ order: new Map(scratch.order).set(date, moved), omit: scratch.omit });
    this.status.set(
      `In the what-if, ${this.placeName(moved[target]!)} is now stop ${target + 1} of ${moved.length}.`,
    );
    this.focusStop(`.what-if-day[data-day="${date}"] .what-if-stop`, target, offset);
  }

  protected toggleWhatIfStop(placeId: string, event: Event): void {
    const scratch = this.whatIf();
    if (!scratch) return;
    const omit = new Set(scratch.omit);
    if ((event.target as HTMLInputElement).checked) omit.delete(placeId);
    else omit.add(placeId);
    this.whatIf.set({ order: scratch.order, omit });
  }

  /** Puts the what-if into the editor; Save trip keeps it. */
  protected applyWhatIf(): void {
    const days = this.whatIfScenario();
    if (!days) return;
    this.setDays(days);
    this.whatIf.set(null);
    this.status.set('What-if applied. Save the trip to keep it.');
    this.focusNext('#what-if-title');
  }

  protected discardWhatIf(): void {
    this.whatIf.set(null);
    this.status.set('What-if discarded. The plan is unchanged.');
    this.focusNext('#what-if-title');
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

  /** Opens the browser's print dialog; the print styles leave only the itinerary (F-008-T02). */
  protected print(): void {
    window.print();
  }

  /**
   * Downloads the saved trip as a file for a navigation app, and says what it holds (F-008-T08). The trip, home and
   * places are read again first: another tab may have changed them since this page was opened, and a home chosen there
   * must not slip into the file. The editor keeps its own trip, so nothing unsaved is lost (F-008-T11).
   */
  protected async exportTrip(format: 'gpx' | 'kml'): Promise<void> {
    const editing = this.editingTrip();
    if (!editing) return;
    this.exportStatus.set('Making the file…');
    const before = JSON.stringify(this.exportHomeAndPlaces().home);
    let trip: Trip;
    let home: TripEndpoint | null;
    let places: Place[];
    try {
      const [savedTrip, settings, saved] = await Promise.all([
        firstValueFrom(this.tripsApi.get(editing.id)),
        firstValueFrom(this.tripsApi.getSettings()),
        firstValueFrom(this.placesApi.list()),
      ]);
      trip = savedTrip;
      home = settings.home;
      places = saved;
    } catch (error) {
      const deleted = error instanceof HttpErrorResponse && error.status === 404;
      if (this.editingId() === editing.id)
        this.exportStatus.set(
          deleted
            ? 'No file was made: this trip has been deleted.'
            : 'No file was made: Hobo could not read the trip, home and places again. Try again.',
        );
      return;
    }
    if (this.editingTrip() !== editing) {
      // Another trip has its own message; this one was saved or switched to another plan.
      if (this.editingId() === editing.id)
        this.exportStatus.set(
          'No file was made: the trip changed while the file was being made. Try again.',
        );
      return;
    }
    this.exportData.set({ editing, trip, home, places });
    // A tick for one home is no yes for another.
    if (JSON.stringify(home) !== before) this.exportHome.set(false);

    const isHome = this.isHome();
    const includeHome = this.exportHome();
    const includeNotes = this.exportNotes();
    const built = buildTripExport(trip, places, includeHome ? undefined : isHome);
    const points = built.points.length;
    const changed =
      trip.updatedAt === this.openedVersion
        ? ''
        : ' The trip was changed elsewhere: this is the trip as saved now, not as you see it here.';
    if (!points) {
      const except = this.exportHasHome() && !includeHome ? ', except home' : '';
      this.exportStatus.set(
        `No file was made: this trip has no place with a location to export${except}.${changed}`,
      );
      return;
    }
    const file = exportFileName(trip.name, format);
    const [text, type] =
      format === 'gpx'
        ? [toGpx(built, { includeNotes }), 'application/gpx+xml']
        : [toKml(built, { includeNotes }), 'application/vnd.google-earth.kml+xml'];
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type }));
    link.download = file;
    link.click();
    // Not at once: the browser may still be reading it.
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    this.exportStatus.set(
      describeExport({ file, points, trip, places, home, isHome, includeHome, includeNotes }) +
        changed,
    );
  }

  protected startNew(): void {
    this.formRun++;
    this.opening.set('');
    this.whatIf.set(null);
    this.shownDays.set([]);
    this.error.set('');
    this.status.set('');
    this.editingId.set(null);
    this.model.set(emptyEditor());
    this.savedDays.set([]);
    this.selectedDate.set('');
    this.resetFilters();
    this.editorOpen.set(true);
    this.focusNext('#trip-form-title');
  }

  /** Opens the trip as saved now: NERV or another tab may have changed it since the page was loaded (B-021). */
  protected async editTrip(listed: Trip): Promise<void> {
    const run = ++this.formRun;
    this.opening.set(listed.id);
    const loaded = await this.load(run);
    if (run !== this.formRun) return;
    this.opening.set('');
    if (!loaded) return;
    const trip = this.trips().find(({ id }) => id === listed.id);
    if (!trip) {
      // The pressed button goes with its trip.
      this.pageTitle()?.nativeElement.focus();
      this.showError(`${listed.name} has been deleted.`);
      return;
    }
    this.exportData.set(null);
    this.exportNotes.set(false);
    this.exportHome.set(false);
    this.exportStatus.set('');
    this.whatIf.set(null);
    this.shownDays.set([]);
    this.error.set('');
    this.status.set('');
    this.editingId.set(trip.id);
    this.openedVersion = trip.updatedAt;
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
    this.focusNext('#trip-form-title');
  }

  protected cancel(): void {
    this.formRun++;
    this.legMemo.clear();
    this.whatIfMemo.clear();
    this.editorOpen.set(false);
    this.editingId.set(null);
    this.error.set('');
    this.pageTitle()?.nativeElement.focus();
    if (this.newerTrip) {
      this.newerTrip = false;
      void this.load();
    }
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
    this.setDays(addTripStop(this.tripDays(), date, placeId));
    const name = this.placeName(placeId);
    this.status.set(`${name} was added to ${date}.`);
  }

  protected removeStop(date: string, index: number): void {
    const placeId = this.tripDays().find((day) => day.date === date)?.stops[index];
    if (!placeId) return;
    this.setDays(removeTripStop(this.tripDays(), date, index));
    this.status.set(`${this.placeName(placeId)} was removed from ${date}.`);
    this.focusNext(`#day-${date}`);
  }

  protected moveStop(date: string, index: number, offset: -1 | 1): void {
    const day = this.tripDays().find((candidate) => candidate.date === date);
    const nextIndex = index + offset;
    if (!day || nextIndex < 0 || nextIndex >= day.stops.length) return;
    this.applyStopMove(date, index, date, nextIndex);
    this.focusStop(`[aria-labelledby="day-${date}"] .trip-stop`, nextIndex, offset);
  }

  protected moveStopToDay(fromDate: string, index: number, toDate: string): void {
    const target = this.tripDays().find((day) => day.date === toDate);
    if (!target) return;
    this.applyStopMove(fromDate, index, toDate, target.stops.length);
    // Not on the stop: a second Enter there would send it back.
    this.focusNext(`#day-${toDate}`);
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
    const run = this.formRun;
    this.error.set('');
    this.status.set('');
    try {
      const place = await firstValueFrom(this.placesApi.create({ name }));
      this.places.update((places) => [...places.filter(({ id }) => id !== place.id), place]);
      if (run !== this.formRun) {
        this.status.set(`${place.name} was created, but not added to a trip.`);
        return;
      }
      this.setDays(addTripStop(this.tripDays(), date, place.id));
      this.model.update((model) => ({ ...model, newPlaceName: '' }));
      this.status.set(`${place.name} was added to the trip.`);
      this.focusNext('#new-place-name');
    } catch {
      this.error.set('Could not create the place. Try again.');
    }
  }

  protected async save(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (this.saving) {
      if (this.saving.run !== this.formRun) this.showError(SAVE_RUNNING);
      return;
    }
    this.status.set('');
    this.saving = { run: this.formRun, saved: this.send() };
    await this.saving.saved;
    this.saving = null;
  }

  /** For the router: a save that fails after the page is left would tell nobody, so leaving waits for it (B-021). */
  canLeave(): boolean | Promise<boolean> {
    if (!this.saving) return true;
    this.status.set('Saving the trip before leaving…');
    return this.saving.saved;
  }

  /** Sends the form; false when it was not saved. */
  private async send(): Promise<boolean> {
    let done = false;
    await submit(this.editorForm, async () => {
      const model = this.model();
      const fields: TripFields = {
        name: model.name.trim(),
        startDate: model.startDate,
        endDate: model.endDate,
        from: this.endpoint(model.fromChoice, model.fromCustomName, 'from'),
        to: this.endpoint(model.toChoice, model.toCustomName, 'to'),
        days: this.tripDays(),
      };
      this.error.set('');
      const run = this.formRun;
      try {
        const id = this.editingId();
        const saved = id
          ? await saveAnswer(this.tripsApi.update(id, fields, this.openedVersion))
          : await saveAnswer(this.tripsApi.create(fields));
        done = true;
        // A reload may have listed the new trip before this answer came.
        this.trips.update((trips) =>
          trips.some((trip) => trip.id === saved.id)
            ? trips.map((trip) => (trip.id === saved.id ? saved : trip))
            : [...trips, saved],
        );
        if (run !== this.formRun) {
          this.status.set(`${saved.name} was saved.`);
          if (this.error() === SAVE_RUNNING) this.error.set('');
          return;
        }
        this.status.set('Trip saved.');
        this.formRun++;
        this.editorOpen.set(false);
        this.editingId.set(null);
        this.pageTitle()?.nativeElement.focus();
      } catch (error) {
        this.status.set('');
        const unanswered = noAnswer(error, fields.name);
        if (unanswered) {
          // It may have been saved: list it now, or once the open form is left.
          if (this.editorOpen()) this.newerTrip = true;
          else void this.load(run);
        }
        if (run !== this.formRun) {
          this.showError(unanswered ?? `${fields.name} was not saved.`);
          return;
        }
        this.showError(
          unanswered ??
            this.apiError(error) ??
            'Could not save the trip. Check its details and try again.',
        );
      }
    });
    return done;
  }

  /** Focuses the first of the selectors present once the page has changed: the pressed button may be gone (B-015). */
  private focusNext(...selectors: string[]): void {
    afterNextRender(
      () => {
        const root = this.host.nativeElement;
        selectors
          .map((selector) => root.querySelector<HTMLElement>(selector))
          .find((element) => element !== null)
          ?.focus();
      },
      { injector: this.injector },
    );
  }

  /** Keeps focus on the moved stop: the control that was pressed, or another one when it is now disabled. */
  private focusStop(stops: string, index: number, offset: -1 | 1): void {
    const stop = `${stops}:nth-child(${index + 1})`;
    this.focusNext(`${stop} [data-move="${offset}"]:enabled`, `${stop} button:enabled`);
  }

  private stopsChanged(trip: Trip): boolean {
    const model = this.model();
    const moved = moveTripDays(trip.days, trip.startDate, this.formStart());
    const saved = reconcileTripDays(model.startDate, model.endDate, moved);
    return JSON.stringify(saved) !== JSON.stringify(this.tripDays());
  }

  private async applyVariantChange(request: Observable<Trip>): Promise<void> {
    const run = this.formRun;
    this.error.set('');
    this.status.set('');
    try {
      const updated = await firstValueFrom(request);
      this.trips.update((trips) => trips.map((trip) => (trip.id === updated.id ? updated : trip)));
      if (run !== this.formRun) return;
      this.openedVersion = updated.updatedAt;
      this.savedDays.set(moveTripDays(updated.days, updated.startDate, this.formStart()));
      const active = updated.variants.find((variant) => variant.id === updated.activeVariantId);
      this.status.set(`Editing ${active?.name ?? 'the plan'}.`);
    } catch (error) {
      if (run !== this.formRun) return;
      this.showError(this.apiError(error) ?? 'Could not change the plan. Try again.');
    }
  }

  /** One request per leg while it is in flight: plans that share a leg wait for the same one (B-008). */
  private route(request: RouteRequest): Promise<RouteResult> {
    const key = JSON.stringify(request);
    const running = this.routesInFlight.get(key);
    if (running) return running;
    const route = firstValueFrom(this.mapsApi.route(request)).finally(() =>
      this.routesInFlight.delete(key),
    );
    this.routesInFlight.set(key, route);
    return route;
  }

  private async loadVariantLegs(specs: readonly TripLegSpec[]): Promise<void> {
    await fetchTripLegs(specs, (request) => this.route(request), this.legMemo);
    this.variantLegsVersion.update((version) => version + 1);
  }

  /** The legs neither memo has, in one matrix call; on failure they stay missing in the totals. */
  private async loadWhatIfLegs(specs: readonly TripLegSpec[]): Promise<void> {
    try {
      await fetchMatrixLegs(
        specs,
        (request) => firstValueFrom(this.mapsApi.matrix(request)),
        this.legMemo,
        this.whatIfMemo,
      );
    } catch {
      return;
    }
    this.variantLegsVersion.update((version) => version + 1);
  }

  private endpoint(choice: string, customName: string, side: 'from' | 'to'): TripEndpoint | null {
    if (choice === 'home') return this.settings().home;
    if (choice === 'none') return null;
    if (choice === 'custom') return customEndpoint(customName, this.editingTrip()?.[side] ?? null);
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

  private showError(message: string): void {
    this.error.set(message);
    revealAlert(this.host.nativeElement, this.injector);
  }

  private apiError(error: unknown): string | null {
    if (!(error instanceof HttpErrorResponse)) return null;
    if (error.status === 412) {
      this.newerTrip = true;
      return (
        'Nothing was saved: this trip was changed somewhere else after you opened it. What you typed is still here. ' +
        'To see the newer trip, cancel and edit it again; note first what you want to keep.'
      );
    }
    if (error.status === 404) {
      this.newerTrip = true;
      return 'Nothing was saved: this trip has been deleted. What you typed is still here.';
    }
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

  /** Takes the edited days; stops past the form's last day stay in it until Save, so a later end shows them. */
  private setDays(days: readonly TripDay[]): void {
    const shown = new Set(days.map((day) => day.date));
    this.savedDays.update((saved) => [...saved.filter((day) => !shown.has(day.date)), ...days]);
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
    this.setDays(moveTripStop(days, fromDate, fromIndex, toDate, toIndex));
    const stops = this.tripDays().find((day) => day.date === toDate)!.stops;
    const position = `stop ${Math.min(toIndex, stops.length - 1) + 1} of ${stops.length}`;
    const name = this.placeName(placeId);
    this.status.set(
      fromDate === toDate
        ? `${name} is now ${position}.`
        : `${name} moved to ${toDate}, ${position}.`,
    );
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
      (request) => this.route(request),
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

  /** With `run`, a failure is shown only while that form is still the one asked for. */
  private async load(run?: number): Promise<boolean> {
    try {
      const [trips, settings, places] = await Promise.all([
        firstValueFrom(this.tripsApi.list()),
        firstValueFrom(this.tripsApi.getSettings()),
        firstValueFrom(this.placesApi.list()),
      ]);
      this.trips.set(trips);
      this.settings.set(settings);
      this.places.set(places);
      return true;
    } catch {
      if (run === undefined || run === this.formRun)
        this.showError('Could not load trips and places. Try again.');
      return false;
    }
  }
}
