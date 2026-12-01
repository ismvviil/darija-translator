"""Plays WAV audio using what the operating system provides (no extra dependency)."""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
import tempfile


def save_temp_wav(wav: bytes) -> str:
    handle, path = tempfile.mkstemp(prefix="darija-", suffix=".wav")
    with os.fdopen(handle, "wb") as file:
        file.write(wav)
    return path


def play(path: str, block: bool = True) -> None:
    """Plays a WAV file. With ``block=False`` it returns immediately."""
    if sys.platform == "win32":
        import winsound

        flags = winsound.SND_FILENAME | (0 if block else winsound.SND_ASYNC)
        winsound.PlaySound(path, flags)
        return

    player = shutil.which("afplay") or shutil.which("aplay") or shutil.which("paplay")
    if player is None:
        raise RuntimeError("No audio player found (afplay, aplay or paplay).")
    if block:
        subprocess.run([player, path], check=True)
    else:
        subprocess.Popen([player, path])


def stop() -> None:
    """Stops asynchronous playback (Windows only)."""
    if sys.platform == "win32":
        import winsound

        winsound.PlaySound(None, 0)
