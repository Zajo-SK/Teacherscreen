/**
 * Čistá logika hier pre 1. stupeň (matematika, slovenčina, pexeso). Bez Reactu a bez závislosti na prehliadači,
 * aby sa dala testovať. Každá funkcia berie voliteľný generátor náhody (`rand`) kvôli opakovateľným testom.
 */

export type Rand = () => number;

export interface Question {
  /** Text zadania (príklad, obrázok, slovo s medzerou…). */
  prompt: string;
  /** Možnosti na výber (vždy obsahujú `answer`, bez duplicít). */
  options: string[];
  answer: string;
}

const int = (rand: Rand, lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));

export function shuffle<T>(items: readonly T[], rand: Rand = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

// ---------------------------------------------------------------- Matematika

export type MathMode = 'add' | 'sub' | 'mix' | 'complete' | 'mul' | 'compare';

/** Štyri rôzne nezáporné možnosti: správna odpoveď a „blízke“ chyby (±1, ±2, chyba v desiatkach). */
function numericOptions(answer: number, rand: Rand, upper: number): string[] {
  const set = new Set<number>([answer]);
  const near = shuffle([answer - 1, answer + 1, answer - 2, answer + 2, answer + 10, answer - 10, answer + 3, answer - 3], rand);
  for (const c of near) {
    if (set.size >= 4) break;
    if (c >= 0 && c <= Math.max(upper, answer + 10)) set.add(c);
  }
  for (let guard = 0; set.size < 4 && guard < 200; guard++) set.add(int(rand, 0, Math.max(upper, answer + 4)));
  return shuffle([...set], rand).map(String);
}

export function mathQuestion(mode: MathMode, max: number, rand: Rand = Math.random): Question {
  switch (mode) {
    case 'sub': {
      const a = int(rand, 1, max);
      const b = int(rand, 0, a);
      return { prompt: `${a} − ${b} = ?`, answer: String(a - b), options: numericOptions(a - b, rand, max) };
    }
    case 'mix':
      return mathQuestion(rand() < 0.5 ? 'add' : 'sub', max, rand);
    case 'complete': {
      // „Doplň do 10 / 20“: max určuje cieľové číslo.
      const a = int(rand, 0, max);
      return { prompt: `${a} + ? = ${max}`, answer: String(max - a), options: numericOptions(max - a, rand, max) };
    }
    case 'mul': {
      // `max` = najväčší činiteľ (násobilka do 5 alebo do 10).
      const a = int(rand, 1, max);
      const b = int(rand, 1, max);
      return { prompt: `${a} × ${b} = ?`, answer: String(a * b), options: numericOptions(a * b, rand, max * max) };
    }
    case 'compare': {
      const useSum = rand() < 0.5;
      let left: string;
      let value: number;
      if (useSum) {
        const a = int(rand, 0, Math.floor(max / 2));
        const b = int(rand, 0, Math.floor(max / 2));
        left = `${a} + ${b}`;
        value = a + b;
      } else {
        value = int(rand, 0, max);
        left = String(value);
      }
      // Pravá strana je blízko, aby sa dalo trafiť aj „rovná sa“ (inak by padali takmer len < a >).
      const delta = [-2, -1, 0, 0, 1, 2][int(rand, 0, 5)]!;
      const right = Math.max(0, value + delta);
      const answer = value < right ? '<' : value > right ? '>' : '=';
      return { prompt: `${left} ? ${right}`, answer, options: ['<', '=', '>'] };
    }
    case 'add':
    default: {
      const a = int(rand, 0, max);
      const b = int(rand, 0, max - a);
      return { prompt: `${a} + ${b} = ?`, answer: String(a + b), options: numericOptions(a + b, rand, max) };
    }
  }
}

// ---------------------------------------------------------------- Slovenčina

export interface Word {
  emoji: string;
  word: string;
  /** Slabiky; po spojení dávajú slovo. Vynechané sú slová so slabikotvornými r, l (jednoznačné delenie). */
  syl: string[];
}

export const WORDS: readonly Word[] = [
  { emoji: '🍎', word: 'jablko', syl: ['jab', 'lko'] },
  { emoji: '🐱', word: 'mačka', syl: ['mač', 'ka'] },
  { emoji: '🌳', word: 'strom', syl: ['strom'] },
  { emoji: '🏠', word: 'dom', syl: ['dom'] },
  { emoji: '🚗', word: 'auto', syl: ['au', 'to'] },
  { emoji: '🐶', word: 'pes', syl: ['pes'] },
  { emoji: '🐟', word: 'ryba', syl: ['ry', 'ba'] },
  { emoji: '🌙', word: 'mesiac', syl: ['me', 'siac'] },
  { emoji: '🐴', word: 'kôň', syl: ['kôň'] },
  { emoji: '⭐', word: 'hviezda', syl: ['hviez', 'da'] },
  { emoji: '🍓', word: 'jahoda', syl: ['ja', 'ho', 'da'] },
  { emoji: '🥕', word: 'mrkva', syl: ['mrk', 'va'] },
  { emoji: '🚲', word: 'bicykel', syl: ['bi', 'cy', 'kel'] },
  { emoji: '🐘', word: 'slon', syl: ['slon'] },
  { emoji: '🦁', word: 'lev', syl: ['lev'] },
  { emoji: '🌸', word: 'kvet', syl: ['kvet'] },
  { emoji: '📖', word: 'kniha', syl: ['kni', 'ha'] },
  { emoji: '🏫', word: 'škola', syl: ['ško', 'la'] },
  { emoji: '✏️', word: 'ceruzka', syl: ['ce', 'ruz', 'ka'] },
  { emoji: '⚽', word: 'lopta', syl: ['lop', 'ta'] },
  { emoji: '🍌', word: 'banán', syl: ['ba', 'nán'] },
  { emoji: '🦋', word: 'motýľ', syl: ['mo', 'týľ'] },
  { emoji: '🐰', word: 'zajac', syl: ['za', 'jac'] },
  { emoji: '🍊', word: 'pomaranč', syl: ['po', 'ma', 'ranč'] },
  { emoji: '🚌', word: 'autobus', syl: ['au', 'to', 'bus'] },
  { emoji: '🍫', word: 'čokoláda', syl: ['čo', 'ko', 'lá', 'da'] },
  { emoji: '🎹', word: 'klavír', syl: ['kla', 'vír'] },
  { emoji: '🐢', word: 'korytnačka', syl: ['ko', 'ryt', 'nač', 'ka'] },
  { emoji: '🦆', word: 'kačica', syl: ['ka', 'či', 'ca'] },
  { emoji: '🍋', word: 'citrón', syl: ['ci', 'trón'] },
  { emoji: '🐝', word: 'včela', syl: ['vče', 'la'] },
  { emoji: '🐸', word: 'žaba', syl: ['ža', 'ba'] },
  { emoji: '🌽', word: 'kukurica', syl: ['ku', 'ku', 'ri', 'ca'] },
  { emoji: '🍐', word: 'hruška', syl: ['hruš', 'ka'] },
];

export interface IyItem {
  emoji: string;
  /** Slovo je `pre` + medzera + `post`, napr. „r_ba“. */
  pre: string;
  post: string;
  ans: 'i' | 'y' | 'í' | 'ý';
}

/** Iba jednoznačné slová, ktoré sa na 1. stupni učia (bez „výnimiek“ a cudzích slov). */
export const IY_ITEMS: readonly IyItem[] = [
  { emoji: '🐟', pre: 'r', post: 'ba', ans: 'y' },
  { emoji: '🐭', pre: 'm', post: 'š', ans: 'y' },
  { emoji: '🧀', pre: 's', post: 'r', ans: 'y' },
  { emoji: '🧼', pre: 'm', post: 'dlo', ans: 'y' },
  { emoji: '🍋', pre: 'k', post: 'slý', ans: 'y' },
  { emoji: '👅', pre: 'jaz', post: 'k', ans: 'y' },
  { emoji: '🌳', pre: 'l', post: 'pa', ans: 'i' },
  { emoji: '🦒', pre: 'ž', post: 'rafa', ans: 'i' },
  { emoji: '🎪', pre: 'c', post: 'rkus', ans: 'i' },
  { emoji: '🌰', pre: 'š', post: 'ška', ans: 'i' },
  { emoji: '🤫', pre: 't', post: 'cho', ans: 'i' },
  { emoji: '🦊', pre: 'l', post: 'ška', ans: 'í' },
  { emoji: '🧚', pre: 'v', post: 'la', ans: 'í' },
  { emoji: '🥣', pre: 'm', post: 'sa', ans: 'í' },
  { emoji: '🐂', pre: 'b', post: 'k', ans: 'ý' },
  { emoji: '🐦', pre: 's', post: 'korka', ans: 'ý' },
];

export type SlovakMode = 'first' | 'syllables' | 'iy';

const LETTERS = 'abcdefghijklmnoprstuvzčšž'.split('');

export function slovakQuestion(mode: SlovakMode, rand: Rand = Math.random): Question {
  if (mode === 'syllables') {
    const w = WORDS[int(rand, 0, WORDS.length - 1)]!;
    return { prompt: `${w.emoji} ${w.word}`, answer: String(w.syl.length), options: ['1', '2', '3', '4'] };
  }
  if (mode === 'iy') {
    const it = IY_ITEMS[int(rand, 0, IY_ITEMS.length - 1)]!;
    const long = it.ans === 'í' || it.ans === 'ý';
    return { prompt: `${it.emoji} ${it.pre}_${it.post}`, answer: it.ans, options: long ? ['í', 'ý'] : ['i', 'y'] };
  }
  // 'first': obrázok → prvé písmeno slova
  const w = WORDS[int(rand, 0, WORDS.length - 1)]!;
  const first = w.word[0]!;
  const others = shuffle(LETTERS.filter((l) => l !== first), rand).slice(0, 3);
  return { prompt: w.emoji, answer: first, options: shuffle([first, ...others], rand) };
}

// ---------------------------------------------------------------- Pexeso

export type MemorySet = 'math' | 'letters' | 'words';

export interface Card {
  id: number;
  /** Dvojica, do ktorej karta patrí (dve karty s rovnakým `pair` sa k sebe hodia). */
  pair: number;
  face: string;
}

const clampPairs = (n: number) => Math.max(2, Math.min(10, Math.round(n) || 2));
const MEMORY_LETTERS = 'ABCDEFHKLMNOPRSTUVZ'.split('');

export function memoryDeck(set: MemorySet, pairs: number, rand: Rand = Math.random): Card[] {
  const n = clampPairs(pairs);
  const couples: [string, string][] = [];
  if (set === 'letters') {
    for (const l of shuffle(MEMORY_LETTERS, rand).slice(0, n)) couples.push([l, l.toLowerCase()]);
  } else if (set === 'words') {
    for (const w of shuffle(WORDS, rand).slice(0, n)) couples.push([w.emoji, w.word]);
  } else {
    // Príklad ↔ výsledok; výsledky sú rôzne, aby bola dvojica vždy jednoznačná.
    const used = new Set<number>();
    for (let guard = 0; couples.length < n && guard < 1000; guard++) {
      const add = rand() < 0.5;
      const a = int(rand, 1, 12);
      const b = int(rand, 1, 12);
      const value = add ? a + b : a - b;
      if (value <= 0 || used.has(value)) continue;
      used.add(value);
      couples.push([`${a} ${add ? '+' : '−'} ${b}`, String(value)]);
    }
  }
  const cards: Card[] = couples.flatMap(([x, y], pair) => [
    { id: pair * 2, pair, face: x },
    { id: pair * 2 + 1, pair, face: y },
  ]);
  return shuffle(cards, rand);
}
