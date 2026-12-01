import { z } from 'zod';
import { t } from '@/i18n';
import { NumberField, Segmented, TextField } from '@/components/forms';
import { mathQuestion, rangesFor, slovakQuestion, validRange, type MathMode, type Question, type SlovakMode } from '@/lib/games';
import { int, oneOf, strList } from '../fields';
import type { SettingsProps } from '../types';

export const MATH_MODES = ['add', 'sub', 'mix', 'complete', 'mul', 'compare'] as const satisfies readonly MathMode[];
export const TIME_OPTIONS = [30, 60, 90, 120] as const;

/** Pravidlá hry na čas z nastavení (alebo undefined, ak sa hrá na počet úloh). */
export function timedRules(c: Pick<GameConfig, 'limit' | 'seconds' | 'right' | 'wrong'>) {
  return c.limit === 'time' ? { seconds: c.seconds, right: c.right, wrong: c.wrong } : undefined;
}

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
    /** Koniec hry: po splnení počtu úloh (`goal`) alebo po uplynutí času (vyhráva najviac bodov). */
    limit: oneOf(['goal', 'time'] as const, 'goal'),
    seconds: int(60, 15, 300),
    right: int(2, 1, 5),
    wrong: int(1, 0, 5),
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
      <Segmented
        label={t('w.game.end')}
        value={config.limit}
        options={[
          { value: 'goal' as const, label: t('w.game.end.goal') },
          { value: 'time' as const, label: t('w.game.end.time') },
        ]}
        onChange={(limit) => update({ limit })}
      />
      {config.limit === 'time' ? (
        <>
          <Segmented label={t('w.game.seconds')} value={config.seconds} options={TIME_OPTIONS.map((n) => ({ value: n as number, label: String(n) }))} onChange={(seconds) => update({ seconds })} />
          <Segmented label={t('w.game.right')} value={config.right} options={[1, 2, 3, 5].map((n) => ({ value: n, label: `+${n}` }))} onChange={(right) => update({ right })} />
          <Segmented label={t('w.game.wrongPts')} value={config.wrong} options={[0, 1, 2, 3].map((n) => ({ value: n, label: n === 0 ? '0' : `−${n}` }))} onChange={(wrong) => update({ wrong })} />
        </>
      ) : (
        <NumberField label={tug ? t('w.game.goalTug') : t('w.game.goal')} value={config.goal} min={3} max={20} onChange={(goal) => update({ goal })} />
      )}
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
