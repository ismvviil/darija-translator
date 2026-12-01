// Read aloud with the backend's Gemini text-to-speech (works in the browser and in Expo Go).
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { ApiError, speech, SPEECH_MAX_LENGTH, type Settings } from './api';

const clips = new Map<string, string>(); // text -> audio URI: replaying costs no quota
let player: AudioPlayer | null = null;

/** Turns the WAV bytes into something the audio player can open. */
async function toUri(wav: ArrayBuffer): Promise<string> {
  if (Platform.OS === 'web') {
    return URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
  }
  const file = new File(Paths.cache, `darija-${Date.now()}.wav`);
  file.create({ overwrite: true });
  await file.write(new Uint8Array(wav));
  return file.uri;
}

export async function readAloud(settings: Settings, text: string): Promise<void> {
  if (text.length > SPEECH_MAX_LENGTH) {
    throw new ApiError(`Read aloud is limited to ${SPEECH_MAX_LENGTH} characters.`);
  }
  let uri = clips.get(text);
  if (!uri) {
    uri = await toUri(await speech(settings, text));
    clips.set(text, uri);
  }
  // Play even when the iPhone's silent switch is on.
  await setAudioModeAsync({ playsInSilentMode: true });
  player?.remove();
  player = createAudioPlayer(uri);
  player.play();
}
