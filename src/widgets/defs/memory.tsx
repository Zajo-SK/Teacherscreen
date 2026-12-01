import { useEffect, useMemo, useRef, useState } from 'react';
import { Gamepad2, RotateCcw } from 'lucide-react';
import { z } from 'zod';
import { t } from '@/i18n';
import { NumberField, Segmented } from '@/components/forms';
import { memoryDeck, type Card, type MemorySet } from '@/lib/games';
import { int, oneOf } from '../fields';
import type { SettingsProps, WidgetDefinition, WidgetProps } from '../types';

const SETS = ['math', 'letters', 'words'] as const satisfies readonly MemorySet[];

const schema = z.object({
  set: oneOf(SETS, 'math'),
  pairs: int(6, 2, 10),
});
type Config = z.output<typeof schema>;

const FLIP_BACK_MS = 1000;
const MATCH_MS = 450;

/** Počet stĺpcov mriežky: prednosť má rozloženie bez prázdnych miest v poslednom riadku, potom tvar blízky tvaru widgetu. */
export function gridColumns(cards: number, aspect: number): number {
  const ideal = Math.sqrt(cards * aspect);
  let best = 2;
  let bestScore = Infinity;
  for (let c = 2; c <= 6; c++) {
    const empty = c * Math.ceil(cards / c) - cards;
    const score = empty * 10 + Math.abs(c - ideal);
    if (score < bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}

function MemoryWidget({ widget, config }: WidgetProps<Config>) {
  const [deck, setDeck] = useState<Card[]>(() => memoryDeck(config.set, config.pairs));
  const [open, setOpen] = useState<number[]>([]); // otočené (ešte nespárované) karty
  const [matched, setMatched] = useState<number[]>([]); // čísla dvojíc
  const [moves, setMoves] = useState(0);
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const restart = () => {
    window.clearTimeout(timer.current);
    setDeck(memoryDeck(config.set, config.pairs));
    setOpen([]);
    setMatched([]);
    setMoves(0);
  };
  // Zmena nastavení = nová hra (nie pri prvom vykreslení, balíček už vznikol pri vytvorení widgetu).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    restart();
  }, [config.set, config.pairs]); // eslint-disable-line react-hooks/exhaustive-deps

  const byId = useMemo(() => new Map(deck.map((c) => [c.id, c])), [deck]);
  const done = deck.length > 0 && matched.length === deck.length / 2;

  const flip = (id: number) => {
    const card = byId.get(id);
    if (!card || open.length >= 2 || open.includes(id) || matched.includes(card.pair)) return;
    const nowOpen = [...open, id];
    setOpen(nowOpen);
    if (nowOpen.length === 2) {
      setMoves((m) => m + 1);
      const a = byId.get(nowOpen[0]!)!;
      const same = a.pair === card.pair;
      timer.current = window.setTimeout(
        () => {
          if (same) setMatched((m) => [...m, card.pair]);
          setOpen([]);
        },
        same ? MATCH_MS : FLIP_BACK_MS,
      );
    }
  };

  // Mriežka podľa tvaru widgetu: čím širší widget, tým viac stĺpcov.
  const n = deck.length;
  const cols = gridColumns(n, widget.w / Math.max(1, widget.h));
  const rows = Math.ceil(n / cols);
  const faceSize = `min(${Math.floor(60 / cols)}cqw, ${Math.floor(46 / rows)}cqh)`;

  return (
    <div className="widget-body" style={{ display: 'flex', flexDirection: 'column', gap: '2cqh', padding: '3cqmin', boxSizing: 'border-box' }}>
      <div data-no-drag style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, gap: '1.6cqmin' }}>
        {deck.map((c) => {
          const isMatched = matched.includes(c.pair);
          const shown = isMatched || open.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              data-testid="memory-card"
              data-state={isMatched ? 'matched' : shown ? 'open' : 'closed'}
              aria-label={shown ? c.face : t('w.memory.card')}
              onClick={() => flip(c.id)}
              className={`wbtn ${isMatched ? 'ts-pop' : ''}`}
              style={{
                minHeight: 0,
                minWidth: 0,
                padding: 0,
                borderRadius: 'min(3cqw, 4cqh)',
                fontSize: faceSize,
                fontWeight: 900,
                lineHeight: 1,
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                ...(shown ? {} : { background: 'linear-gradient(135deg, #6d5dfc, #b794f6)', borderColor: '#6d5dfc', color: '#fff' }),
                ...(isMatched ? { background: 'rgba(18,184,134,.22)', borderColor: '#12b886' } : {}),
              }}
            >
              {shown ? c.face : '?'}
            </button>
          );
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontSize: 'min(3.8cqw, 6cqh)', fontWeight: 700 }}>
        <span data-testid="memory-moves">{t('w.memory.moves', { n: moves })}</span>
        <span aria-live="polite" data-testid="memory-won" style={{ color: '#12b886', minWidth: 0, textAlign: 'center' }}>
          {done ? `✓ ${t('w.memory.won')}` : ''}
        </span>
        <button type="button" data-no-drag className="wbtn" style={{ minHeight: 0, minWidth: 0, padding: '0.5cqmin 1.6cqmin', fontSize: 'inherit', borderWidth: 2 }} onClick={restart} aria-label={t('w.memory.new')} title={t('w.memory.new')}>
          <RotateCcw size={20} aria-hidden />
        </button>
      </div>
    </div>
  );
}

function Settings({ config, update }: SettingsProps<Config>) {
  return (
    <>
      <Segmented label={t('w.memory.set')} value={config.set} options={SETS.map((s) => ({ value: s, label: t(`w.memory.set.${s}`) }))} onChange={(set) => update({ set })} />
      <NumberField label={t('w.memory.pairs')} value={config.pairs} min={2} max={10} onChange={(pairs) => update({ pairs })} />
    </>
  );
}

export const memoryWidget: WidgetDefinition<Config> = {
  type: 'memory',
  label: 'w.memory.label',
  description: 'w.memory.desc',
  icon: Gamepad2,
  category: 'games',
  defaultSize: { w: 760, h: 560 },
  minSize: { w: 360, h: 300 },
  schema,
  Component: MemoryWidget,
  Settings,
};
