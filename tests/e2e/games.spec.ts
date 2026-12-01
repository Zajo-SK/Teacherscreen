import { expect, test } from './fixtures';
import { addWidget, dragBy, newScreen, openApp, widget } from './helpers';

const TYPES = ['game-track', 'game-balloons', 'game-fill', 'game-tug'] as const;

function solve(prompt: string): string {
  const m = prompt.match(/^(\d+) ([+−]) (\d+) = \?$/)!;
  return String(m[2] === '+' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3]));
}

test.describe('súťažné hry', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ts.notour', '1'));
  });

  test('tlačidlo „Hry“ otvorí ponuku so všetkými hrami a hry nie sú medzi bežnými widgetmi', async ({ page }) => {
    await openApp(page);
    await newScreen(page, false);
    await page.getByTestId('bar-games-btn').click();
    for (const type of TYPES) await expect(page.getByTestId(`game-card-${type}`)).toBeVisible();
    await expect(page.getByTestId('bar-games')).toContainText('Preťahovanie lanom');
    await page.getByTestId('game-card-game-balloons').click();
    await expect(widget(page, 'game-balloons')).toBeVisible();
    await expect(page.getByTestId('bar-games')).toHaveCount(0); // ponuka sa po výbere zavrie
    // „Viac“ hry neobsahuje
    await page.getByTestId('bar-more-btn').click();
    await expect(page.getByTestId('bar-more')).toBeVisible();
    for (const type of TYPES) await expect(page.getByTestId(`add-${type}`)).toHaveCount(0);
  });

  test('dvaja hráči: Štart, správne odpovede posúvajú hráča a vyhráva ten, kto je prvý v cieli', async ({ page }) => {
    await openApp(page);
    await newScreen(page, false);
    await addWidget(page, 'game-track');
    const w = widget(page, 'game-track');
    await expect(w.getByTestId('game-start')).toBeVisible();
    await w.getByTestId('game-start').click();
    const z0 = w.getByTestId('game-zone-0');
    for (let i = 0; i < 10; i++) {
      const prompt = (await z0.getByTestId('game-prompt').textContent())!;
      await z0.getByTestId('game-option').filter({ hasText: new RegExp(`^${solve(prompt)}$`) }).click();
    }
    await expect(w.getByTestId('game-winner')).toContainText('Hráč 1 vyhráva!');
    await expect(w.getByTestId('game-wins-0')).toContainText('1');
    await w.getByTestId('game-again').click();
    await expect(w.getByTestId('game-start')).toBeVisible();
  });

  test('hra sa dá presunúť za zónu hráča (živý režim) a lano má dvoch hráčov', async ({ page }) => {
    await openApp(page);
    await newScreen(page, false);
    await addWidget(page, 'game-tug');
    const w = widget(page, 'game-tug');
    await expect(w.getByTestId('game-rope')).toBeVisible();
    await expect(w.locator('[data-testid^="game-zone-"]')).toHaveCount(2);
    const before = await w.boundingBox();
    // chytíme okraj widgetu mimo tlačidiel
    await dragBy(page, { x: before!.x + 6, y: before!.y + before!.height / 2 }, 120, 60);
    const after = await w.boundingBox();
    expect(Math.round(after!.x - before!.x)).toBeGreaterThan(50);
  });

  test('počet hráčov v nastaveniach zmení počet zón', async ({ page }) => {
    await openApp(page);
    await newScreen(page, false);
    await addWidget(page, 'game-balloons');
    const w = widget(page, 'game-balloons');
    await expect(w.locator('[data-testid^="game-zone-"]')).toHaveCount(2);
    await page.getByTestId('widget-gear').click();
    await page.getByTestId('inspector').getByRole('button', { name: '4', exact: true }).click();
    await expect(w.locator('[data-testid^="game-zone-"]')).toHaveCount(4);
  });

  test('hra na čas: +2 za správnu, −1 za chybnú a po čase sa vyhodnotí víťaz', async ({ page }) => {
    await openApp(page);
    await newScreen(page, false);
    await addWidget(page, 'game-fill');
    const w = widget(page, 'game-fill');
    await page.getByTestId('widget-gear').click();
    const ins = page.getByTestId('inspector');
    await ins.getByRole('button', { name: 'Na čas', exact: true }).click();
    await ins.getByRole('button', { name: '30', exact: true }).click();
    await w.getByTestId('game-start').click();
    await expect(w.getByTestId('game-time')).toContainText('Zostáva');
    const z0 = w.getByTestId('game-zone-0');
    const prompt = (await z0.getByTestId('game-prompt').textContent())!;
    await z0.getByTestId('game-option').filter({ hasText: new RegExp(`^${solve(prompt)}$`) }).click();
    await expect(w.getByTestId('game-score-0')).toContainText('2');
    const next = (await z0.getByTestId('game-prompt').textContent())!;
    const wrong = z0.getByTestId('game-option').filter({ hasNotText: new RegExp(`^${solve(next)}$`) }).first();
    await wrong.click();
    await expect(w.getByTestId('game-score-0')).toContainText('1');
    // po uplynutí času (30 s) vyhráva Hráč 1
    await expect(w.getByTestId('game-winner')).toContainText('Hráč 1 vyhráva!', { timeout: 40_000 });
    await expect(w.getByTestId('game-scores')).toContainText('1 b.');
  });
});
