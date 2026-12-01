import { BookA } from 'lucide-react';
import { z } from 'zod';
import { t } from '@/i18n';
import { Segmented } from '@/components/forms';
import { slovakQuestion, type SlovakMode } from '@/lib/games';
import { int, oneOf } from '../fields';
import { QuizBoard } from '../games/QuizBoard';
import type { SettingsProps, WidgetDefinition, WidgetProps } from '../types';

const MODES = ['first', 'syllables', 'iy'] as const satisfies readonly SlovakMode[];

const schema = z.object({
  mode: oneOf(MODES, 'first'),
  score: int(0, 0, 99_999),
});
type Config = z.output<typeof schema>;

function SlovakWidget({ config, update }: WidgetProps<Config>) {
  return (
    <QuizBoard
      key={config.mode}
      make={() => slovakQuestion(config.mode)}
      ask={t(`w.slovak.ask.${config.mode}`)}
      // Chýbajúce písmeno sa ukáže ako rámček, aby ho dieťa videlo ako „diery“ v slove.
      display={config.mode === 'iy' ? (p) => p.replace('_', '▢') : undefined}
      score={config.score}
      onScore={() => update({ score: config.score + 1 })}
      onReset={() => update({ score: 0 })}
    />
  );
}

function Settings({ config, update }: SettingsProps<Config>) {
  return (
    <>
      <Segmented
        label={t('w.game.mode')}
        value={config.mode}
        options={MODES.map((m) => ({ value: m, label: t(`w.slovak.mode.${m}`) }))}
        onChange={(mode) => update({ mode, score: 0 })}
      />
    </>
  );
}

export const slovakWidget: WidgetDefinition<Config> = {
  type: 'slovak',
  label: 'w.slovak.label',
  description: 'w.slovak.desc',
  icon: BookA,
  category: 'games',
  defaultSize: { w: 620, h: 520 },
  minSize: { w: 320, h: 300 },
  schema,
  Component: SlovakWidget,
  Settings,
};
