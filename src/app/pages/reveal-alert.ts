import { afterNextRender, type Injector } from '@angular/core';

/** Scrolls the page's message into view once shown: it stands above a long form, or Save would seem to do nothing (B-020). */
export function revealAlert(page: HTMLElement, injector: Injector): void {
  afterNextRender(
    () => page.querySelector('[role="alert"]')?.scrollIntoView?.({ block: 'center' }),
    { injector },
  );
}
