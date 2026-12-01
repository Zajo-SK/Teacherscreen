import { expect, test } from './fixtures';
import { addWidget, newScreen, openApp, widget } from './helpers';

test.describe('hry pre 1. stupeň', () => {
  test('Počítanie: pridá sa z lišty, správna odpoveď dá bod, zlá sa vypne', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ts.notour', '1'));
    await openApp(page);
    await newScreen(page, false);
    await addWidget(page, 'mathquiz');
    const w = widget(page, 'mathquiz');
    await expect(w.getByTestId('quiz-option')).toHaveCount(4);

    const prompt = (await w.getByTestId('quiz-prompt').textContent())!;
    const m = prompt.match(/^(\d+) ([+−]) (\d+) = \?$/)!;
    const right = String(m[2] === '+' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3]));

    // najprv zlá odpoveď
    const options = await w.getByTestId('quiz-option').allTextContents();
    const wrong = options.find((o) => o !== right)!;
    await w.getByTestId('quiz-option').filter({ hasText: new RegExp(`^${wrong}$`) }).click();
    await expect(w.getByTestId('quiz-feedback')).toContainText('Skús ešte raz');
    await w.getByTestId('quiz-option').filter({ hasText: new RegExp(`^${right}$`) }).click();
    await expect(w.getByTestId('quiz-feedback')).toContainText('Správne!');
    await expect(w.getByTestId('quiz-score')).toContainText('Body: 0'); // druhý pokus bod nedáva
    // po chvíli príde nová otázka
    await expect(w.getByTestId('quiz-feedback')).toHaveText('', { timeout: 4000 });
  });

  test('Slovenčina a Pexeso sa dajú pridať a ovládať', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ts.notour', '1'));
    await openApp(page);
    await newScreen(page, false);
    await addWidget(page, 'slovak');
    await addWidget(page, 'memory');
    await expect(widget(page, 'slovak').getByTestId('quiz-option')).toHaveCount(4);
    const cards = widget(page, 'memory').getByTestId('memory-card');
    await expect(cards).toHaveCount(12);
    await cards.nth(0).click();
    await expect(widget(page, 'memory').locator('[data-testid="memory-card"][data-state="open"]')).toHaveCount(1);
  });

  test('hru možno presunúť za ľubovoľné miesto mimo tlačidiel (živý režim)', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('ts.notour', '1'));
    await openApp(page);
    await newScreen(page, false);
    await addWidget(page, 'mathquiz');
    const w = widget(page, 'mathquiz');
    const before = await w.boundingBox();
    // chytíme horný okraj (pokyn nad zadaním), kde nie je tlačidlo
    await page.mouse.move(before!.x + 20, before!.y + 14);
    await page.mouse.down();
    await page.mouse.move(before!.x + 120, before!.y + 80, { steps: 6 });
    await page.mouse.up();
    const after = await w.boundingBox();
    expect(Math.round(after!.x - before!.x)).toBeGreaterThan(50);
  });
});
