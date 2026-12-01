import { z } from 'zod';
import { t } from '@/i18n';
import { NumberField, Segmented, TextField } from '@/components/forms';
import { mathQuestion, rangesFor, slovakQuestion, validRange, type MathMode, type Question, type SlovakMode } from '@/lib/games';
import { int, oneOf, strList } from '../fields';
import type { SettingsProps } from '../types';

export const MATH_MODES = ['add', 'sub', 'mix', 'complete', 'mul', 'compare'] as const satisfies readonly MathMode[];
export const SLOVAK_MODES = ['first', 'syllables', 'iy'] as const satisfies readonly SlovakMode[];
export type Theme = 'track' | 'balloons' | 'fill' | 'tug';

/** Spoločná schéma všetkých súťažných hier; líšia sa len predvoleným počtom úloh do cieľa. */
export function gameSchema(defaultGoal: number) {
  return z.object({
    players: int(2, 1, 4),
    names: strList(4, 20),
    subject: oneOf(['math', 'slovak'] as const, 'math'),
    mathMode: oneOf(MATH_MODES, 'add'),
    slovakMode: oneOf(SLOVAK_MODES, 'first'),
    /** Najväčšie číslo (sčítanie/odčítanie), cieľové číslo (doplň do) alebo najväčší činiteľ (násobilka). */
    max: int(10, 5, 100),
    goal: int(defaultGoal, 3, 20),
    /** Počet výhier hráčov (prežije aj obnovenie stránky). */
    wins: z.array(int(0, 0, 9999)).max(4).catch([]),
  });
}
export type GameConfig = z.output<ReturnType<typeof gameSchema>>;

/** Otázka podľa nastavení predmetu a typu úloh. */
export function makeQuestion(c: Pick<GameConfig, 'subject' | 'mathMode' | 'slovakMode' | 'max'>): Question {
  return c.subject === 'math' ? mathQuestion(c.mathMode, validRange(c.mathMode, c.max)) : slovakQuestion(c.slovakMode);
}

export function GameSettings({ config, update, theme }: SettingsProps<GameConfig> & { theme: Theme }) {
  const tug = theme === 'tug';
  const max = validRange(config.mathMode, config.max);
  const players = tug ? 2 : config.players;
  return (
    <>
      {!tug && (
        <Segmented
          label={t('w.game.players')}
          value={config.players}
          options={[1, 2, 3, 4].map((n) => ({ value: n, label: String(n) }))}
          onChange={(n) => update({ players: n })}
        />
      )}
      <Segmented
        label={t('w.game.subject')}
        value={config.subject}
        options={[
          { value: 'math' as const, label: t('w.game.subject.math') },
          { value: 'slovak' as const, label: t('w.game.subject.slovak') },
        ]}
        onChange={(subject) => update({ subject })}
      />
      {config.subject === 'math' ? (
        <>
          <Segmented
            label={t('w.game.mode')}
            value={config.mathMode}
            options={MATH_MODES.map((m) => ({ value: m, label: t(`w.game.mode.${m}`) }))}
            onChange={(mathMode) => update({ mathMode, max: validRange(mathMode, config.max) })}
          />
          <Segmented
            label={config.mathMode === 'mul' ? t('w.game.rangeMul') : t('w.game.range')}
            value={max}
            options={rangesFor(config.mathMode).map((n) => ({ value: n, label: String(n) }))}
            onChange={(v) => update({ max: v })}
          />
        </>
      ) : (
        <Segmented
          label={t('w.game.mode')}
          value={config.slovakMode}
          options={SLOVAK_MODES.map((m) => ({ value: m, label: t(`w.game.mode.${m}`) }))}
          onChange={(slovakMode) => update({ slovakMode })}
        />
      )}
      <NumberField label={tug ? t('w.game.goalTug') : t('w.game.goal')} value={config.goal} min={3} max={20} onChange={(goal) => update({ goal })} />
      {Array.from({ length: players }, (_, i) => (
        <TextField
          key={i}
          label={t('w.game.names', { n: i + 1 })}
          value={config.names[i] ?? ''}
          max={20}
          placeholder={t('w.game.player', { n: i + 1 })}
          onChange={(v) => update({ names: Array.from({ length: players }, (_, k) => (k === i ? v : (config.names[k] ?? ''))) })}
        />
      ))}
    </>
  );
}
