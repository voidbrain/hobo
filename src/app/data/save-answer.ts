import { firstValueFrom, throwError, timeout, TimeoutError, type Observable } from 'rxjs';

/** The answer to a save; it stops waiting after 30 seconds, because the page is not left while a save runs (B-021). */
export const saveAnswer = <T>(request: Observable<T>): Promise<T> =>
  firstValueFrom(request.pipe(timeout(30_000)));

/** The reading before a save got no answer: nothing was sent to be saved. */
export class UnreadError extends Error {}

/** As `saveAnswer`, for the reading before a save. */
export const readAnswer = <T>(request: Observable<T>): Promise<T> =>
  firstValueFrom(
    request.pipe(timeout({ each: 30_000, with: () => throwError(() => new UnreadError()) })),
  );

/** What to say when no answer came: the server may still have saved it. Null for any other error. */
export const noAnswer = (error: unknown, name: string): string | null =>
  error instanceof TimeoutError
    ? `No answer after 30 seconds: ${name} may or may not have been saved. Check in another tab before you save it again.`
    : null;
