import { describe, expect, it } from 'vitest';
import { IY_ITEMS, WORDS, mathQuestion, memoryDeck, shuffle, slovakQuestion, type MathMode, type Question } from '@/lib/games';

/** Opakovateľný „náhodný“ generátor (mulberry32), aby testy neboli závislé od náhody. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function expectValid(q: Question) {
  expect(q.options).toContain(q.answer);
  expect(new Set(q.options).size).toBe(q.options.length); // žiadne duplicity
}

describe('shuffle', () => {
  it('zachová prvky a nemení vstup', () => {
    const src = [1, 2, 3, 4, 5];
    const out = shuffle(src, seeded(1));
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(src).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('mathQuestion', () => {
  const rounds = Array.from({ length: 300 }, (_, i) => i + 1);

  it('sčítanie neprekročí limit a má 4 rôzne nezáporné možnosti', () => {
    for (const max of [10, 20, 100]) {
      for (const s of rounds) {
        const q = mathQuestion('add', max, seeded(s));
        expectValid(q);
        expect(q.options).toHaveLength(4);
        const m = q.prompt.match(/^(\d+) \+ (\d+) = \?$/);
        expect(m).not.toBeNull();
        expect(Number(m![1]) + Number(m![2])).toBe(Number(q.answer));
        expect(Number(q.answer)).toBeLessThanOrEqual(max);
        expect(q.options.every((o) => Number(o) >= 0)).toBe(true);
      }
    }
  });

  it('odčítanie nikdy nedáva záporný výsledok', () => {
    for (const max of [10, 20, 100]) {
      for (const s of rounds) {
        const q = mathQuestion('sub', max, seeded(s));
        expectValid(q);
        const m = q.prompt.match(/^(\d+) − (\d+) = \?$/);
        expect(m).not.toBeNull();
        expect(Number(m![1]) - Number(m![2])).toBe(Number(q.answer));
        expect(Number(q.answer)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('doplň do čísla: ? dopĺňa súčet presne', () => {
    for (const max of [10, 20]) {
      for (const s of rounds) {
        const q = mathQuestion('complete', max, seeded(s));
        expectValid(q);
        const m = q.prompt.match(/^(\d+) \+ \? = (\d+)$/);
        expect(m).not.toBeNull();
        expect(Number(m![1]) + Number(q.answer)).toBe(Number(m![2]));
        expect(Number(m![2])).toBe(max);
      }
    }
  });

  it('násobilka: činitele sú do limitu a výsledok sedí', () => {
    for (const max of [5, 10]) {
      for (const s of rounds) {
        const q = mathQuestion('mul', max, seeded(s));
        expectValid(q);
        const m = q.prompt.match(/^(\d+) × (\d+) = \?$/);
        expect(m).not.toBeNull();
        expect(Number(m![1])).toBeLessThanOrEqual(max);
        expect(Number(m![2])).toBeLessThanOrEqual(max);
        expect(Number(m![1]) * Number(m![2])).toBe(Number(q.answer));
      }
    }
  });

  it('porovnávanie: správne znamienko, 3 možnosti', () => {
    const seen = new Set<string>();
    for (const s of rounds) {
      const q = mathQuestion('compare', 20, seeded(s));
      expect(q.options).toEqual(['<', '=', '>']);
      const m = q.prompt.match(/^(.+) \? (\d+)$/);
      expect(m).not.toBeNull();
      const left = m![1]!.includes('+') ? m![1]!.split(' + ').reduce((a, b) => a + Number(b), 0) : Number(m![1]);
      const right = Number(m![2]);
      const expected = left < right ? '<' : left > right ? '>' : '=';
      expect(q.answer).toBe(expected);
      seen.add(q.answer);
    }
    expect(seen.size).toBe(3); // padajú všetky tri možnosti
  });

  it('mix dáva sčítanie aj odčítanie', () => {
    const ops = new Set<string>();
    for (const s of rounds) ops.add(mathQuestion('mix', 20, seeded(s)).prompt.includes('+') ? '+' : '−');
    expect(ops.size).toBe(2);
  });

  it('nevie nič o neznámom režime → bezpečne sčítanie', () => {
    const q = mathQuestion('nic' as MathMode, 10, seeded(3));
    expectValid(q);
    expect(q.prompt).toContain('+');
  });
});

describe('slovakQuestion', () => {
  it('zoznam slov je v poriadku: jedinečné slová a slabiky skladajú slovo', () => {
    expect(new Set(WORDS.map((w) => w.word)).size).toBe(WORDS.length);
    for (const w of WORDS) {
      expect(w.syl.join('')).toBe(w.word);
      expect(w.syl.length).toBeGreaterThanOrEqual(1);
      expect(w.syl.length).toBeLessThanOrEqual(4);
    }
  });

  it('prvé písmeno: správna odpoveď je prvé písmeno slova s obrázkom', () => {
    for (let s = 1; s <= 200; s++) {
      const q = slovakQuestion('first', seeded(s));
      expectValid(q);
      expect(q.options).toHaveLength(4);
      const w = WORDS.find((x) => x.emoji === q.prompt)!;
      expect(w).toBeDefined();
      expect(q.answer).toBe(w.word[0]);
    }
  });

  it('slabiky: odpoveď je počet slabík a možnosti sú 1–4', () => {
    for (let s = 1; s <= 200; s++) {
      const q = slovakQuestion('syllables', seeded(s));
      expect(q.options).toEqual(['1', '2', '3', '4']);
      const w = WORDS.find((x) => q.prompt === `${x.emoji} ${x.word}`)!;
      expect(w).toBeDefined();
      expect(q.answer).toBe(String(w.syl.length));
    }
  });

  it('i/y: slovo s medzerou sa po doplnení rovná správnemu slovu', () => {
    for (let s = 1; s <= 200; s++) {
      const q = slovakQuestion('iy', seeded(s));
      expectValid(q);
      expect(['i', 'y', 'í', 'ý']).toContain(q.answer);
      expect(q.options).toHaveLength(2);
      const item = IY_ITEMS.find((x) => q.prompt.includes(`${x.pre}_${x.post}`))!;
      expect(item).toBeDefined();
      expect(q.answer).toBe(item.ans);
    }
  });

  it('i/y: poznámky sú konzistentné (aspoň jedna položka každého druhu)', () => {
    for (const a of ['i', 'y', 'í', 'ý'] as const) expect(IY_ITEMS.some((x) => x.ans === a)).toBe(true);
    expect(IY_ITEMS.filter((x) => x.ans === 'y').length).toBeGreaterThan(2);
    expect(IY_ITEMS.filter((x) => x.ans === 'i').length).toBeGreaterThan(2);
  });
});

describe('memoryDeck', () => {
  for (const set of ['math', 'letters', 'words'] as const) {
    it(`${set}: každá dvojica má presne dve karty a tváre sú jedinečné`, () => {
      for (const pairs of [2, 6, 10]) {
        for (let s = 1; s <= 30; s++) {
          const deck = memoryDeck(set, pairs, seeded(s));
          expect(deck).toHaveLength(pairs * 2);
          const byPair = new Map<number, string[]>();
          deck.forEach((c) => byPair.set(c.pair, [...(byPair.get(c.pair) ?? []), c.face]));
          expect(byPair.size).toBe(pairs);
          for (const faces of byPair.values()) expect(faces).toHaveLength(2);
          expect(new Set(deck.map((c) => c.face)).size).toBe(deck.length); // žiadne dve karty nevyzerajú rovnako
          expect(new Set(deck.map((c) => c.id)).size).toBe(deck.length);
        }
      }
    });
  }

  it('math: príklad a výsledok sa naozaj rovnajú', () => {
    for (let s = 1; s <= 50; s++) {
      const deck = memoryDeck('math', 6, seeded(s));
      const byPair = new Map<number, string[]>();
      deck.forEach((c) => byPair.set(c.pair, [...(byPair.get(c.pair) ?? []), c.face]));
      for (const faces of byPair.values()) {
        const expr = faces.find((f) => f.includes('+') || f.includes('−'))!;
        const num = faces.find((f) => f !== expr)!;
        const m = expr.match(/^(\d+) ([+−]) (\d+)$/)!;
        const v = m[2] === '+' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3]);
        expect(v).toBe(Number(num));
      }
    }
  });

  it('počet dvojíc sa obmedzí na 2–10', () => {
    expect(memoryDeck('letters', 0, seeded(1))).toHaveLength(4);
    expect(memoryDeck('letters', 99, seeded(1))).toHaveLength(20);
  });
});
