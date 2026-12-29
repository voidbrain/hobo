import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ImageAttribution } from '../../core/place';
import { PlaceImages } from './place-images';

@Component({
  imports: [PlaceImages],
  template: `
    <hobo-place-images
      placeId="p-1"
      placeName="Lantern Hill"
      [images]="images()"
      [credits]="credits()"
      [error]="error()"
      (filesChosen)="chosen.set($event)"
      (imageRemoved)="removed.set($event)"
    />
  `,
})
class Host {
  readonly images = signal<readonly string[]>(['11111111-1111-1111-1111-111111111111.jpg']);
  readonly credits = signal<Readonly<Record<string, ImageAttribution>>>({});
  readonly error = signal('');
  readonly chosen = signal<File[]>([]);
  readonly removed = signal('');
}

describe('PlaceImages (F-002-T03)', () => {
  it('renders thumbnails with accessible alt text and emits chosen and removed files', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();

    const img: HTMLImageElement | null = fixture.nativeElement.querySelector('img.thumb');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toBe(
      '/api/places/p-1/images/11111111-1111-1111-1111-111111111111.jpg',
    );
    expect(img?.getAttribute('alt')).toBe('Lantern Hill photo 1');

    const removeBtn: HTMLButtonElement | null =
      fixture.nativeElement.querySelector('.remove button');
    expect(removeBtn?.getAttribute('aria-label')).toBe('Remove photo 1 of Lantern Hill');
    removeBtn?.click();
    expect(fixture.componentInstance.removed()).toBe('11111111-1111-1111-1111-111111111111.jpg');

    const fileInput: HTMLInputElement = fixture.nativeElement.querySelector('input[type="file"]');
    const sample = new File([new Uint8Array([1, 2, 3])], 'invented.png', { type: 'image/png' });
    Object.defineProperty(fileInput, 'files', { value: [sample] });
    fileInput.dispatchEvent(new Event('change'));
    expect(fixture.componentInstance.chosen()).toEqual([sample]);

    fixture.componentInstance.error.set('Unsupported image format.');
    await fixture.whenStable();
    const alert: HTMLElement | null = fixture.nativeElement.querySelector('[role="alert"]');
    expect(alert?.textContent?.trim()).toBe('Unsupported image format.');
  });

  it('clears the file input after a choice, so the same file can be chosen again (B-003)', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const fileInput: HTMLInputElement = fixture.nativeElement.querySelector('input[type="file"]');
    const sample = new File([new Uint8Array([1])], 'again.png', { type: 'image/png' });
    let value = 'C:\\fakepath\\again.png';
    Object.defineProperty(fileInput, 'files', { value: [sample] });
    Object.defineProperty(fileInput, 'value', {
      get: () => value,
      set: (v: string) => (value = v),
    });
    fileInput.dispatchEvent(new Event('change'));
    expect(fixture.componentInstance.chosen()).toEqual([sample]);
    expect(value).toBe('');
  });

  it('handles empty images list and cancelled/empty file selection cleanly', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.images.set([]);
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelectorAll('img.thumb').length).toBe(0);

    const fileInput: HTMLInputElement = fixture.nativeElement.querySelector('input[type="file"]');
    Object.defineProperty(fileInput, 'files', { value: [] });
    fileInput.dispatchEvent(new Event('change'));
    expect(fixture.componentInstance.chosen()).toEqual([]);
  });

  it('shows the credit under an image that has one, linked to its source (F-018-T04)', async () => {
    const fixture = TestBed.createComponent(Host);
    const [linked, plain, none] = ['a.jpg', 'b.png', 'c.webp'];
    fixture.componentInstance.images.set([linked, plain, none]);
    fixture.componentInstance.credits.set({
      [linked]: {
        source: 'Invented Commons',
        licence: 'CC BY-SA 4.0',
        author: 'Invented Photographer',
        url: 'https://images.example/hill',
      },
      [plain]: { source: 'Own photo', licence: 'All rights reserved', author: '', url: '' },
    });
    await fixture.whenStable();

    const items = [...(fixture.nativeElement as HTMLElement).querySelectorAll('li.item')];
    const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();
    expect(text(items[0]!.querySelector('.credit'))).toBe(
      'Invented Photographer · CC BY-SA 4.0 · Invented Commons',
    );
    const link = items[0]!.querySelector<HTMLAnchorElement>('.credit a');
    expect(link?.getAttribute('href')).toBe('https://images.example/hill');
    expect(link?.textContent?.trim()).toBe('Invented Commons');

    expect(text(items[1]!.querySelector('.credit'))).toBe('All rights reserved · Own photo');
    expect(items[1]!.querySelector('.credit a')).toBeNull();

    expect(items[2]!.querySelector('.credit')).toBeNull();
  });
});
