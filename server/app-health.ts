import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const APP_ID = 'hobo';
export const APP_NAME = 'Hobo';
export const APP_ICON = '🗺️';
export const APP_WHAT = {
  en: 'Trip planner: places, trips, routes and variants',
  it: 'Pianificatore di viaggi: posti, viaggi, percorsi e varianti',
} as const;

export interface AppManifest {
  contract: 1;
  id: 'hobo';
  name: 'Hobo';
  icon: '🗺️';
  what: { en: string; it: string };
  version: string;
  source: { checkout: string; commit: string };
  address: string;
  runs: 'always';
  data: 'own';
}

export interface AppHealth {
  app: 'hobo';
  version: string;
  lastUse: string;
  busy: boolean;
}

export function readAppVersion(rootDir: string): string {
  const raw = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8')) as {
    version?: unknown;
  };
  if (typeof raw.version !== 'string' || !raw.version.trim())
    throw new Error('package.json has no version');
  return raw.version.trim();
}

export function appManifest(input: {
  version: string;
  checkout: string;
  commit: string;
  address: string;
}): AppManifest {
  if (!/^[0-9a-f]{40}$/.test(input.commit))
    throw new Error('git commit must be 40 lowercase hex digits');
  return {
    contract: 1,
    id: APP_ID,
    name: APP_NAME,
    icon: APP_ICON,
    what: { ...APP_WHAT },
    version: input.version,
    source: { checkout: input.checkout, commit: input.commit },
    address: input.address,
    runs: 'always',
    data: 'own',
  };
}

export function createHealthTracker(version: string, now: () => Date = () => new Date()) {
  let lastUse = now().toISOString();
  let activeWrites = 0;
  const beginBusy = () => {
    activeWrites++;
    let done = false;
    return () => {
      if (done) return;
      done = true;
      activeWrites--;
    };
  };
  return {
    snapshot: (): AppHealth => ({
      app: APP_ID,
      version,
      lastUse,
      busy: activeWrites > 0,
    }),
    markUsed: () => {
      lastUse = now().toISOString();
    },
    beginBusy,
    trackBusy: async <T>(work: () => Promise<T> | T): Promise<T> => {
      const end = beginBusy();
      try {
        return await work();
      } finally {
        end();
      }
    },
  };
}
