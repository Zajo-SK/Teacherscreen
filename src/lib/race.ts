import type { Question } from './games';

/**
 * Pravidlá súťaže 1 až 4 hráčov (čistá logika bez Reactu, aby sa dala testovať). Každý hráč má vlastné otázky; správna
 * odpoveď ho posunie, zlá ho na chvíľu zdrží. Vyhráva ten, kto prvý dosiahne cieľ.
 */

/** Ako dlho je hráč po zlej odpovedi zdržaný (ms). */
export const LOCK_MS = 1200;
export const MAX_PLAYERS = 4;

export interface PlayerState {
  /** Počet správne vyriešených úloh. */
  progress: number;
  question: Question;
  /** Už vyskúšané zlé možnosti pri aktuálnej otázke. */
  wrong: string[];
  /** Do kedy (ms, Date.now) je hráč zdržaný. */
  lockedUntil: number;
}

export type Phase = 'ready' | 'playing' | 'done';

export interface RaceState {
  phase: Phase;
  players: PlayerState[];
  winner: number | null;
  startedAt: number;
  finishedAt: number;
}

const clampPlayers = (n: number) => Math.max(1, Math.min(MAX_PLAYERS, Math.round(n) || 1));

const freshPlayer = (make: () => Question): PlayerState => ({ progress: 0, question: make(), wrong: [], lockedUntil: 0 });

export function newRace(players: number, make: () => Question): RaceState {
  return { phase: 'ready', players: Array.from({ length: clampPlayers(players) }, () => freshPlayer(make)), winner: null, startedAt: 0, finishedAt: 0 };
}

export function startRace(state: RaceState, now: number): RaceState {
  if (state.phase !== 'ready') return state;
  return { ...state, phase: 'playing', startedAt: now };
}

/** Nová súťaž s rovnakým počtom hráčov a čerstvými otázkami. */
export function restartRace(state: RaceState, make: () => Question): RaceState {
  return newRace(state.players.length, make);
}

/** Nová otázka, ktorá nie je rovnaká ako predošlá (ak sa dá). */
function nextQuestion(prev: Question, make: () => Question): Question {
  let q = make();
  for (let i = 0; i < 6 && q.prompt === prev.prompt; i++) q = make();
  return q;
}

/**
 * Spracuje odpoveď hráča. Ak sa nič nemení (súťaž nebeží, hráč je zdržaný, možnosť už skúšal), vráti ten istý objekt.
 */
export function answer(state: RaceState, player: number, option: string, now: number, make: () => Question, goal: number, tug = false): RaceState {
  const p = state.players[player];
  if (state.phase !== 'playing' || !p) return state;
  if (now < p.lockedUntil || p.wrong.includes(option)) return state;

  const players = state.players.slice();
  if (option !== p.question.answer) {
    players[player] = { ...p, wrong: [...p.wrong, option], lockedUntil: now + LOCK_MS };
    return { ...state, players };
  }
  const progress = p.progress + 1;
  players[player] = { ...p, progress, question: nextQuestion(p.question, make), wrong: [], lockedUntil: 0 };
  // Preťahovanie lanom (2 hráči): rozhoduje náskok, nie celkový postup.
  const won = tug && players.length === 2 ? Math.abs(players[0]!.progress - players[1]!.progress) >= goal : progress >= goal;
  if (won) return { ...state, players, phase: 'done', winner: player, finishedAt: now };
  return { ...state, players };
}

/** Poloha lana pri preťahovaní: -1 (celé na strane hráča 1) až 1 (celé na strane hráča 2); 0 = stred. */
export function ropePosition(state: RaceState, goal: number): number {
  if (state.players.length !== 2 || goal <= 0) return 0;
  const lead = state.players[1]!.progress - state.players[0]!.progress;
  return Math.max(-1, Math.min(1, lead / goal));
}
