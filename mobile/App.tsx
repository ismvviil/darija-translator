import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { SettingsScreen } from './src/screens/SettingsScreen';
import { TranslateScreen } from './src/screens/TranslateScreen';
import { loadSettings, resolveSettings, saveSettings, type StoredSettings } from './src/settings';
import { colors, styles } from './src/theme';

export default function App() {
  const [settings, setSettings] = useState<StoredSettings | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    loadSettings().then((loaded) => {
      setSettings(loaded);
      if (!loaded.password) setShowSettings(true); // first launch
    });
  }, []);

  async function save(next: StoredSettings) {
    await saveSettings(next);
    setSettings(next);
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {!settings ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={colors.red} />
          ) : (
            <>
              {/* Stays mounted while Settings is open, so the typed text is kept. */}
              <View style={[styles.screen, showSettings && { display: 'none' }]}>
                <TranslateScreen settings={resolveSettings(settings)} onOpenSettings={() => setShowSettings(true)} />
              </View>
              {showSettings && (
                <SettingsScreen initial={settings} onSave={save} onClose={() => setShowSettings(false)} />
              )}
            </>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
