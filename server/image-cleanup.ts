import { existsSync, unlinkSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { SAFE_IMAGE_NAME } from '../src/app/core/place.ts';
import type { PlaceStore } from './store.ts';

/** Removes the image files that no place names any more, and their attributions. */
export function unlinkIfUnreferenced(
  store: PlaceStore,
  imagesDir: string | undefined,
  names: string[],
) {
  if (!imagesDir || names.length === 0) return;
  const stillReferenced = new Set(store.list().flatMap((p) => p.images));
  store.removeImageAttributions(names.filter((name) => !stillReferenced.has(name)));
  for (const name of names) {
    if (stillReferenced.has(name) || !SAFE_IMAGE_NAME.test(name)) continue;
    const file = resolve(imagesDir, name);
    if (file.startsWith(resolve(imagesDir) + sep) && existsSync(file)) {
      try {
        unlinkSync(file);
      } catch {
        // Ignore concurrent removal
      }
    }
  }
}
