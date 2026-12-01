import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getWidgetDefinition, widgetDefinitions } from '@/widgets/registry';
import { WidgetHarness } from './harness';

afterEach(() => vi.useRealTimers());

/** Správny výsledok príkladu „a + b = ?“ / „a − b = ?“. */
function solve(prompt: string): string {
  const m = prompt.match(/^(\d+) ([+−]) (\d+) = \?$/)!;
  return String(m[2] === '+' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3]));
}
const zone = (i: number) => screen.getByTestId(`game-zone-${i}`);
const promptOf = (i: number) => within(zone(i)).getByTestId('game-prompt').textContent!;
const optionOf = (i: number, text: string) => within(zone(i)).getAllByTestId('game-option').find((o) => o.textContent === text)!;
const solveFor = (i: number) => fireEvent.click(optionOf(i, solve(promptOf(i))));
const start = () => fireEvent.click(screen.getByTestId('game-start'));

describe('súťažné hry – registrácia', () => {
  it('sú v kategórii „games“ a opravujú poškodenú konfiguráciu', () => {
    const games = widgetDefinitions.filter((d) => d.category === 'games');
    expect(games.map((d) => d.type).sort()).toEqual(['game-balloons', 'game-fill', 'game-track', 'game-tug']);
    const bad = { players: 99, names: 5, subject: 'x', mathMode: 'x', slovakMode: 'x', max: 'a', goal: 1, wins: 'x' };
    for (const d of games) {
      const c = d.schema.parse(bad) as Record<string, unknown>;
      expect(c).toMatchObject({ players: 4, names: [], subject: 'math', mathMode: 'add', slovakMode: 'first', max: 10, goal: 3, wins: [] });
    }
  });
  it('preťahovanie lanom má kratší predvolený cieľ ako ostatné', () => {
    expect((getWidgetDefinition('game-tug').schema.parse({}) as { goal: number }).goal).toBe(5);
    expect((getWidgetDefinition('game-track').schema.parse({}) as { goal: number }).goal).toBe(10);
  });
});

