// Settings are kept in the iOS Keychain / Android Keystore (expo-secure-store).
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

import { apiUrlFromHostUri, type Settings } from './api';

const KEY = 'darija-settings';

export type StoredSettings = {
  /** Empty = detect the PC's LAN address automatically. */
  apiUrlOverride: string;
  username: string;
  password: string;
};

export const EMPTY_SETTINGS: StoredSettings = { apiUrlOverride: '', username: 'admin', password: '' };

/** The PC's LAN address, taken from the Expo dev server this app was loaded from. */
export function detectedApiUrl(): string {
  return apiUrlFromHostUri(Constants.expoConfig?.hostUri);
}

export function resolveSettings(stored: StoredSettings): Settings {
  return {
    apiUrl: stored.apiUrlOverride.trim() || detectedApiUrl(),
    username: stored.username,
    password: stored.password,
  };
}

export async function loadSettings(): Promise<StoredSettings> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    return raw ? { ...EMPTY_SETTINGS, ...JSON.parse(raw) } : EMPTY_SETTINGS;
  } catch {
    return EMPTY_SETTINGS;
  }
}

export async function saveSettings(settings: StoredSettings): Promise<void> {
  await SecureStore.setItemAsync(KEY, JSON.stringify(settings));
}
