import { Calculator } from 'lucide-react';
import { z } from 'zod';
import { t } from '@/i18n';
import { Segmented } from '@/components/forms';
import { mathQuestion, type MathMode } from '@/lib/games';
import { int, oneOf } from '../fields';
import { QuizBoard } from '../games/QuizBoard';
import type { SettingsProps, WidgetDefinition, WidgetProps } from '../types';

const MODES = ['add', 'sub', 'mix', 'complete', 'mul', 'compare'] as const;

const schema = z.object({
  mode: oneOf(MODES, 'add'),
  /** Najväčšie číslo (sčítanie/odčítanie), cieľové číslo (doplň do) alebo najväčší činiteľ (násobilka). */
  max: int(10, 5, 100),
  score: int(0, 0, 99_999),
});
type Config = z.output<typeof schema>;

/** Povolené rozsahy podľa typu úloh (1. stupeň: do 10, do 20, do 100; násobilka do 5 alebo 10). */
export function rangesFor(mode: MathMode): number[] {
  if (mode === 'mul') return [5, 10];
  if (mode === 'complete') return [10, 20];
  return [10, 20, 100];
}

export function validRange(mode: MathMode, max: number): number {
  const r = rangesFor(mode);
  return r.includes(max) ? max : r.includes(20) ? 20 : r[r.length - 1]!;
}

function MathQuizWidget({ config, update }: WidgetProps<Config>) {
  const max = validRange(config.mode, config.max);
  return (
    <QuizBoard
      key={`${config.mode}-${max}`}
      make={() => mathQuestion(config.mode, max)}
      score={config.score}
      onScore={() => update({ score: config.score + 1 })}
      onReset={() => update({ score: 0 })}
    />
  );
}

function Settings({ config, update }: SettingsProps<Config>) {
  const max = validRange(config.mode, config.max);
  return (
    <>
      <Segmented
        label={t('w.game.mode')}
        value={config.mode}
        options={MODES.map((m) => ({ value: m, label: t(`w.mathquiz.mode.${m}`) }))}
        onChange={(mode) => update({ mode, max: validRange(mode, config.max), score: 0 })}
      />
      <Segmented
        label={config.mode === 'mul' ? t('w.mathquiz.range.mul') : t('w.game.range')}
        value={max}
        options={rangesFor(config.mode).map((n) => ({ value: n, label: String(n) }))}
        onChange={(v) => update({ max: v, score: 0 })}
      />
    </>
  );
}

export const mathquizWidget: WidgetDefinition<Config> = {
  type: 'mathquiz',
  label: 'w.mathquiz.label',
  description: 'w.mathquiz.desc',
  icon: Calculator,
  category: 'games',
  defaultSize: { w: 620, h: 520 },
  minSize: { w: 320, h: 300 },
  schema,
  Component: MathQuizWidget,
  Settings,
};
