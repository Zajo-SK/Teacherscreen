import { describe, expect, it } from 'vitest';
import { UI_SCALE_MAX, UI_SCALE_MIN, uiScale } from '@/lib/uiScale';

const base = { w: 600, h: 400 };

describe('uiScale', () => {
  it('pri predvolenej veľkosti je 1', () => {
    expect(uiScale(base, base)).toBe(1);
  });
  it('zmenší sa podľa užšieho rozmeru (aby sa obsah zmestil)', () => {
    expect(uiScale({ w: 300, h: 400 }, base)).toBe(0.5);
    expect(uiScale({ w: 600, h: 200 }, base)).toBe(0.5);
    expect(uiScale({ w: 300, h: 200 }, base)).toBe(0.5);
  });
  it('nezväčšuje sa: väčší widget má viac miesta, nie väčšie prvky', () => {
    expect(uiScale({ w: 1200, h: 800 }, base)).toBe(1);
    expect(uiScale({ w: 1200, h: 400 }, base)).toBe(1);
  });
  it('je ohraničený zdola aj zhora', () => {
    expect(uiScale({ w: 10, h: 10 }, base)).toBe(UI_SCALE_MIN);
    expect(uiScale({ w: 9000, h: 9000 }, base)).toBe(UI_SCALE_MAX);
    expect(UI_SCALE_MAX).toBe(1);
  });
  it('pri neplatných rozmeroch vráti 1', () => {
    expect(uiScale({ w: 0, h: 100 }, base)).toBe(1);
    expect(uiScale(base, { w: 0, h: 0 })).toBe(1);
    expect(uiScale({ w: NaN, h: 1 }, base)).toBe(1);
  });
});
