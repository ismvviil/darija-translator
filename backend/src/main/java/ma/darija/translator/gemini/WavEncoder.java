package ma.darija.translator.gemini;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Gemini TTS models return either a ready WAV file or raw 16-bit PCM
 * ({@code audio/L16;codec=pcm;rate=24000}). This helper always yields a playable WAV.
 */
final class WavEncoder {

    private static final Pattern RATE = Pattern.compile("rate=(\\d+)");
    private static final int DEFAULT_SAMPLE_RATE = 24_000;

    private WavEncoder() {
    }

    static byte[] ensureWav(byte[] audio, String mimeType) {
        if (isRiff(audio)) {
            return audio;
        }
        int sampleRate = DEFAULT_SAMPLE_RATE;
        if (mimeType != null) {
            Matcher m = RATE.matcher(mimeType);
            if (m.find()) {
                sampleRate = Integer.parseInt(m.group(1));
            }
        }
        return wrapPcm16Mono(audio, sampleRate);
    }

    static boolean isRiff(byte[] data) {
        return data.length >= 12
                && data[0] == 'R' && data[1] == 'I' && data[2] == 'F' && data[3] == 'F'
                && data[8] == 'W' && data[9] == 'A' && data[10] == 'V' && data[11] == 'E';
    }

    static byte[] wrapPcm16Mono(byte[] pcm, int sampleRate) {
        int channels = 1;
        int bitsPerSample = 16;
        int byteRate = sampleRate * channels * bitsPerSample / 8;
        ByteBuffer buf = ByteBuffer.allocate(44 + pcm.length).order(ByteOrder.LITTLE_ENDIAN);
        buf.put("RIFF".getBytes()).putInt(36 + pcm.length).put("WAVE".getBytes());
        buf.put("fmt ".getBytes()).putInt(16).putShort((short) 1).putShort((short) channels)
                .putInt(sampleRate).putInt(byteRate).putShort((short) (channels * bitsPerSample / 8))
                .putShort((short) bitsPerSample);
        buf.put("data".getBytes()).putInt(pcm.length).put(pcm);
        return buf.array();
    }
}
