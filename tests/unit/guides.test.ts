import { describe, expect, it } from 'vitest';
import { snapToGuides } from '@/lib/guides';

const canvas = { w: 1920, h: 1080 };

describe('snapToGuides', () => {
  it('nezaskočí, ak je všetko ďaleko', () => {
    const r = snapToGuides({ x: 300, y: 300, w: 200, h: 100 }, [{ x: 800, y: 700, w: 200, h: 100 }], canvas, 12);
    expect(r).toEqual({ dx: 0, dy: 0, guides: { x: [], y: [] } });
  });

  it('zaskočí ľavou hranou na ľavú hranu iného widgetu', () => {
    const r = snapToGuides({ x: 805, y: 300, w: 200, h: 100 }, [{ x: 800, y: 700, w: 200, h: 100 }], canvas, 12);
    expect(r.dx).toBe(-5);
    expect(r.guides.x).toEqual([800]);
  });

  it('zaskočí stredom na stred plátna', () => {
    const r = snapToGuides({ x: 862, y: 300, w: 200, h: 100 }, [], canvas, 12);
    // stred widgetu = 962, stred plátna = 960
    expect(r.dx).toBe(-2);
    expect(r.guides.x).toEqual([960]);
  });

  it('zaskočí pravou hranou na pravý okraj plátna', () => {
    const r = snapToGuides({ x: 1715, y: 300, w: 200, h: 100 }, [], canvas, 12);
    expect(r.dx).toBe(5);
    expect(r.guides.x).toEqual([1920]);
  });

  it('zaskočí vo zvislom smere nezávisle od vodorovného', () => {
    const r = snapToGuides({ x: 300, y: 693, w: 200, h: 100 }, [{ x: 800, y: 700, w: 200, h: 100 }], canvas, 12);
    expect(r.dx).toBe(0);
    expect(r.dy).toBe(7);
    expect(r.guides.y).toEqual([700]);
  });

  it('vyberie najbližšiu čiaru, nie prvú', () => {
    const r = snapToGuides({ x: 806, y: 300, w: 200, h: 100 }, [{ x: 800, y: 0, w: 50, h: 50 }, { x: 807, y: 0, w: 50, h: 50 }], canvas, 12);
    expect(r.dx).toBe(1);
    expect(r.guides.x).toEqual([807]);
  });
});
