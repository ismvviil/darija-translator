// Settings storage: secure storage on a phone, localStorage in the browser.
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { defaultApiUrl, type Settings } from './api';

const KEY = 'darija-settings';
const isWeb = Platform.OS === 'web';

export const DEFAULT_URL = defaultApiUrl(isWeb ? null : Constants.expoConfig?.hostUri);

/** An empty apiUrl means "use DEFAULT_URL". */
export const EMPTY_SETTINGS: Settings = { apiUrl: '', username: 'admin', password: '' };

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = isWeb ? localStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    return raw ? { ...EMPTY_SETTINGS, ...JSON.parse(raw) } : EMPTY_SETTINGS;
  } catch {
    return EMPTY_SETTINGS;
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  const raw = JSON.stringify(settings);
  if (isWeb) localStorage.setItem(KEY, raw);
  else await SecureStore.setItemAsync(KEY, raw);
}
