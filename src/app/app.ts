import { Component, computed, DestroyRef, DOCUMENT, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { BxAppHeader, type AppHeaderLink } from '@voidbrain/bricks/components';
import { filter, map } from 'rxjs';

const USE_PING_INTERVAL_MS = 60_000;

@Component({
  imports: [BxAppHeader, RouterOutlet],
  selector: 'hobo-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
  host: {
    '(document:visibilitychange)': 'syncPing()',
  },
})
export class App {
  private readonly router = inject(Router);
  protected readonly brand: AppHeaderLink = { id: 'home', label: 'Hobo', href: '/' };
  protected readonly links: readonly AppHeaderLink[] = [
    { id: 'places', label: 'Places', href: '/places' },
    { id: 'trips', label: 'Trips', href: '/trips' },
  ];
  private readonly address = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  /** The link of the page shown; none on a page that no link names. */
  protected readonly current = computed(
    () => this.links.find((l) => this.address().startsWith(l.href))?.id ?? '',
  );

  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.syncPing();
    this.destroyRef.onDestroy(() => this.stopPing());
  }

  protected go(link: AppHeaderLink): void {
    void this.router.navigateByUrl(link.href);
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
