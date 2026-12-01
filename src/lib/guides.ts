import type { Rect } from './geometry';

export interface Guides {
  /** Súradnice X zvislých pomocných čiar. */
  x: number[];
  /** Súradnice Y vodorovných pomocných čiar. */
  y: number[];
}

export interface GuideSnap {
  dx: number;
  dy: number;
  guides: Guides;
}

/** Najbližšie zaskočenie jednej osi: porovná hrany a stred presúvaného widgetu s čiarami cieľov. */
function snapAxis(points: number[], targets: number[], threshold: number): { delta: number; line: number } | null {
  let best: { delta: number; line: number } | null = null;
  for (const p of points) {
    for (const t of targets) {
      const d = t - p;
      if (Math.abs(d) <= threshold && (!best || Math.abs(d) < Math.abs(best.delta))) best = { delta: d, line: t };
    }
  }
  return best;
}

/**
 * Pri ťahaní widgetu zaskočí jeho ľavú/stredovú/pravú (hornú/stredovú/dolnú) hranu k hranám a stredom ostatných
 * widgetov a plátna. Vráti posun, ktorý treba pridať, a čiary, ktoré sa majú zobraziť.
 */
export function snapToGuides(moving: Rect, others: Rect[], canvas: { w: number; h: number }, threshold: number): GuideSnap {
  const xTargets = [0, canvas.w / 2, canvas.w];
  const yTargets = [0, canvas.h / 2, canvas.h];
  for (const o of others) {
    xTargets.push(o.x, o.x + o.w / 2, o.x + o.w);
    yTargets.push(o.y, o.y + o.h / 2, o.y + o.h);
  }
  const sx = snapAxis([moving.x, moving.x + moving.w / 2, moving.x + moving.w], xTargets, threshold);
  const sy = snapAxis([moving.y, moving.y + moving.h / 2, moving.y + moving.h], yTargets, threshold);
  return { dx: sx?.delta ?? 0, dy: sy?.delta ?? 0, guides: { x: sx ? [sx.line] : [], y: sy ? [sy.line] : [] } };
}
