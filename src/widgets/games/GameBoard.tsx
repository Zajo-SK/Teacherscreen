import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Play, RotateCcw, Trophy } from 'lucide-react';
import { t } from '@/i18n';
import { answer, finishTimed, newRace, restartRace, ropePosition, startRace, timeIsUp, type PlayerState, type RaceState } from '@/lib/race';
import type { WidgetProps } from '../types';
import { makeQuestion, timedRules, type GameConfig, type Theme } from './gameConfig';

const COLORS = ['#6d5dfc', '#ff6b81', '#12b886', '#f59f00'];
const ANIMALS = ['🐢', '🐇', '🦊', '🐸'];
const BALLOON_TINT = ['hue-rotate(250deg)', 'none', 'hue-rotate(160deg)', 'hue-rotate(40deg)'];

/* ------------------------------------------------------------------ Vizuály postupu */

function TrackVisual({ index, progress, goal }: { index: number; progress: number; goal: number }) {
  const pct = Math.min(1, progress / goal);
  return (
    <div data-testid="game-visual" aria-hidden style={{ position: 'relative', height: '1.5em', fontSize: 'min(13cqw, 10cqh)', lineHeight: 1 }}>
      <div style={{ position: 'absolute', left: 0, right: '1.1em', top: '50%', borderTop: '0.07em dashed color-mix(in srgb, currentColor 40%, transparent)' }} />
      <span style={{ position: 'absolute', right: 0, top: 0 }}>🏁</span>
      <span style={{ position: 'absolute', top: 0, left: `calc((100% - 2.2em) * ${pct})`, transition: 'left .45s ease-out' }}>{ANIMALS[index]}</span>
    </div>
  );
}

function BalloonsVisual({ index, progress, goal }: { index: number; progress: number; goal: number }) {
  return (
    <div data-testid="game-visual" aria-hidden style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.1em 0.15em', fontSize: goal > 12 ? 'min(8cqw, 7cqh)' : 'min(11cqw, 9cqh)', lineHeight: 1.1 }}>
      {Array.from({ length: goal }, (_, i) => {
        const popped = i < progress;
        const justPopped = i === progress - 1;
        return (
          <span key={i} className={justPopped ? 'ts-pop' : undefined} style={popped && !justPopped ? { opacity: 0.3, fontSize: '0.5em', alignSelf: 'center' } : { filter: popped ? undefined : BALLOON_TINT[index] }}>
            {justPopped ? '💥' : popped ? '•' : '🎈'}
          </span>
        );
      })}
    </div>
  );
}

function FillVisual({ color, progress, goal }: { color: string; progress: number; goal: number }) {
  const pct = Math.min(100, Math.round((progress / goal) * 100));
  return (
    <div data-testid="game-visual" aria-hidden style={{ display: 'flex', alignItems: 'center', gap: '0.4em', fontSize: 'min(7cqw, 8cqh)', lineHeight: 1 }}>
      <div style={{ flex: 1, height: '1em', borderRadius: '1em', background: 'color-mix(in srgb, currentColor 14%, transparent)', overflow: 'hidden', border: '0.08em solid color-mix(in srgb, currentColor 35%, transparent)' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: `linear-gradient(90deg, ${color}, color-mix(in srgb, ${color} 55%, #fff))`, transition: 'width .45s ease-out' }} />
      </div>
      <span>{pct >= 100 ? '🏆' : '🪣'}</span>
    </div>
  );
}