describe('súťažné hry – hranie', () => {
  it('pred štartom sa nedá odpovedať; po štarte áno', () => {
    render(<WidgetHarness type="game-track" config={{ players: 2 }} />);
    expect(screen.getByTestId('game-start')).toBeInTheDocument();
    expect(within(zone(0)).getAllByTestId('game-option').every((o) => (o as HTMLButtonElement).disabled)).toBe(true);
    start();
    expect(screen.queryByTestId('game-start')).toBeNull();
    expect(within(zone(0)).getAllByTestId('game-option').some((o) => !(o as HTMLButtonElement).disabled)).toBe(true);
  });

  it('počet zón zodpovedá počtu hráčov (1 až 4)', () => {
    for (const n of [1, 2, 3, 4]) {
      const { unmount } = render(<WidgetHarness type="game-balloons" config={{ players: n }} />);
      expect(screen.getAllByTestId(/^game-zone-\d$/)).toHaveLength(n);
      unmount();
    }
  });

  it('všetci hráči sú vedľa seba v jednom rade (aj štyria), nie 2×2', () => {
    for (const n of [2, 3, 4]) {
      const { unmount } = render(<WidgetHarness type="game-track" config={{ players: n }} />);
      const grid = zone(0).parentElement as HTMLElement;
      expect(grid.style.gridTemplateColumns).toContain(`repeat(${n},`);
      expect(grid.style.gridTemplateRows).toContain('repeat(1,');
      unmount();
    }
  });

  it('dráha: správna odpoveď posunie len svojho hráča; vyhráva ten, kto prvý dôjde do cieľa', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="game-track" config={{ players: 2, goal: 3 }} />);
    start();
    solveFor(0);
    expect(within(zone(0)).getByTestId('game-visual').querySelector('span:last-child')!.getAttribute('style')).toContain('left');
    solveFor(1);
    solveFor(0);
    solveFor(0);
    expect(screen.getByTestId('game-winner')).toHaveTextContent('Hráč 1 vyhráva!');
    expect(screen.getByTestId('game-wins-0')).toHaveTextContent('🏆 1');
    expect(screen.getByTestId('game-wins-1')).toHaveTextContent('🏆 0');
  });

  it('zlá odpoveď hráča na chvíľu zdrží, ostatní hrajú ďalej', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="game-track" config={{ players: 2, goal: 5 }} />);
    start();
    const prompt = promptOf(0);
    const wrong = within(zone(0)).getAllByTestId('game-option').find((o) => o.textContent !== solve(prompt))!;
    fireEvent.click(wrong);
    expect(wrong.dataset.state).toBe('wrong');
    expect(within(zone(0)).getAllByTestId('game-option').every((o) => (o as HTMLButtonElement).disabled)).toBe(true);
    expect(screen.getByTestId('game-hint-0')).toHaveTextContent('Počkaj');
    expect(within(zone(1)).getAllByTestId('game-option').some((o) => !(o as HTMLButtonElement).disabled)).toBe(true);
    act(() => void vi.advanceTimersByTime(1500));
    expect(within(zone(0)).getAllByTestId('game-option').some((o) => !(o as HTMLButtonElement).disabled)).toBe(true);
  });

  it('balóny: za každú správnu odpoveď praskne jeden balón', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="game-balloons" config={{ players: 1, goal: 4 }} />);
    start();
    const balloons = () => within(zone(0)).getByTestId('game-visual').textContent!.match(/🎈/g)?.length ?? 0;
    expect(balloons()).toBe(4);
    solveFor(0);
    expect(balloons()).toBe(3);
    solveFor(0);
    expect(balloons()).toBe(2);
  });

  it('nádoba: plnenie sa ukáže v percentách šírky', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="game-fill" config={{ players: 1, goal: 4 }} />);
    start();
    solveFor(0);
    const fill = Array.from(within(zone(0)).getByTestId('game-visual').querySelectorAll('div')).pop() as HTMLElement; // vnútorný pásik plnenia
    expect(fill.style.width).toBe('25%');
  });

  it('lano: vždy sú 2 hráči a značka sa posúva k strane toho, kto vedie', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="game-tug" config={{ players: 4, goal: 3 }} />);
    expect(screen.getAllByTestId(/^game-zone-\d$/)).toHaveLength(2);
    start();
    const pos = () => Number(screen.getByTestId('game-rope').dataset.position);
    expect(pos()).toBe(0);
    solveFor(1);
    expect(pos()).toBeGreaterThan(0);
    solveFor(0);
    solveFor(0);
    expect(pos()).toBeLessThan(0); // 2 : 1
    expect(screen.queryByTestId('game-winner')).toBeNull();
    solveFor(0);
    solveFor(0); // 4 : 1, náskok 3 = cieľ
    expect(screen.getByTestId('game-winner')).toHaveTextContent('Hráč 1 vyhráva!');
  });

  it('jeden hráč: po dokončení hlási „je v cieli“; „Hrať znova“ vráti na štart', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="game-track" config={{ players: 1, goal: 3 }} />);
    start();
    solveFor(0);
    solveFor(0);
    solveFor(0);
    expect(screen.getByTestId('game-winner')).toHaveTextContent('je v cieli');
    fireEvent.click(screen.getByTestId('game-again'));
    expect(screen.getByTestId('game-start')).toBeInTheDocument();
  });

  it('výhry sa dajú vynulovať', () => {
    vi.useFakeTimers();
    render(<WidgetHarness type="game-track" config={{ players: 1, goal: 3, wins: [2] }} />);
    start();
    solveFor(0);
    solveFor(0);
    solveFor(0);
    expect(screen.getByTestId('game-wins-0')).toHaveTextContent('🏆 3');
    fireEvent.click(screen.getByTestId('game-reset-wins'));
    expect(screen.getByTestId('game-wins-0')).toHaveTextContent('🏆 0');
  });

  it('slovenčina: ukáže pokyn a ponúka možnosti', () => {
    render(<WidgetHarness type="game-track" config={{ players: 1, subject: 'slovak', slovakMode: 'syllables' }} />);
    expect(screen.getByTestId('game-hint-0')).toHaveTextContent('Koľko má slovo slabík?');
    expect(within(zone(0)).getAllByTestId('game-option').map((o) => o.textContent)).toEqual(['1', '2', '3', '4']);
  });

  it('vlastné mená hráčov sa zobrazia', () => {
    render(<WidgetHarness type="game-track" config={{ players: 2, names: ['Anka', ''] }} />);
    expect(zone(0)).toHaveAccessibleName('Anka');
    expect(zone(1)).toHaveAccessibleName('Hráč 2');
  });
});
