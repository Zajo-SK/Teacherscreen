import { describe, expect, it } from 'vitest';
import type { Question } from '@/lib/games';
import { LOCK_MS, answer, finishTimed, newRace, restartRace, ropePosition, startRace, timeIsUp, type TimedRules } from '@/lib/race';

/** Jednoduchá, predvídateľná otázka: správna odpoveď je vždy „ok“. */
let n = 0;
const make = (): Question => ({ prompt: `q${n++}`, options: ['ok', 'zle1', 'zle2', 'zle3'], answer: 'ok' });

describe('súťaž – pravidlá', () => {
  it('začína v stave „pripravení“ a nikto nemôže odpovedať, kým sa nezačne', () => {
    const s = newRace(2, make);
    expect(s.phase).toBe('ready');
    expect(s.players).toHaveLength(2);
    expect(answer(s, 0, 'ok', 100, make, 5)).toBe(s); // bez zmeny
  });

  it('po štarte správna odpoveď posunie hráča a dá mu novú otázku', () => {
    let s = startRace(newRace(2, make), 1000);
    const before = s.players[0]!.question.prompt;
    s = answer(s, 0, 'ok', 1500, make, 5);
    expect(s.players[0]!.progress).toBe(1);
    expect(s.players[1]!.progress).toBe(0);
    expect(s.players[0]!.question.prompt).not.toBe(before);
  });

  it('zlá odpoveď hráča na chvíľu zdrží a neposunie ho', () => {
    let s = startRace(newRace(2, make), 1000);
    s = answer(s, 0, 'zle1', 2000, make, 5);
    expect(s.players[0]!.progress).toBe(0);
    expect(s.players[0]!.wrong).toEqual(['zle1']);
    expect(s.players[0]!.lockedUntil).toBe(2000 + LOCK_MS);
    // počas zdržania sa odpoveď ignoruje (aj správna)
    const same = answer(s, 0, 'ok', 2000 + LOCK_MS - 1, make, 5);
    expect(same).toBe(s);
    // po uplynutí sa dá odpovedať
    const next = answer(s, 0, 'ok', 2000 + LOCK_MS, make, 5);
    expect(next.players[0]!.progress).toBe(1);
  });

  it('zdržanie jedného hráča nebráni druhému', () => {
    let s = startRace(newRace(2, make), 0);
    s = answer(s, 0, 'zle1', 100, make, 5);
    s = answer(s, 1, 'ok', 150, make, 5);
    expect(s.players[1]!.progress).toBe(1);
  });

  it('rovnakú zlú možnosť nemožno zvoliť dvakrát v jednej otázke', () => {
    let s = startRace(newRace(1, make), 0);
    s = answer(s, 0, 'zle1', 100, make, 5);
    const again = answer(s, 0, 'zle1', 100 + LOCK_MS + 10, make, 5);
    expect(again).toBe(s);
  });

  it('vyhráva ten, kto prvý dosiahne cieľ; potom už nikto neodpovedá', () => {
    let s = startRace(newRace(3, make), 0);
    let t = 100;
    for (let i = 0; i < 3; i++) s = answer(s, 1, 'ok', (t += 50), make, 3);
    expect(s.phase).toBe('done');
    expect(s.winner).toBe(1);
    expect(s.finishedAt).toBe(t);
    s = answer(s, 0, 'ok', t + 10, make, 3); // už po konci
    expect(s.players[0]!.progress).toBe(0);
    expect(s.winner).toBe(1);
  });

  it('dvaja hráči: rozhoduje, kto je v cieli skôr, nie kto začal', () => {
    let s = startRace(newRace(2, make), 0);
    s = answer(s, 0, 'ok', 10, make, 2);
    s = answer(s, 1, 'ok', 20, make, 2);
    s = answer(s, 1, 'ok', 30, make, 2);
    expect(s.winner).toBe(1);
  });

  it('jeden hráč: súťaž skončí, keď dokončí všetky úlohy', () => {
    let s = startRace(newRace(1, make), 0);
    for (let i = 0; i < 4; i++) s = answer(s, 0, 'ok', 100 + i, make, 4);
    expect(s.phase).toBe('done');
    expect(s.winner).toBe(0);
  });

  it('nezmyselný hráč alebo možnosť stav nemení', () => {
    const s = startRace(newRace(2, make), 0);
    expect(answer(s, 5, 'ok', 10, make, 3)).toBe(s);
    expect(answer(s, -1, 'ok', 10, make, 3)).toBe(s);
  });

  it('nová súťaž vynuluje postup, ale zachová počet hráčov', () => {
    let s = startRace(newRace(3, make), 0);
    s = answer(s, 2, 'ok', 10, make, 1);
    const r = restartRace(s, make);
    expect(r.phase).toBe('ready');
    expect(r.players).toHaveLength(3);
    expect(r.players.every((p) => p.progress === 0 && p.wrong.length === 0 && p.lockedUntil === 0)).toBe(true);
    expect(r.winner).toBeNull();
  });

  it('počet hráčov sa obmedzí na 1 až 4', () => {
    expect(newRace(0, make).players).toHaveLength(1);
    expect(newRace(9, make).players).toHaveLength(4);
  });
});

