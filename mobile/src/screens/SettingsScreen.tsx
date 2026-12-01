import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';

import { testConnection } from '../api';
import { Button } from '../components/Button';
import { detectedApiUrl, resolveSettings, type StoredSettings } from '../settings';
import { styles } from '../theme';

type Props = {
  initial: StoredSettings;
  onSave: (settings: StoredSettings) => Promise<void>;
  onClose: () => void;
};

export function SettingsScreen({ initial, onSave, onClose }: Props) {
  const [form, setForm] = useState(initial);
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const detected = detectedApiUrl();

  const update = (patch: Partial<StoredSettings>) => {
    setForm((current) => ({ ...current, ...patch }));
    setStatus(null);
  };

  async function onTest() {
    setTesting(true);
    setStatus(null);
    try {
      const settings = resolveSettings(form);
      await testConnection(settings);
      setStatus({ ok: true, message: `Connected to ${settings.apiUrl} ✔` });
    } catch (e) {
      setStatus({ ok: false, message: e instanceof Error ? e.message : String(e) });
    } finally {
      setTesting(false);
    }
  }

  async function onPressSave() {
    try {
      await onSave(form);
      onClose();
    } catch {
      setStatus({ ok: false, message: 'Could not save the settings.' });
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
        <Button title="Cancel" onPress={onClose} />
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>API address (leave empty for automatic)</Text>
        <TextInput
          style={styles.input}
          value={form.apiUrlOverride}
          onChangeText={(apiUrlOverride) => update({ apiUrlOverride })}
          placeholder={detected || 'http://192.168.x.x:8080'}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
        <Text style={styles.muted}>
          {detected
            ? `Detected your PC: ${detected}`
            : "Your PC's address could not be detected: type http://<PC LAN IP>:8080"}
        </Text>

        <Text style={styles.label}>Username</Text>
        <TextInput
          style={styles.input}
          value={form.username}
          onChangeText={(username) => update({ username })}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          value={form.password}
          onChangeText={(password) => update({ password })}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Text style={styles.muted}>Use APP_USER / APP_PASSWORD from backend/.env.</Text>

        <Button title="Test connection" busy={testing} onPress={onTest} />
        <Button title="Save" primary onPress={onPressSave} />
        {status && <Text style={status.ok ? styles.ok : styles.error}>{status.message}</Text>}
      </View>
    </ScrollView>
  );
}
