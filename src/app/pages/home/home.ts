import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PlacesApi } from '../../data/places-api';
import { TripsApi } from '../../data/trips-api';

@Component({
  selector: 'hobo-home',
  imports: [RouterLink],
  template: `
    <h1>Plan a trip</h1>
    <p>Collect places, build trips, compare routes.</p>
    @if (failed()) {
      <p role="alert">
        Could not load your places and trips. Check that the Hobo server is running, then reload.
      </p>
    } @else if (empty()) {
      <p>Nothing here yet. <a routerLink="/places">Add your first place</a></p>
    } @else if (saved(); as saved) {
      <ul>
        <li>
          <a routerLink="/places">{{ saved.places }} {{ saved.places === 1 ? 'place' : 'places' }}</a>
        </li>
        <li>
          <a routerLink="/trips">{{ saved.trips }} {{ saved.trips === 1 ? 'trip' : 'trips' }}</a>
        </li>
      </ul>
    }
  `,
  styles: `
    a {
      color: var(--color-accent);
    }

    /* A finger needs 24 px, whatever the height of the letters. */
    li a {
      display: inline-block;
      min-height: 24px;
      line-height: 24px;
    }
  `,
})
export class Home {
  private readonly placesApi = inject(PlacesApi);
  private readonly tripsApi = inject(TripsApi);
  /** How many places and trips are saved; null until both are known. */
  protected readonly saved = signal<{ places: number; trips: number } | null>(null);
  protected readonly failed = signal(false);
  protected readonly empty = computed(() => {
    const saved = this.saved();
    return saved !== null && saved.places + saved.trips === 0;
  });

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const [places, trips] = await Promise.all([
        firstValueFrom(this.placesApi.list()),
        firstValueFrom(this.tripsApi.list()),
      ]);
      this.saved.set({ places: places.length, trips: trips.length });
    } catch {
      this.failed.set(true);
    }
  }
}
