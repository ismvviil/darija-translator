package ma.darija.translator.service;

/**
 * Reads Darija text aloud (text-to-speech).
 */
public interface SpeechService {

    /** @return a WAV audio file of the given text spoken in Moroccan Darija */
    byte[] speak(String text);
}
