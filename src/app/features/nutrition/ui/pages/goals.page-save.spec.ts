import { RouterTestingHarness } from '@angular/router/testing';
import {
  choose, click, control, fillProfile, goalsUrl, openCatalog, seedWeight, setupCatalog, settle, storedSettings, text,
  typeIn, view, birthDate,
} from './goals.testing';

const status = (harness: RouterTestingHarness): string | undefined =>
  view(harness).querySelector('[role="status"]')?.textContent?.trim();
const alertText = (harness: RouterTestingHarness): string | undefined =>
  view(harness).querySelector('[role="alert"]')?.textContent?.trim();

describe('GoalsPage — save, overrides and no weight', () => {
  setupCatalog();

  describe('with a registered weight', () => {
    beforeEach(() => seedWeight(80));

    it('saves only on «Guardar», with exactly what was typed and no override', async () => {
      const harness = await openCatalog(goalsUrl);
      fillProfile(harness);
      await settle(harness);
      expect(await storedSettings()).toBeUndefined();

      await click(harness, 'Guardar');

      expect(status(harness)).toBe('Metas guardadas.');
      expect(await storedSettings()).toMatchObject({
        id: 'me', sex: 'male', birthDate, heightCm: 180, activityLevel: 'moderate', goal: 'maintain', proteinPerKg: 1.8,
      });
      expect(await storedSettings()).not.toHaveProperty('kcalOverride');
    });

    it('overrides one target keeping the calculated one as reference, persists it and can go back', async () => {
      const harness = await openCatalog(goalsUrl);
      fillProfile(harness);
      typeIn(harness, 'Calorías', '2500');
      await settle(harness);

      expect(text(harness)).toContain('Calculada: 2759 kcal');
      await click(harness, 'Guardar');
      expect(await storedSettings()).toMatchObject({ kcalOverride: 2500 });

      // Salir y volver arma la pantalla de nuevo: lo que se ve sale de lo guardado.
      await harness.navigateByUrl('/nutrition');
      await harness.navigateByUrl(goalsUrl);
      await settle(harness);
      const reopened = harness;
      expect(control(reopened, 'Calorías').value).toBe('2500');
      expect(control(reopened, 'Altura').value).toBe('180');
      expect(text(reopened)).toContain('Calculada: 2759 kcal');

      await click(reopened, 'Usar la calculada: Calorías');
      expect(control(reopened, 'Calorías').value).toBe('');
      await click(reopened, 'Guardar');
      expect(await storedSettings()).not.toHaveProperty('kcalOverride');
    });

    it('shows the entity error, writes nothing and keeps what was typed when the data is invalid', async () => {
      const harness = await openCatalog(goalsUrl);
      fillProfile(harness);
      typeIn(harness, 'Proteína (g por kg)', '2,5');

      await click(harness, 'Guardar');

      expect(alertText(harness)).toBe('Ajustes nutricionales no válidos: la proteína debe estar entre 1,6 y 2,2 g por kg');
      expect(status(harness)).toBeUndefined();
      expect(await storedSettings()).toBeUndefined();
      expect(control(harness, 'Proteína (g por kg)').value).toBe('2,5');
    });

    it('rejects a missing sex with the entity message', async () => {
      const harness = await openCatalog(goalsUrl);
      choose(harness, 'Objetivo', 'gain');

      await click(harness, 'Guardar');

      expect(alertText(harness)).toBe('Ajustes nutricionales no válidos: el sexo debe ser hombre o mujer');
    });
  });

  describe('without a registered weight', () => {
    it('shows a message and a link to register the weight instead of targets, and still saves the profile', async () => {
      const harness = await openCatalog(goalsUrl);
      fillProfile(harness);
      await settle(harness);

      expect(text(harness)).toContain('Registrá tu peso para calcular las metas.');
      const link = view(harness).querySelector('a[href="/health/body/new"]');
      expect(link?.textContent?.trim()).toBe('Registrar mi peso');
      expect(view(harness).querySelector('[data-reference]')).toBeNull();
      expect(() => control(harness, 'Calorías')).toThrow();
      expect(text(harness)).toContain('Es una estimación; no reemplaza a un profesional de la salud.');

      await click(harness, 'Guardar');
      expect(await storedSettings()).toMatchObject({ sex: 'male', heightCm: 180 });
    });
  });
});
