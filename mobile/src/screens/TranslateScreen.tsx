import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { MAX_LENGTH, translate, type Settings, type Translation } from '../api';
import { Button } from '../components/Button';
import { readAloud, stopReading } from '../readAloud';
import { styles } from '../theme';

const LANGUAGES = [
  { code: 'auto', label: 'Auto' },
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'French' },
  { code: 'es', label: 'Spanish' },
  { code: 'ar', label: 'Arabic (MSA)' },
];

type Audio = 'idle' | 'loading' | 'playing';

type Props = {
  settings: Settings;
  onOpenSettings: () => void;
};

export function TranslateScreen({ settings, onOpenSettings }: Props) {
  const [text, setText] = useState('');
  const [sourceLang, setSourceLang] = useState('auto');
  const [result, setResult] = useState<Translation | null>(null);
  const [busy, setBusy] = useState(false);
  const [audio, setAudio] = useState<Audio>('idle');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => stopReading, []); // stop audio when leaving the screen

  const stop = () => {
    stopReading();
    setAudio('idle');
  };

  async function onTranslate() {
    if (!text.trim() || busy) return;
    Keyboard.dismiss();
    stop();
    setBusy(true);
    setError('');
    setNotice('');
    setCopied(false);
    try {
      setResult(await translate(settings, text.trim(), sourceLang));
    } catch (e) {
      setResult(null);
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function onReadAloud() {
    if (!result) return;
    if (audio !== 'idle') return stop();
    setAudio('loading');
    setError('');
    setNotice('');
    let finished = false;
    try {
      const message = await readAloud(settings, result.translation, () => {
        finished = true;
        setAudio('idle');
      });
      if (message) setNotice(message);
      // Keep "idle" if the user pressed Stop, or playback already ended.
      setAudio((state) => (state === 'loading' && !finished ? 'playing' : state));
    } catch (e) {
      setAudio('idle');
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function onCopy() {
    if (!result) return;
    await Clipboard.setStringAsync(result.translation);
    setCopied(true);
  }

  function onClear() {
    stop();
    setText('');
    setResult(null);
    setError('');
    setNotice('');
  }

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Text style={styles.title}>Darija Translator</Text>
        <Button title="⚙️ Settings" onPress={onOpenSettings} />
      </View>

      <View style={styles.card}>
        <View style={styles.row}>
          {LANGUAGES.map((language) => {
            const selected = language.code === sourceLang;
            return (
              <Pressable
                key={language.code}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setSourceLang(language.code)}
                style={[styles.chip, selected && styles.chipSelected]}
              >
                <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{language.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={MAX_LENGTH}
          placeholder="Type or paste your text…"
        />
        <Text style={styles.muted}>
          {text.length} / {MAX_LENGTH} · 🎤 Voice input is available in the Chrome extension
        </Text>
        <Button title="Translate to Darija" primary busy={busy} disabled={!text.trim()} onPress={onTranslate} />
        {(text !== '' || result) && <Button title="Clear" onPress={onClear} />}
      </View>

      {error !== '' && <Text style={styles.error}>{error}</Text>}

      {result && (
        <View style={[styles.card, styles.resultCard]}>
          <Text style={styles.muted}>
            {result.sourceLang.toUpperCase()} → Darija · {result.model}
          </Text>
          <Text style={styles.translation} selectable>
            {result.translation}
          </Text>
          {result.transliteration ? (
            <Text style={styles.transliteration} selectable>
              {result.transliteration}
            </Text>
          ) : null}
          <View style={styles.row}>
            <Button
              title={audio === 'idle' ? '🔊 Read aloud' : audio === 'loading' ? 'Generating… (tap to stop)' : '⏹ Stop'}
              onPress={onReadAloud}
            />
            <Button title={copied ? '✅ Copied' : '📋 Copy'} onPress={onCopy} />
          </View>
        </View>
      )}

      {notice !== '' && <Text style={styles.notice}>{notice}</Text>}
    </ScrollView>
  );
}
