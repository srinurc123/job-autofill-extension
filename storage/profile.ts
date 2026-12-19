import { browser } from 'wxt/browser';
import {
  type Profile,
  ProfileSchema,
  createEmptyProfile,
  migrateProfileData,
} from '../schemas/profile';

const PROFILE_KEY = 'job_autofill_profile';

export async function loadProfile(): Promise<Profile> {
  const result = await browser.storage.local.get(PROFILE_KEY);
  const raw = result[PROFILE_KEY];
  if (!raw) {
    return createEmptyProfile();
  }
  const migrated = migrateProfileData(raw);
  const parsed = ProfileSchema.safeParse(migrated);
  if (parsed.success) {
    return parsed.data;
  }
  return createEmptyProfile();
}

export async function saveProfile(profile: Profile): Promise<Profile> {
  const normalized: Profile = {
    ...profile,
    personal: {
      ...profile.personal,
      fullName:
        profile.personal.fullName.trim() ||
        [profile.personal.firstName.trim(), profile.personal.lastName.trim()]
          .filter(Boolean)
          .join(' '),
    },
  };
  const validated = ProfileSchema.parse(normalized);
  await browser.storage.local.set({ [PROFILE_KEY]: validated });
  return validated;
}

export async function clearProfile(): Promise<void> {
  await browser.storage.local.remove(PROFILE_KEY);
}
