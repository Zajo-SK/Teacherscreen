import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WORDS } from '@/lib/games';
import { rangesFor, validRange } from '@/widgets/defs/mathquiz';
import { gridColumns } from '@/widgets/defs/memory';
import { getWidgetDefinition } from '@/widgets/registry';
import { WidgetHarness } from './harness';

afterEach(() => {
  vi.useRealTimers();
});

/** Správny výsledok jednoduchého príkladu „a + b = ?“ alebo „a − b = ?“. */
function solve(prompt: string): string {
  const m = prompt.match(/^(\d+) ([+−]) (\d+) = \?$/)!;
  return String(m[2] === '+' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3]));
}
const options = () => screen.getAllByTestId('quiz-option');
const optionWith = (text: string) => options().find((o) => o.textContent === text)!;

describe('widget Počítanie', () => {
  it('je zaregistrovaný v kategórii hier a opravuje poškodenú konfiguráciu', () => {
    const def = getWidgetDefinition('mathquiz');
    expect(def.category).toBe('games');
    expect(def.schema.parse({ mode: 'hocičo', max: 'a', score: -4 })).toEqual({ mode: 'add', max: 10, score: 0 });
  });

  it('rozsahy čísel sa riadia typom úloh', () => {
    expect(rangesFor('mul')).toEqual([5, 10]);
    expect(rangesFor('complete')).toEqual([10, 20]);
    expect(validRange('add', 7)).toBe(20);
    expect(validRange('mul', 100)).toBe(10);
    expect(validRange('complete', 100)).toBe(20);
  });

  it('zobrazí príklad a 4 možnosti; správna odpoveď na prvý pokus pridá bod', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="mathquiz" config={{ mode: 'add', max: 10 }} />);
    expect(options()).toHaveLength(4);
    const prompt = screen.getByTestId('quiz-prompt').textContent!;
    fireEvent.click(optionWith(solve(prompt)));
    expect(optionWith(solve(prompt)).dataset.state).toBe('right');
    expect(screen.getByTestId('quiz-score')).toHaveTextContent('Body: 1');
    expect(screen.getByTestId('quiz-feedback')).toHaveTextContent('Správne!');
    act(() => void vi.advanceTimersByTime(1200)); // po chvíli príde ďalšia otázka
    expect(screen.getByTestId('quiz-feedback')).toHaveTextContent('');
    expect(options().every((o) => o.dataset.state === 'idle')).toBe(true);
  });

  it('zlá odpoveď sa vypne a bod za neskoršiu správnu odpoveď sa nepripočíta', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="mathquiz" config={{ mode: 'add', max: 10 }} />);
    const prompt = screen.getByTestId('quiz-prompt').textContent!;
    const wrong = options().find((o) => o.textContent !== solve(prompt))!;
    fireEvent.click(wrong);
    expect(wrong.dataset.state).toBe('wrong');
    expect(wrong).toBeDisabled();
    expect(screen.getByTestId('quiz-feedback')).toHaveTextContent('Skús ešte raz');
    fireEvent.click(optionWith(solve(prompt)));
    expect(screen.getByTestId('quiz-score')).toHaveTextContent('Body: 0');
  });

  it('tlačidlo „Začať odznova“ vynuluje body', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="mathquiz" config={{ mode: 'add', max: 10, score: 7 }} />);
    expect(screen.getByTestId('quiz-score')).toHaveTextContent('Body: 7');
    fireEvent.click(screen.getByRole('button', { name: 'Začať odznova' }));
    expect(screen.getByTestId('quiz-score')).toHaveTextContent('Body: 0');
  });

  it('porovnávanie ponúka tri znamienka', () => {
    render(<WidgetHarness type="mathquiz" config={{ mode: 'compare', max: 20 }} />);
    expect(options().map((o) => o.textContent)).toEqual(['<', '=', '>']);
  });
});

