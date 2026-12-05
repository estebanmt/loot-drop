import type { GameMode } from "@/config/game";

import { categoryWeight, type Category } from "./templates";

/** A small seeded random generator (mulberry32), so samples are reproducible. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * `count` categories picked without replacement. Each pick first draws a template, with probability
 * proportional to its facet weights (`categoryWeight`: keyword and theme templates are rare), then a category
 * of that template uniformly. Drawing templates first keeps big templates (Normal has hundreds of
 * "platform + year" categories) from crowding out the rest.
 */
export function sampleCategories(categories: readonly Category[], mode: GameMode, count: number, seed: number): Category[] {
  const random = seededRandom(seed);
  const byTemplate = new Map<string, Category[]>();
  for (const c of categories) byTemplate.set(c.templateId, [...(byTemplate.get(c.templateId) ?? []), c]);
  const picks: Category[] = [];
  while (picks.length < count && byTemplate.size) {
    const templates = [...byTemplate.entries()];
    const weights = templates.map(([, list]) => categoryWeight(list[0], mode));
    let r = random() * weights.reduce((a, b) => a + b, 0);
    let t = 0;
    while (t < templates.length - 1 && (r -= weights[t]) >= 0) t++;
    const [id, list] = templates[t];
    picks.push(list.splice(Math.floor(random() * list.length), 1)[0]);
    if (!list.length) byTemplate.delete(id);
  }
  return picks;
}
