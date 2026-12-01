// Requests microphone access for the extension origin (then usable from the side panel).
const status = document.getElementById('status');
const btn = document.getElementById('allowBtn');

async function requestMic() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    status.className = 'ok';
    status.textContent = '✔ Microphone allowed. You can close this tab and use 🎤 in the side panel.';
    btn.hidden = true;
    setTimeout(() => window.close(), 2500);
  } catch (err) {
    status.className = '';
    status.textContent =
      err.name === 'NotAllowedError'
        ? 'Access was blocked. Click the camera/mic icon in the address bar to allow it, then retry.'
        : `Could not access the microphone: ${err.message}`;
  }
}

btn.addEventListener('click', requestMic);
requestMic();