describe('preťahovanie lanom', () => {
  it('lano sa posúva podľa náskoku a vyhráva ten, kto ho pretiahne o cieľ', () => {
    let s = startRace(newRace(2, make), 0);
    expect(ropePosition(s, 3)).toBe(0);
    s = answer(s, 0, 'ok', 10, make, 3, true);
    expect(ropePosition(s, 3)).toBeCloseTo(-1 / 3);
    s = answer(s, 1, 'ok', 20, make, 3, true);
    expect(ropePosition(s, 3)).toBe(0); // vyrovnané
    expect(s.phase).toBe('playing');
    for (let i = 0; i < 3; i++) s = answer(s, 1, 'ok', 30 + i, make, 3, true);
    expect(s.phase).toBe('done');
    expect(s.winner).toBe(1);
    expect(ropePosition(s, 3)).toBe(1);
  });

  it('celkový postup nerozhoduje, iba náskok', () => {
    let s = startRace(newRace(2, make), 0);
    for (let i = 0; i < 5; i++) {
      s = answer(s, 0, 'ok', 10 + i, make, 3, true);
      s = answer(s, 1, 'ok', 10 + i, make, 3, true);
    }
    expect(s.phase).toBe('playing'); // 5 : 5, žiadny náskok
    expect(ropePosition(s, 3)).toBe(0);
  });

  it('pri inom počte hráčov ako 2 je poloha lana 0', () => {
    expect(ropePosition(startRace(newRace(3, make), 0), 3)).toBe(0);
  });
});


describe('hra na čas – body', () => {
  const rules: TimedRules = { seconds: 60, right: 2, wrong: 1 };
  const play = () => startRace(newRace(2, make), 1000);

  it('správna odpoveď dá +2 body a hra nekončí počtom úloh', () => {
    let s = play();
    for (let i = 0; i < 30; i++) s = answer(s, 0, 'ok', 2000 + i, make, 3, false, rules);
    expect(s.phase).toBe('playing');
    expect(s.players[0]!.score).toBe(60);
  });

  it('chybná odpoveď uberie bod, ale pod nulu sa nejde', () => {
    let s = answer(play(), 0, 'ok', 2000, make, 5, false, rules); // 2 body
    s = answer(s, 0, 'zle1', 3000, make, 5, false, rules);
    expect(s.players[0]!.score).toBe(1);
    s = answer(s, 0, 'zle2', 3000 + LOCK_MS + 1, make, 5, false, rules);
    expect(s.players[0]!.score).toBe(0);
    s = answer(s, 0, 'zle3', 6000, make, 5, false, rules);
    expect(s.players[0]!.score).toBe(0);
  });

  it('po uplynutí času vyhráva ten, kto má viac bodov', () => {
    let s = play();
    s = answer(s, 1, 'ok', 2000, make, 5, false, rules);
    expect(timeIsUp(s, 1000 + 59_999, rules)).toBe(false);
    expect(timeIsUp(s, 1000 + 60_000, rules)).toBe(true);
    s = finishTimed(s, 61_000);
    expect(s.phase).toBe('done');
    expect(s.winner).toBe(1);
    expect(s.tie).toBe(false);
  });

  it('pri rovnosti bodov je remíza a nikto nepripíše výhru', () => {
    const s = finishTimed(play(), 61_000);
    expect(s.winner).toBeNull();
    expect(s.tie).toBe(true);
  });

  it('jeden hráč vždy vyhrá (nie remíza)', () => {
    const s = finishTimed(startRace(newRace(1, make), 0), 61_000);
    expect(s.winner).toBe(0);
    expect(s.tie).toBe(false);
  });

  it('odpoveď po uplynutí času hru ukončí a nezapočíta sa', () => {
    const s = answer(play(), 0, 'ok', 1000 + 61_000, make, 5, false, rules);
    expect(s.phase).toBe('done');
    expect(s.players[0]!.score).toBe(0);
  });

  it('lano v hre na čas sa hýbe podľa rozdielu bodov', () => {
    let s = play();
    for (let i = 0; i < 5; i++) s = answer(s, 1, 'ok', 2000 + i, make, 5, true, rules);
    expect(ropePosition(s, 5, rules)).toBe(1);
  });
});
