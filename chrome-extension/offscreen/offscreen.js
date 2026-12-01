// Plays audio clips sent by the background worker. Responds when playback ends.
let current = null;

function stop() {
  if (current) {
    current.audio.pause();
    current.done({ ok: true, stopped: true });
    current = null;
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.target !== 'offscreen') return false;

  if (msg.type === 'stop') {
    stop();
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === 'play') {
    stop();
    const audio = new Audio(msg.src);
    const entry = { audio, done: sendResponse };
    current = entry;
    const finish = (result) => {
      if (current === entry) current = null;
      sendResponse(result);
    };
    audio.addEventListener('ended', () => finish({ ok: true }));
    audio.addEventListener('error', () => finish({ ok: false, error: 'Audio playback failed.' }));
    audio.play().catch((err) => finish({ ok: false, error: err.message }));
    return true; // respond asynchronously, when playback ends
  }
  return false;
});
