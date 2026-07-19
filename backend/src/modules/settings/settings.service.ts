import { eq } from 'drizzle-orm';
import type { SettingsDTO, UpdateSettingsInput } from '@finance/shared';
import { db } from '../../db/client';
import { settings } from '../../db/schema';

const SETTINGS_ROW_ID = 1;

function toDTO(row: typeof settings.$inferSelect): SettingsDTO {
  return {
    displayCurrency: row.displayCurrency,
    lastExchangeRateRefreshAt: row.lastExchangeRateRefreshAt
      ? row.lastExchangeRateRefreshAt.toISOString()
      : null,
    onboardingCompletedAt: row.onboardingCompletedAt
      ? row.onboardingCompletedAt.toISOString()
      : null,
  };
}

function getOrCreateRow(): typeof settings.$inferSelect {
  const existing = db.select().from(settings).where(eq(settings.id, SETTINGS_ROW_ID)).get();
  if (existing) {
    return existing;
  }
  return db.insert(settings).values({ id: SETTINGS_ROW_ID }).returning().get();
}

export function getSettings(): SettingsDTO {
  return toDTO(getOrCreateRow());
}

export function getDisplayCurrency(): SettingsDTO['displayCurrency'] {
  return getOrCreateRow().displayCurrency;
}

export function updateSettings(input: UpdateSettingsInput): SettingsDTO {
  getOrCreateRow();
  const patch: Partial<typeof settings.$inferInsert> = {};
  if (input.displayCurrency != null) {
    patch.displayCurrency = input.displayCurrency;
  }
  if (input.onboardingCompleted === true) {
    patch.onboardingCompletedAt = new Date();
  }
  const row = db
    .update(settings)
    .set(patch)
    .where(eq(settings.id, SETTINGS_ROW_ID))
    .returning()
    .get();
  return toDTO(row);
}

export function completeOnboarding(): SettingsDTO {
  return updateSettings({ onboardingCompleted: true });
}

export function markExchangeRatesRefreshed(): void {
  getOrCreateRow();
  db.update(settings)
    .set({ lastExchangeRateRefreshAt: new Date() })
    .where(eq(settings.id, SETTINGS_ROW_ID))
    .run();
}
