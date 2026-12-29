import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders the brand link', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const brand = (fixture.nativeElement as HTMLElement).querySelector('header a[href="/"]');
    expect(brand?.textContent).toContain('Hobo');
  });

  it('links to places and trips from the main navigation', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('nav a[href="/places"]')?.textContent).toContain('Places');
    expect(root.querySelector('nav a[href="/trips"]')?.textContent).toContain('Trips');
  });
});

describe('App use ping (F-038-T01)', () => {
  let doc: Document;
  let visibility: DocumentVisibilityState;
  const spyFetch = () =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));
  let fetchSpy: ReturnType<typeof spyFetch>;

  const setVisibility = (state: DocumentVisibilityState) => {
    visibility = state;
    doc.dispatchEvent(new Event('visibilitychange'));
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    fetchSpy = spyFetch();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    }).compileComponents();
    doc = TestBed.inject(DOCUMENT);
    visibility = 'visible';
    Object.defineProperty(doc, 'visibilityState', {
      configurable: true,
      get: () => visibility,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(doc, 'visibilityState');
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('pings at once and every minute while the page is visible, and stops on destroy', () => {
    const fixture = TestBed.createComponent(App);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith('/app/ping', { method: 'POST', cache: 'no-store' });

    vi.advanceTimersByTime(59_999);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    vi.advanceTimersByTime(60_000);
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    fixture.destroy();
    vi.advanceTimersByTime(120_000);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it('does not ping while hidden, and resumes immediately when the page becomes visible', () => {
    visibility = 'hidden';
    const fixture = TestBed.createComponent(App);
    expect(fetchSpy).toHaveBeenCalledTimes(0);

    vi.advanceTimersByTime(120_000);
    expect(fetchSpy).toHaveBeenCalledTimes(0);

    setVisibility('visible');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(60_000);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    setVisibility('hidden');
    vi.advanceTimersByTime(120_000);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    fixture.destroy();
  });

  it('ignores a failed ping and keeps trying on the next minute', async () => {
    fetchSpy.mockRejectedValueOnce(new Error('offline'));
    const fixture = TestBed.createComponent(App);
    await Promise.resolve();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(60_000);
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    fixture.destroy();
  });
});
