import { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { t } from '@/i18n';
import type { Question } from '@/lib/games';

interface Props {
  /** Vytvorí novú otázku. */
  make: () => Question;
  /** Krátky pokyn nad zadaním (napr. „Aké je prvé písmeno?“). */
  ask?: string;
  /** Ako sa zadanie zobrazí (napr. nahradí „_“ rámčekom). */
  display?: (prompt: string) => string;
  score: number;
  /** Volá sa, keď žiak trafí správnu odpoveď na prvý pokus. */
  onScore: () => void;
  onReset: () => void;
}

const NEXT_DELAY = 1100;

/**
 * Spoločná hra „vyber správnu odpoveď“. Zlá odpoveď sa vypne a žiak skúša ďalej; správna sa zelene zvýrazní a po chvíli
 * príde nová otázka. Bod dostane len za správnu odpoveď na prvý pokus.
 */
export function QuizBoard({ make, ask, display, score, onScore, onReset }: Props) {
  const [q, setQ] = useState<Question>(() => make());
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const next = () => {
    let nq = make();
    for (let i = 0; i < 6 && nq.prompt === q.prompt; i++) nq = make(); // nie dvakrát za sebou to isté
    setQ(nq);
    setWrong([]);
    setSolved(false);
  };

  const pick = (opt: string) => {
    if (solved || wrong.includes(opt)) return;
    if (opt === q.answer) {
      setSolved(true);
      if (wrong.length === 0) onScore();
      timer.current = window.setTimeout(next, NEXT_DELAY);
    } else setWrong((w) => [...w, opt]);
  };

  const text = display ? display(q.prompt) : q.prompt;
  const len = Array.from(text).length;
  const promptSize = len <= 2 ? 'min(24cqw, 26cqh)' : len <= 9 ? 'min(13cqw, 17cqh)' : 'min(9cqw, 13cqh)';
  const cols = q.options.length === 3 ? 3 : 2;

  return (
    <div className="widget-body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: '2cqh', padding: '4cqmin', boxSizing: 'border-box', textAlign: 'center' }}>
      <div className="wmuted" style={{ fontSize: 'min(3.6cqw, 6cqh)', minHeight: '1.2em' }}>
        {ask ?? ''}
      </div>
      <div data-testid="quiz-prompt" aria-live="polite" style={{ fontSize: promptSize, fontWeight: 900, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
        {text}
      </div>
      <div data-no-drag style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: '2.4cqmin', width: '100%' }}>
        {q.options.map((opt) => {
          const isWrong = wrong.includes(opt);
          const isRight = solved && opt === q.answer;
          return (
            <button
              key={opt}
              type="button"
              data-testid="quiz-option"
              data-state={isRight ? 'right' : isWrong ? 'wrong' : 'idle'}
              disabled={isWrong || (solved && !isRight)}
              onClick={() => pick(opt)}
              className={`wbtn ${isWrong ? 'ts-shake' : ''} ${isRight ? 'ts-pop' : ''}`}
              style={{
                minHeight: 'min(16cqh, 20cqw)',
                fontSize: 'min(7cqw, 10cqh)',
                fontWeight: 800,
                borderRadius: 'min(4cqw, 6cqh)',
                padding: 0,
                ...(isRight ? { background: '#12b886', borderColor: '#0f9d72', color: '#fff' } : {}),
                ...(isWrong ? { background: 'rgba(214,51,108,.18)', borderColor: 'rgba(214,51,108,.6)' } : {}),
              }}
            >
              {opt}
            </button>
          );
        })}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', fontSize: 'min(3.8cqw, 6cqh)', fontWeight: 700 }}>
        <span data-testid="quiz-score">⭐ {t('w.game.score', { n: score })}</span>
        <span aria-live="polite" style={{ color: solved ? '#12b886' : undefined, minWidth: 0 }} data-testid="quiz-feedback">
          {solved ? `✓ ${t('w.game.good')}` : wrong.length ? t('w.game.again') : ''}
        </span>
        <button type="button" data-no-drag className="wbtn" style={{ minHeight: 0, minWidth: 0, padding: '0.5cqmin 1.6cqmin', fontSize: 'inherit', borderWidth: 2 }} onClick={onReset} aria-label={t('w.game.reset')} title={t('w.game.reset')}>
          <RotateCcw size={20} aria-hidden />
        </button>
      </div>
    </div>
  );
}
