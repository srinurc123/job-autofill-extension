import { browser } from 'wxt/browser';
import {
  type Settings,
  SettingsSchema,
  createDefaultSettings,
} from '../schemas/profile';

const SETTINGS_KEY = 'job_autofill_settings';

export async function loadSettings(): Promise<Settings> {
  const result = await browser.storage.local.get(SETTINGS_KEY);
  const raw = result[SETTINGS_KEY];
  if (!raw) return createDefaultSettings();
  const parsed = SettingsSchema.safeParse(raw);
  return parsed.success ? parsed.data : createDefaultSettings();
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  const validated = SettingsSchema.parse(settings);
  await browser.storage.local.set({ [SETTINGS_KEY]: validated });
  return validated;
}

export async function clearSettings(): Promise<void> {
  await browser.storage.local.remove(SETTINGS_KEY);
}
