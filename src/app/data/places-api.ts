import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import type { Observable } from 'rxjs';
import type { ImageAttribution, Place, PlaceFields, PlacePatch } from '../core/place';
import type { TaxonomyKind } from '../core/place-taxonomy';
import { ifUnchanged } from './if-unchanged';

const BASE = '/api/places';

/** The one way the app reaches places: the local server (server/), proxied at /api while developing. */
@Service()
export class PlacesApi {
  private readonly http = inject(HttpClient);

  list(): Observable<Place[]> {
    return this.http.get<Place[]>(BASE);
  }

  get(id: string): Observable<Place> {
    return this.http.get<Place>(`${BASE}/${encodeURIComponent(id)}`);
  }

  /** A name is enough; the server validates and fills the rest. */
  create(fields: Pick<PlaceFields, 'name'> & PlacePatch): Observable<Place> {
    return this.http.post<Place>(BASE, fields);
  }

  /** `readAt` is the `updatedAt` of the place as the caller read it: a place changed since is not written, 412 (B-020). */
  update(id: string, patch: PlacePatch, readAt: string): Observable<Place> {
    return this.http.patch<Place>(`${BASE}/${encodeURIComponent(id)}`, patch, ifUnchanged(readAt));
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${BASE}/${encodeURIComponent(id)}`);
  }

  reassignTaxonomy(kind: TaxonomyKind, source: string, target: string | null): Observable<Place[]> {
    return this.http.post<Place[]>(`${BASE}/taxonomy`, { kind, source, target });
  }

  imageUrl(placeId: string, imageName: string): string {
    return `${BASE}/${encodeURIComponent(placeId)}/images/${encodeURIComponent(imageName)}`;
  }

  uploadImage(placeId: string, data: Blob, contentType?: string): Observable<Place> {
    const type = contentType || data.type || 'application/octet-stream';
    return this.http.post<Place>(`${BASE}/${encodeURIComponent(placeId)}/images`, data, {
      headers: { 'content-type': type },
    });
  }

  /** The credits of a place's images that have one, by image file name (F-018-T04). */
  imageCredits(placeId: string): Observable<Record<string, ImageAttribution>> {
    return this.http.get<Record<string, ImageAttribution>>(
      `${BASE}/${encodeURIComponent(placeId)}/attributions`,
    );
  }

  removeImage(placeId: string, imageName: string): Observable<void> {
    return this.http.delete<void>(this.imageUrl(placeId, imageName));
  }
}
