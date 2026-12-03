import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';
const MENU_ITEMS = [
  { name: 'Dashboard', file: 'dashboard' },
  { name: 'Risk Register', file: 'risks' },
  { name: 'Incidents', file: 'incidents' },
  { name: 'Controls', file: 'controls' },
  { name: 'ISO 27001', file: 'iso27001' }
];

test.describe('Auditoría Real de Usabilidad - RiskGuard', () => {
  test('Recorrer todas las vistas, validar UI/UX y generar capturas', async ({ page }) => {
    const consoleErrors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });

    for (const item of MENU_ITEMS) {
      // Hacer clic en el enlace o botón del menú lateral
      const navItem = page.locator('nav, aside').getByText(item.name, { exact: false }).first();
      if (await navItem.isVisible()) {
        await navItem.click();
        await page.waitForTimeout(800);
      }

      // 1. Verificar cero scroll horizontal global
      const hasOverflow = await page.evaluate(() =>
        document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(hasOverflow, `Desbordamiento horizontal en ${item.name}`).toBeFalsy();

      // 2. Verificar que ninguna píldora/badge se parta en 2 líneas
      const brokenBadges = await page.evaluate(() => {
        const badges = Array.from(document.querySelectorAll('td span'));
        return badges
          .filter(el => el.getBoundingClientRect().height > 32)
          .map(el => el.textContent.trim());
      });
      expect(brokenBadges, `Badges partidos en ${item.name}`).toEqual([]);

      // 3. Captura real de cada vista
      await page.screenshot({ path: `audit-${item.file}.png`, fullPage: true });
    }

    expect(consoleErrors, 'Errores en consola del navegador').toEqual([]);
  });
});
