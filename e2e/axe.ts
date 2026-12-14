import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

/** Axe findings on the page as it is now: serious and critical ones block, moderate ones are reported. */
export interface AxeFindings {
  blocking: string[];
  moderate: string[];
}

/** WCAG 2.2 A and AA on the page as it is now; map tiles are left out. Each finding starts with the rule id. */
export async function axeFindings(page: Page): Promise<AxeFindings> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .exclude('.leaflet-tile-pane')
    .analyze();
  const lines = (impacts: string[]) =>
    violations
      .filter((v) => impacts.includes(v.impact ?? ''))
      .map(
        (v) =>
          `${v.id} (${v.impact}): ${v.help} · ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
      );
  return { blocking: lines(['serious', 'critical']), moderate: lines(['moderate']) };
}
