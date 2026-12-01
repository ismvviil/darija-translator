// Read aloud: Gemini TTS through the backend, with the phone's own Arabic voice as a fallback.
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import * as Speech from 'expo-speech';

import { ApiError, speech, SPEECH_MAX_LENGTH, type Settings } from './api';

const audioFiles = new Map<string, string>(); // text -> file URI: replaying costs no quota
let player: AudioPlayer | null = null;
let session = 0; // bumped by stop(), so late results are ignored

export function stopReading(): void {
  session++;
  player?.remove();
  player = null;
  Speech.stop();
}

async function audioFileFor(settings: Settings, text: string): Promise<string> {
  const cached = audioFiles.get(text);
  if (cached && new File(cached).exists) return cached;
  if (text.length > SPEECH_MAX_LENGTH) {
    throw new ApiError(`Gemini read aloud is limited to ${SPEECH_MAX_LENGTH} characters.`);
  }
  const wav = await speech(settings, text);
  const file = new File(Paths.cache, `darija-${Date.now()}.wav`);
  file.create({ overwrite: true });
  await file.write(new Uint8Array(wav));
  audioFiles.set(text, file.uri);
  return file.uri;
}

/**
 * Starts reading the text.
 * @param onEnd called once playback finishes
 * @returns a notice to display when the phone voice had to be used, otherwise null
 */
export async function readAloud(settings: Settings, text: string, onEnd: () => void): Promise<string | null> {
  stopReading();
  const mine = session;
  // Play even when the iPhone's silent switch is on.
  await setAudioModeAsync({ playsInSilentMode: true });

  try {
    const uri = await audioFileFor(settings, text);
    if (mine !== session) return null;
    const current = createAudioPlayer(uri);
    player = current;
    current.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish && mine === session) {
        stopReading();
        onEnd();
      }
    });
    current.play();
    return null;
  } catch (error) {
    if (mine !== session) return null;
    // Wrong credentials must be fixed, not hidden behind the fallback.
    if (error instanceof ApiError && error.status === 401) throw error;
    const end = () => {
      if (mine === session) onEnd();
    };
    Speech.speak(text, { language: 'ar-SA', rate: 0.9, onDone: end, onError: end });
    const reason = error instanceof Error ? error.message : 'Gemini audio failed.';
    return `${reason} Using the phone's Arabic voice instead.`;
  }
}