describe('widget Slovenčina', () => {
  it('prvé písmeno: obrázok a správne písmeno prinesie bod', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="slovak" config={{ mode: 'first' }} />);
    const emoji = screen.getByTestId('quiz-prompt').textContent!;
    const word = WORDS.find((w) => w.emoji === emoji)!;
    expect(options()).toHaveLength(4);
    fireEvent.click(optionWith(word.word[0]!));
    expect(screen.getByTestId('quiz-score')).toHaveTextContent('Body: 1');
  });

  it('slabiky: ponúka čísla 1 až 4 a ukáže pokyn', () => {
    render(<WidgetHarness type="slovak" config={{ mode: 'syllables' }} />);
    expect(options().map((o) => o.textContent)).toEqual(['1', '2', '3', '4']);
    expect(screen.getByText('Koľko má slovo slabík?')).toBeInTheDocument();
  });

  it('i/y: chýbajúce písmeno je ukázané ako rámček a ponúkne sa dvojica písmen', () => {
    render(<WidgetHarness type="slovak" config={{ mode: 'iy' }} />);
    expect(screen.getByTestId('quiz-prompt').textContent).toContain('▢');
    const texts = options().map((o) => o.textContent);
    expect(texts.length).toBe(2);
    expect(['i,y', 'í,ý']).toContain(texts.slice().sort().join(','));
  });

  it('opraví neznámy režim', () => {
    expect(getWidgetDefinition('slovak').schema.parse({ mode: 'x' }).mode).toBe('first');
  });
});

describe('widget Pexeso', () => {
  const cards = () => screen.getAllByTestId('memory-card');

  it('vytvorí 2 × počet dvojíc kariet, všetky zatvorené', () => {
    render(<WidgetHarness type="memory" config={{ set: 'letters', pairs: 4 }} />);
    expect(cards()).toHaveLength(8);
    expect(cards().every((c) => c.dataset.state === 'closed')).toBe(true);
  });

  it('nezhodné karty sa po chvíli otočia späť, zhodné ostanú odkryté; po všetkých dvojiciach je výhra', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="memory" config={{ set: 'letters', pairs: 2 }} />);
    expect(screen.getByTestId('memory-won')).toHaveTextContent('');
    // nájdi kartu, ktorá sa hodí ku karte 0 (skúšaním – pri 4 kartách najviac 3 pokusy)
    let partner = -1;
    for (let j = 1; j < 4 && partner < 0; j++) {
      fireEvent.click(cards()[0]!);
      fireEvent.click(cards()[j]!);
      expect(cards()[0]!.dataset.state).toBe('open');
      act(() => void vi.advanceTimersByTime(1200));
      if (cards()[0]!.dataset.state === 'matched') partner = j;
      else expect(cards()[j]!.dataset.state).toBe('closed'); // nezhoda → späť
    }
    expect(partner).toBeGreaterThan(0);
    const rest = cards().map((_, i) => i).filter((i) => i !== 0 && i !== partner);
    fireEvent.click(cards()[rest[0]!]!);
    fireEvent.click(cards()[rest[1]!]!);
    act(() => void vi.advanceTimersByTime(1200));
    expect(cards().every((c) => c.dataset.state === 'matched')).toBe(true);
    expect(screen.getByTestId('memory-won')).toHaveTextContent('Výborne!');
    expect(Number(screen.getByTestId('memory-moves').textContent!.match(/\d+/)![0])).toBeGreaterThanOrEqual(2);
  });

  it('pri otočených dvoch kartách ďalšie kliknutie nič neotočí', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="memory" config={{ set: 'words', pairs: 3 }} />);
    fireEvent.click(cards()[0]!);
    fireEvent.click(cards()[1]!);
    fireEvent.click(cards()[2]!);
    expect(cards().filter((c) => c.dataset.state !== 'closed').length).toBeLessThanOrEqual(2);
  });

  it('„Nová hra“ zatvorí karty a vynuluje ťahy', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="memory" config={{ set: 'math', pairs: 3 }} />);
    fireEvent.click(cards()[0]!);
    fireEvent.click(cards()[1]!);
    fireEvent.click(screen.getByRole('button', { name: 'Nová hra' }));
    expect(cards().every((c) => c.dataset.state === 'closed')).toBe(true);
    expect(screen.getByTestId('memory-moves')).toHaveTextContent('Ťahy: 0');
  });

  it('opraví nezmyselnú konfiguráciu', () => {
    expect(getWidgetDefinition('memory').schema.parse({ set: 'x', pairs: 99 })).toEqual({ set: 'math', pairs: 10 });
  });
});

describe('mriežka pexesa', () => {
  it('rozloží karty rovnomerne (bez neúplného posledného riadku, ak sa dá)', () => {
    expect(gridColumns(12, 1.36)).toBe(4);
    expect(gridColumns(8, 1.36)).toBe(4);
    expect(gridColumns(20, 1.36)).toBe(5);
    expect(gridColumns(4, 1.36)).toBe(2);
    for (const n of [4, 6, 8, 10, 12, 14, 16, 18, 20]) {
      const c = gridColumns(n, 1.36);
      expect(c).toBeGreaterThanOrEqual(2);
      expect(c).toBeLessThanOrEqual(6);
    }
  });
});
