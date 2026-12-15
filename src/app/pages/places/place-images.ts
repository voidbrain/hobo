import { Component, input, output } from '@angular/core';
import type { ImageAttribution } from '../../core/place';

/**
 * Place photo picker and thumbnail strip. Tokens only; data flows via inputs and outputs.
 * An image with a credit shows it under the thumbnail: author, licence and source, linked when
 * it has a link (F-018-T04). The line is the credit's own words, so it reads the same in Italian and English.
 */
@Component({
  selector: 'hobo-place-images',
  template: `
    <div class="photos">
      <label class="picker">
        <span>Add photos</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          [disabled]="busy()"
          (change)="onFileChange($event)"
        />
      </label>

      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }

      @if (images().length > 0) {
        <ul class="grid">
          @for (name of images(); track name; let idx = $index) {
            <li class="item">
              <img
                class="thumb"
                [src]="imageSrc(name)"
                [alt]="placeName() + ' photo ' + (idx + 1)"
                width="120"
                height="90"
                loading="lazy"
              />
              @if (credits()[name]; as credit) {
                <p class="credit">
                  {{ byline(credit) }} ·
                  @if (credit.url) {
                    <a [href]="credit.url">{{ credit.source }}</a>
                  } @else {
                    {{ credit.source }}
                  }
                </p>
              }
              <button
                type="button"
                class="remove"
                [disabled]="busy()"
                [attr.aria-label]="'Remove photo ' + (idx + 1) + ' of ' + placeName()"
                (click)="imageRemoved.emit(name)"
              >
                Remove
              </button>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    .photos {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }
    .picker {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      font-size: var(--font-size-small);
      color: var(--color-text);
    }
    .error {
      margin: 0;
      font-size: var(--font-size-small);
      font-weight: 600;
      color: var(--color-danger);
    }
    .grid {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
    .item {
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
      padding: var(--space-1);
      border: 1px solid var(--color-border);
      border-radius: var(--radius);
      background: var(--color-surface);
    }
    .thumb {
      display: block;
      object-fit: cover;
      border-radius: var(--radius);
    }
    .credit {
      margin: 0;
      max-inline-size: 120px;
      overflow-wrap: anywhere;
      font-size: var(--font-size-small);
      color: var(--color-muted);
    }
    .credit a {
      color: var(--color-accent);
    }
    .remove {
      padding: var(--space-1) var(--space-2);
      border: 1px solid var(--color-border);
      border-radius: var(--radius);
      background: var(--color-surface);
      color: var(--color-text);
      font: inherit;
      font-size: var(--font-size-small);
      cursor: pointer;
    }
  `,
})
export class PlaceImages {
  readonly placeId = input.required<string>();
  readonly placeName = input.required<string>();
  readonly images = input<readonly string[]>([]);
  /** Credits by image file name; an image without one shows none. */
  readonly credits = input<Readonly<Record<string, ImageAttribution>>>({});
  readonly busy = input(false);
  readonly error = input<string>('');
  readonly filesChosen = output<File[]>();
  readonly imageRemoved = output<string>();

  protected byline(credit: ImageAttribution): string {
    return [credit.author, credit.licence].filter((part) => part !== '').join(' · ');
  }

  protected imageSrc(name: string): string {
    return `/api/places/${encodeURIComponent(this.placeId())}/images/${encodeURIComponent(name)}`;
  }

  protected onFileChange(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const files = inputEl.files ? Array.from(inputEl.files) : [];
    // Cleared so that choosing the same file again (a retry, or a removed photo) fires a change.
    inputEl.value = '';
    if (files.length > 0) {
      this.filesChosen.emit(files);
    }
  }
}
