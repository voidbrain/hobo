import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import type { Observable } from 'rxjs';

/** How the copy in the iCloud Drive folder stands (server/nightly-copy.ts). */
export interface BackupStatus {
  lastCopy: string | null;
  warning: string | null;
}

@Service()
export class BackupApi {
  private readonly http = inject(HttpClient);

  status(): Observable<BackupStatus | null> {
    return this.http.get<BackupStatus | null>('/api/backup');
  }
}
