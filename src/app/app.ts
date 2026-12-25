import { Component, DestroyRef, DOCUMENT, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

const USE_PING_INTERVAL_MS = 60_000;

@Component({
  imports: [RouterOutlet, RouterLink],
  selector: 'hobo-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
  host: {
    '(document:visibilitychange)': 'syncPing()',
  },
})
export class App {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.syncPing();
    this.destroyRef.onDestroy(() => this.stopPing());
  }

  protected syncPing(): void {
    if (this.document.visibilityState === 'visible') {
      if (this.timer === null) {
        this.ping();
        this.timer = setInterval(() => this.ping(), USE_PING_INTERVAL_MS);
      }
    } else {
      this.stopPing();
    }
  }

  private stopPing(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private ping(): void {
    void fetch('/app/ping', { method: 'POST', cache: 'no-store' }).catch(() => undefined);
  }
}
