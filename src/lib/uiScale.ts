/**
 * Faktor mierky obsahu widgetu: pomer aktuálnej a predvolenej veľkosti (menší z rozmerov), aby sa tlačidlá, písmo, medzery
 * a ikony zmenšovali spolu s widgetom. Pri predvolenej a väčšej veľkosti je 1 (rozloženie sa nezväčšuje, widget má viac
 * miesta). Dolná hranica zabráni nečitateľne malým prvkom.
 */
export const UI_SCALE_MIN = 0.3;
export const UI_SCALE_MAX = 1;

export function uiScale(size: { w: number; h: number }, base: { w: number; h: number }): number {
  if (!(base.w > 0 && base.h > 0 && size.w > 0 && size.h > 0)) return 1;
  const f = Math.min(size.w / base.w, size.h / base.h);
  return Math.round(Math.min(UI_SCALE_MAX, Math.max(UI_SCALE_MIN, f)) * 1000) / 1000;
}
