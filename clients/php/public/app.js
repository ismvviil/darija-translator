// Progressive enhancement: the translation form works without JavaScript.
const form = document.getElementById('translateForm');
const submitBtn = document.getElementById('submitBtn');
const textArea = document.getElementById('text');

form.addEventListener('submit', () => {
  submitBtn.disabled = true;
  submitBtn.textContent = 'Translating…';
  document.getElementById('loader').hidden = false;
});
textArea.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) form.requestSubmit();
});

const speakBtn = document.getElementById('speakBtn');
const copyBtn = document.getElementById('copyBtn');
const translation = document.getElementById('translation');
const speechError = document.getElementById('speechError');
let audioUrl = null;

speakBtn?.addEventListener('click', async () => {
  speakBtn.disabled = true;
  speechError.hidden = true;
  speakBtn.textContent = '⏳ Generating audio…';
  try {
    if (!audioUrl) {
      const res = await fetch('speech.php', {
        method: 'POST',
        body: new URLSearchParams({ csrf: speakBtn.dataset.token, text: translation.textContent }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.message ?? `Read aloud failed (HTTP ${res.status}).`);
      }
      audioUrl = URL.createObjectURL(await res.blob());
    }
    await new Audio(audioUrl).play();
  } catch (err) {
    speechError.textContent = err.message;
    speechError.hidden = false;
  } finally {
    speakBtn.disabled = false;
    speakBtn.textContent = '🔊 Read aloud';
  }
});

copyBtn?.addEventListener('click', async () => {
  await navigator.clipboard.writeText(translation.textContent);
  copyBtn.textContent = '✅ Copied';
  setTimeout(() => (copyBtn.textContent = '📋 Copy'), 1200);
});
