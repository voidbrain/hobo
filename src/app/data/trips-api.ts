import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { HoboSettings, NewTripInput, Trip, TripPatch } from '../core/trip';

const TRIPS_BASE = '/api/trips';
const SETTINGS_BASE = '/api/settings';

const ifUnchanged = (readAt: string) => ({ headers: { 'if-match': `"${readAt}"` } });

/** Client service for trips and local home settings (`server/`, proxied at `/api` while developing). */
@Service()
export class TripsApi {
  private readonly http = inject(HttpClient);

  getSettings(): Observable<HoboSettings> {
    return this.http.get<HoboSettings>(SETTINGS_BASE);
  }

  updateSettings(patch: Partial<HoboSettings>): Observable<HoboSettings> {
    return this.http.patch<HoboSettings>(SETTINGS_BASE, patch);
  }

  list(): Observable<Trip[]> {
    return this.http.get<Trip[]>(TRIPS_BASE);
  }

  get(id: string): Observable<Trip> {
    return this.http.get<Trip>(`${TRIPS_BASE}/${encodeURIComponent(id)}`);
  }

  create(input: NewTripInput): Observable<Trip> {
    return this.http.post<Trip>(TRIPS_BASE, input);
  }

  /** `readAt` is the `updatedAt` of the trip as the caller read it: a trip changed since is not written, 412 (B-020). */
  update(id: string, patch: TripPatch, readAt: string): Observable<Trip> {
    return this.http.patch<Trip>(
      `${TRIPS_BASE}/${encodeURIComponent(id)}`,
      patch,
      ifUnchanged(readAt),
    );
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${TRIPS_BASE}/${encodeURIComponent(id)}`);
  }

  /** Copies variant `fromVariantId` into a new variant of the trip; answers the updated trip. `readAt`: see `update`. */
  duplicateVariant(
    tripId: string,
    fromVariantId: string,
    readAt: string,
    name?: string,
  ): Observable<Trip> {
    return this.http.post<Trip>(
      `${TRIPS_BASE}/${encodeURIComponent(tripId)}/variants`,
      { from: fromVariantId, ...(name === undefined ? {} : { name }) },
      ifUnchanged(readAt),
    );
  }

  renameVariant(tripId: string, variantId: string, name: string): Observable<Trip> {
    return this.http.patch<Trip>(this.variantUrl(tripId, variantId), { name });
  }

  /** `readAt`: see `update`. */
  setActiveVariant(tripId: string, variantId: string, readAt: string): Observable<Trip> {
    return this.http.patch<Trip>(
      this.variantUrl(tripId, variantId),
      { active: true },
      ifUnchanged(readAt),
    );
  }

  removeVariant(tripId: string, variantId: string): Observable<Trip> {
    return this.http.delete<Trip>(this.variantUrl(tripId, variantId));
  }

  private variantUrl(tripId: string, variantId: string): string {
    return `${TRIPS_BASE}/${encodeURIComponent(tripId)}/variants/${encodeURIComponent(variantId)}`;
  }
}
