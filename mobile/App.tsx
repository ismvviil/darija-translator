import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { MAX_LENGTH, translate, type Settings, type Translation } from './src/api';
import { LogoLoader } from './src/LogoLoader';
import { readAloud } from './src/readAloud';
import { DEFAULT_URL, EMPTY_SETTINGS, loadSettings, saveSettings } from './src/settings';

export default function App() {
  const [settings, setSettings] = useState<Settings>(EMPTY_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);
  const [text, setText] = useState('');
  const [result, setResult] = useState<Translation | null>(null);
  const [busy, setBusy] = useState<'translate' | 'speech' | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    loadSettings().then((loaded) => {
      setSettings(loaded);
      if (!loaded.password) setShowSettings(true); // first launch
    });
  }, []);

  function updateSettings(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next).catch(() => setError('Could not save the settings.'));
  }

  const apiSettings = { ...settings, apiUrl: settings.apiUrl.trim() || DEFAULT_URL };

  async function run(action: 'translate' | 'speech', work: () => Promise<void>) {
    setBusy(action);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  const onTranslate = () =>
    run('translate', async () => {
      setResult(null);
      setResult(await translate(apiSettings, text.trim()));
    });

  const onReadAloud = () =>
    run('speech', async () => {
      if (result) await readAloud(apiSettings, result.translation);
    });

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen}>
        <StatusBar style="dark" />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.title}>Darija Translator</Text>
            <Pressable accessibilityRole="button" onPress={() => setShowSettings(!showSettings)}>
              <Text style={styles.link}>{showSettings ? 'Hide settings' : '⚙️ Settings'}</Text>
            </Pressable>
          </View>

          {showSettings && (
            <View style={styles.card}>
              <Text style={styles.label}>API address</Text>
              <TextInput
                style={styles.input}
                value={settings.apiUrl}
                onChangeText={(apiUrl) => updateSettings({ apiUrl })}
                placeholder={DEFAULT_URL}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.label}>Username</Text>
              <TextInput
                style={styles.input}
                value={settings.username}
                onChangeText={(username) => updateSettings({ username })}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={settings.password}
                onChangeText={(password) => updateSettings({ password })}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.muted}>APP_USER / APP_PASSWORD from backend/.env. Saved automatically.</Text>
            </View>
          )}

          <View style={styles.card}>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={text}
              onChangeText={setText}
              multiline
              maxLength={MAX_LENGTH}
              placeholder="Type text in any language…"
            />
            <Button
              title="Translate to Darija"
              primary
              busy={busy === 'translate'}
              disabled={!text.trim() || busy !== null}
              onPress={onTranslate}
            />
          </View>

          {busy === 'translate' && <LogoLoader />}

          {error !== '' && <Text style={styles.error}>{error}</Text>}

          {result && (
            <View style={[styles.card, styles.resultCard]}>
              <Text style={styles.muted}>{result.sourceLang.toUpperCase()} → Darija</Text>
              <Text style={styles.translation} selectable>
                {result.translation}
              </Text>
              {result.transliteration ? (
                <Text style={styles.transliteration} selectable>
                  {result.transliteration}
                </Text>
              ) : null}
              <Button title="🔊 Read aloud" busy={busy === 'speech'} disabled={busy !== null} onPress={onReadAloud} />
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  primary?: boolean;
  busy?: boolean;
  disabled?: boolean;
};

function Button({ title, onPress, primary, busy, disabled }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, primary && styles.primary, disabled && styles.dimmed]}
    >
      {busy && <ActivityIndicator color={primary ? '#fff' : '#c1272d'} />}
      <Text style={[styles.buttonText, primary && styles.primaryText]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f7f5f2' },
  // Keeps a phone-like column when running in a wide browser window.
  content: { padding: 16, gap: 12, width: '100%', maxWidth: 480, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 22, fontWeight: '700', color: '#c1272d' },
  link: { fontSize: 14, color: '#006233', fontWeight: '600' },
  card: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e3ded7', borderRadius: 14, padding: 12, gap: 10 },
  resultCard: { borderLeftWidth: 4, borderLeftColor: '#006233' },
  label: { fontSize: 13, fontWeight: '600', color: '#1f1f1f' },
  muted: { fontSize: 13, color: '#6b6b6b' },
  input: { borderWidth: 1, borderColor: '#e3ded7', borderRadius: 10, padding: 10, fontSize: 16, color: '#1f1f1f' },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  button: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#e3ded7',
    borderRadius: 10,
    paddingVertical: 12,
  },
  buttonText: { fontSize: 15, fontWeight: '600', color: '#1f1f1f' },
  primary: { backgroundColor: '#c1272d', borderColor: '#c1272d' },
  primaryText: { color: '#fff' },
  dimmed: { opacity: 0.5 },
  translation: { fontSize: 28, lineHeight: 46, color: '#1f1f1f', textAlign: 'right', writingDirection: 'rtl' },
  transliteration: { fontSize: 15, fontStyle: 'italic', color: '#6b6b6b' },
  error: { backgroundColor: '#fdecec', color: '#8a1c1c', padding: 12, borderRadius: 10 },
});