/** Lano pri preťahovaní: značka sa posúva k strane toho, kto vedie. */
function RopeVisual({ position, names }: { position: number; names: [string, string] }) {
  const left = ((position + 1) / 2) * 100;
  return (
    <div data-testid="game-rope" data-position={position.toFixed(3)} style={{ position: 'relative', height: '100%', fontSize: 'min(6cqw, 11cqh)', display: 'flex', alignItems: 'center' }}>
      <span style={{ fontWeight: 800, color: COLORS[0], maxWidth: '22%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{names[0]}</span>
      <div style={{ position: 'relative', flex: 1, height: '0.5em', margin: '0 0.6em', borderRadius: '0.5em', background: `linear-gradient(90deg, ${COLORS[0]}, color-mix(in srgb, currentColor 18%, transparent) 50%, ${COLORS[1]})`, border: '0.06em solid color-mix(in srgb, currentColor 35%, transparent)' }}>
        <div style={{ position: 'absolute', top: '50%', left: '50%', width: '0.08em', height: '1.4em', transform: 'translate(-50%, -50%)', background: 'currentColor', opacity: 0.5 }} />
        <span style={{ position: 'absolute', top: '50%', left: `${left}%`, transform: 'translate(-50%, -50%)', transition: 'left .4s ease-out', fontSize: '1.4em', lineHeight: 1 }}>🪢</span>
      </div>
      <span style={{ fontWeight: 800, color: COLORS[1], maxWidth: '22%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{names[1]}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ Zóna jedného hráča */

interface ZoneProps {
  index: number;
  name: string;
  color: string;
  wins: number;
  /** Body hráča; zobrazujú sa iba v hre na čas. */
  score?: number;
  /** Postup do cieľa pre vizuál (v hre na čas z bodov). */
  visual: number;
  goal: number;
  theme: Theme;
  player: PlayerState;
  phase: RaceState['phase'];
  ask: string;
  display: (prompt: string) => string;
  onAnswer: (index: number, option: string) => void;
}

function Zone({ index, name, color, wins, score, visual, goal, theme, player, phase, ask, display, onAnswer }: ZoneProps) {
  const playing = phase === 'playing';
  const locked = playing && Date.now() < player.lockedUntil;
  const q = player.question;
  const text = display(q.prompt);
  const len = Array.from(text).length;
  const promptSize = len <= 2 ? 'min(22cqw, 15cqh)' : len <= 11 ? 'min(13cqw, 11cqh)' : 'min(9.5cqw, 8cqh)';
  const cols = q.options.length === 3 ? 3 : 2;
  const rows = Math.ceil(q.options.length / cols);
  return (
    <section
      data-testid={`game-zone-${index}`}
      aria-label={name}
      style={{
        containerType: 'size',
        display: 'flex',
        flexDirection: 'column',
        gap: '2.2cqh',
        padding: '3cqmin',
        boxSizing: 'border-box',
        minWidth: 0,
        minHeight: 0,
        borderRadius: 'min(5cqw, 5cqh)',
        border: `0.6cqmin solid ${color}`,
        background: `color-mix(in srgb, ${color} 12%, transparent)`,
      }}
    >
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, fontSize: 'min(6cqw, 6.5cqh)', fontWeight: 800 }}>
        <span style={{ color, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
        {score !== undefined && (
          <span data-testid={`game-score-${index}`} style={{ fontWeight: 900, whiteSpace: 'nowrap', marginLeft: 'auto', marginRight: '0.5em' }}>
            ⭐ {score}
          </span>
        )}
        <span className="wmuted" data-testid={`game-wins-${index}`} style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
          🏆 {wins}
        </span>
      </header>
      {theme === 'track' && <TrackVisual index={index} progress={visual} goal={goal} />}
      {theme === 'balloons' && <BalloonsVisual index={index} progress={visual} goal={goal} />}
      {theme === 'fill' && <FillVisual color={color} progress={visual} goal={goal} />}
      <div className="wmuted" style={{ fontSize: 'min(4.4cqw, 4.8cqh)', textAlign: 'center', minHeight: '1.2em' }} data-testid={`game-hint-${index}`}>
        {locked ? t('w.game.wait') : ask}
      </div>
      <div data-testid="game-prompt" aria-live="polite" style={{ flex: 1, minHeight: 0, display: 'grid', placeItems: 'center', fontSize: promptSize, fontWeight: 900, lineHeight: 1.05, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
        {text}
      </div>
      <div data-no-drag style={{ flex: 1.2, minHeight: 0, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, gap: '2cqmin' }}>
        {q.options.map((opt) => {
          const wrong = player.wrong.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              data-testid="game-option"
              data-state={wrong ? 'wrong' : 'idle'}
              disabled={!playing || locked || wrong}
              onClick={() => onAnswer(index, opt)}
              className={`wbtn ${wrong ? 'ts-shake' : ''}`}
              style={{
                minHeight: 0,
                minWidth: 0,
                padding: 0,
                fontSize: 'min(9cqw, 8cqh)',
                fontWeight: 800,
                borderRadius: 'min(4cqw, 4cqh)',
                ...(wrong ? { background: 'rgba(214,51,108,.2)', borderColor: 'rgba(214,51,108,.65)' } : {}),
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Celá hra */

function Overlay({ children }: { children: ReactNode }) {
  const style: CSSProperties = {
    position: 'absolute',
    inset: 0,
    zIndex: 5,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '3cqh',
    background: 'rgba(20,16,48,.62)',
    backdropFilter: 'blur(6px)',
    WebkitBackdropFilter: 'blur(6px)',
    color: '#fff',
    textAlign: 'center',
    padding: '4cqmin',
  };
  return (
    <div data-no-drag style={style}>
      {children}
    </div>
  );
}

export function GameBoard({ theme, config, update }: WidgetProps<GameConfig> & { theme: Theme }) {
  const tug = theme === 'tug';
  const players = tug ? 2 : config.players;
  const timed = timedRules(config);
  const make = useCallback(() => makeQuestion(config), [config.subject, config.mathMode, config.slovakMode, config.max]); // eslint-disable-line react-hooks/exhaustive-deps

  const [state, setRaw] = useState<RaceState>(() => newRace(players, make));
  const ref = useRef(state);
  const setState = (s: RaceState) => {
    ref.current = s;
    setRaw(s);
  };
  const [now, setNow] = useState(() => Date.now());

  // Zmena nastavení = nová hra (nie pri prvom vykreslení).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setState(newRace(players, make));
  }, [players, config.subject, config.mathMode, config.slovakMode, config.max, config.goal, config.limit, config.seconds, config.right, config.wrong, theme]); // eslint-disable-line react-hooks/exhaustive-deps

  // Kým hra beží, prekresľuje sa čas a uplynutie zdržania po zlej odpovedi.
  useEffect(() => {
    if (state.phase !== 'playing') return;
    const id = window.setInterval(() => {
      const t0 = Date.now();
      setNow(t0);
      // Hra na čas: po uplynutí času sa vyhodnotí.
      if (timed && timeIsUp(ref.current, t0, timed)) finish(finishTimed(ref.current, t0));
    }, 200);
    return () => window.clearInterval(id);
  }, [state.phase, config.limit, config.seconds]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Uloží nový stav a pri skončení hry pripíše výhru. */
  const finish = (next: RaceState) => {
    const prev = ref.current;
    setState(next);
    if (prev.phase === 'playing' && next.phase === 'done' && next.winner !== null) {
      update({ wins: Array.from({ length: players }, (_, k) => (config.wins[k] ?? 0) + (k === next.winner ? 1 : 0)) });
    }
  };
  const onAnswer = (i: number, option: string) => {
    const prev = ref.current;
    const next = answer(prev, i, option, Date.now(), make, config.goal, tug, timed);
    if (next !== prev) finish(next);
  };

  const names = Array.from({ length: players }, (_, i) => config.names[i]?.trim() || t('w.game.player', { n: i + 1 }));
  const ask = config.subject === 'slovak' ? t(`w.game.ask.${config.slovakMode}`) : '';
  const display = config.subject === 'slovak' && config.slovakMode === 'iy' ? (p: string) => p.replace('_', '▢') : (p: string) => p;
  const seconds = Math.max(0, ((state.phase === 'done' ? state.finishedAt : now) - state.startedAt) / 1000);
  const left = timed ? Math.max(0, Math.ceil(timed.seconds - seconds)) : 0;
  const visualOf = (p: PlayerState) => (timed ? Math.min(config.goal, Math.floor(p.score / timed.right)) : p.progress);
  const winnerName = state.winner !== null ? names[state.winner] : '';

  // Všetci hráči sú vedľa seba v jednom rade (pred interaktívnou tabuľou by si pri 2×2 prekážali).
  const cols = players;
  const rows = 1;

  return (
    <div className="widget-body" style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: '1.6cqh', padding: '2cqmin', boxSizing: 'border-box' }}>
      {tug ? (
        <div style={{ flex: 'none', height: '14cqh' }}>
          <RopeVisual position={ropePosition(state, config.goal, timed)} names={[names[0]!, names[1]!]} />
        </div>
      ) : (
        state.phase !== 'ready' && (
          <div data-testid="game-time" className="wmuted" style={{ flex: 'none', textAlign: 'center', fontSize: 'min(3.2cqw, 4cqh)', fontWeight: 700 }}>
            {timed ? t('w.game.left', { s: left }) : t('w.game.time', { s: seconds.toFixed(1) })}
          </div>
        )
      )}
      {tug && timed && state.phase !== 'ready' && (
        <div data-testid="game-time" className="wmuted" style={{ flex: 'none', textAlign: 'center', fontSize: 'min(3.2cqw, 4cqh)', fontWeight: 700 }}>
          {t('w.game.left', { s: left })}
        </div>
      )}
      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`, gap: '1.6cqmin' }}>
        {state.players.map((p, i) => (
          <Zone
            key={i}
            index={i}
            name={names[i]!}
            color={COLORS[i]!}
            wins={config.wins[i] ?? 0}
            score={timed ? p.score : undefined}
            visual={visualOf(p)}
            goal={config.goal}
            theme={theme}
            player={p}
            phase={state.phase}
            ask={ask}
            display={display}
            onAnswer={onAnswer}
          />
        ))}
      </div>

      {state.phase === 'ready' && (
        <Overlay>
          <div style={{ fontSize: 'min(8cqw, 12cqh)', fontWeight: 900 }}>{t('w.game.ready')}</div>
          <button type="button" data-testid="game-start" className="wbtn wbtn-primary" style={{ fontSize: 'min(6cqw, 9cqh)' }} onClick={() => setState(startRace(ref.current, Date.now()))}>
            <Play aria-hidden /> {t('w.game.start')}
          </button>
        </Overlay>
      )}
      {state.phase === 'done' && (
        <Overlay>
          <Trophy aria-hidden style={{ width: 'min(14cqw, 20cqh)', height: 'min(14cqw, 20cqh)', color: '#ffd43b' }} />
          <div data-testid="game-winner" style={{ fontSize: 'min(8cqw, 12cqh)', fontWeight: 900 }}>
            {state.tie ? t('w.game.tie') : players === 1 ? t('w.game.finished', { name: winnerName ?? '' }) : t('w.game.winner', { name: winnerName ?? '' })}
          </div>
          {timed ? (
            <div data-testid="game-scores" style={{ fontSize: 'min(4cqw, 6cqh)', display: 'flex', gap: '3cqmin', flexWrap: 'wrap', justifyContent: 'center' }}>
              {state.players.map((p, i) => (
                <span key={i}>{names[i]}: <strong>{t('w.game.points', { n: p.score })}</strong></span>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 'min(4cqw, 6cqh)' }}>{t('w.game.time', { s: seconds.toFixed(1) })}</div>
          )}
          <div style={{ display: 'flex', gap: '2cqmin', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" data-testid="game-again" className="wbtn wbtn-primary" style={{ fontSize: 'min(4.6cqw, 7cqh)' }} onClick={() => setState(restartRace(ref.current, make))}>
              <RotateCcw aria-hidden /> {t('w.game.again')}
            </button>
            {config.wins.some((w) => w > 0) && (
              <button type="button" data-testid="game-reset-wins" className="wbtn" style={{ fontSize: 'min(3.6cqw, 5.5cqh)', color: '#fff' }} onClick={() => update({ wins: [] })}>
                {t('w.game.resetWins')}
              </button>
            )}
          </div>
        </Overlay>
      )}
    </div>
  );
}
