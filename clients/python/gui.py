"""Desktop client (Tkinter).

    python gui.py
"""

from __future__ import annotations

import os
import tkinter as tk
from concurrent.futures import Future, ThreadPoolExecutor
from tkinter import messagebox, ttk

import audio
from translator_client import (MAX_LENGTH, SPEECH_MAX_LENGTH, DarijaTranslatorClient,
                               TranslatorError)

LANGUAGES = {
    "Auto-detect": "auto",
    "English": "en",
    "French": "fr",
    "Spanish": "es",
    "Arabic (MSA)": "ar",
    "German": "de",
}
RED = "#c1272d"


class TranslatorApp:
    def __init__(self, root: tk.Tk, client: DarijaTranslatorClient):
        self.root = root
        self.client = client
        # Network calls run in a worker thread so the window never freezes.
        self.executor = ThreadPoolExecutor(max_workers=1)
        self.translation = ""
        self.audio_path: str | None = None
        self.audio_text = ""

        root.title("Darija Translator")
        root.minsize(520, 500)
        root.protocol("WM_DELETE_WINDOW", self.close)
        self._build()

    def _build(self) -> None:
        frame = ttk.Frame(self.root, padding=14)
        frame.pack(fill="both", expand=True)
        frame.columnconfigure(0, weight=1)
        frame.rowconfigure(2, weight=1)
        frame.rowconfigure(5, weight=1)

        tk.Label(frame, text="Darija Translator", font=("Segoe UI", 18, "bold"),
                 fg=RED).grid(row=0, column=0, sticky="w")

        top = ttk.Frame(frame)
        top.grid(row=1, column=0, sticky="ew", pady=(10, 4))
        ttk.Label(top, text="From").pack(side="left")
        self.language = ttk.Combobox(top, values=list(LANGUAGES), state="readonly", width=16)
        self.language.current(0)
        self.language.pack(side="left", padx=8)

        self.source = tk.Text(frame, height=6, wrap="word", font=("Segoe UI", 11), undo=True)
        self.source.grid(row=2, column=0, sticky="nsew")
        self.source.bind("<Control-Return>", self._on_ctrl_enter)

        buttons = ttk.Frame(frame)
        buttons.grid(row=3, column=0, sticky="e", pady=8)
        ttk.Button(buttons, text="Clear", command=self.clear).pack(side="left", padx=4)
        self.translate_button = ttk.Button(buttons, text="Translate (Ctrl+Enter)",
                                           command=self.translate)
        self.translate_button.pack(side="left")

        ttk.Label(frame, text="Darija").grid(row=4, column=0, sticky="w")
        self.output = tk.Text(frame, height=5, wrap="word", font=("Segoe UI", 16),
                              state="disabled")
        self.output.tag_configure("rtl", justify="right")
        self.output.tag_configure("latin", font=("Segoe UI", 11, "italic"), foreground="#666")
        self.output.grid(row=5, column=0, sticky="nsew")

        actions = ttk.Frame(frame)
        actions.grid(row=6, column=0, sticky="ew", pady=(8, 0))
        self.speak_button = ttk.Button(actions, text="Read aloud", command=self.read_aloud,
                                       state="disabled")
        self.speak_button.pack(side="left")
        ttk.Button(actions, text="Stop", command=audio.stop).pack(side="left", padx=4)
        self.copy_button = ttk.Button(actions, text="Copy", command=self.copy, state="disabled")
        self.copy_button.pack(side="left")
        self.status = ttk.Label(actions, text="Ready")
        self.status.pack(side="right")

        self.source.focus_set()

    # ---------- background work ----------

    def _run(self, work, on_success) -> None:
        future: Future = self.executor.submit(work)
        self._poll(future, on_success)

    def _poll(self, future: Future, on_success) -> None:
        # Tkinter is only touched from the main thread.
        if not future.done():
            self.root.after(100, self._poll, future, on_success)
            return
        try:
            on_success(future.result())
        except (TranslatorError, OSError, RuntimeError) as exc:
            self.status.config(text="Error")
            messagebox.showerror("Darija Translator", str(exc))
        finally:
            self.translate_button.config(state="normal")
            if self.translation:
                self.speak_button.config(state="normal")

    # ---------- actions ----------

    def _on_ctrl_enter(self, _event) -> str:
        self.translate()
        return "break"  # don't insert a newline

    def translate(self) -> None:
        if str(self.translate_button["state"]) == "disabled":
            return
        text = self.source.get("1.0", "end").strip()
        if not text:
            return
        if len(text) > MAX_LENGTH:
            messagebox.showwarning("Darija Translator",
                                   f"The text must be at most {MAX_LENGTH} characters.")
            return
        language = LANGUAGES[self.language.get()]
        self.translate_button.config(state="disabled")
        self.speak_button.config(state="disabled")
        self.status.config(text="Translating...")
        self._run(lambda: self.client.translate(text, language), self._show)

    def _show(self, result) -> None:
        self.translation = result.translation
        self._set_output(result.translation, result.transliteration)
        self.copy_button.config(state="normal")
        self.status.config(text=f"{result.source_lang.upper()} → Darija")

    def _set_output(self, translation: str, transliteration: str | None) -> None:
        self.output.config(state="normal")
        self.output.delete("1.0", "end")
        self.output.insert("end", translation, "rtl")
        if transliteration:
            self.output.insert("end", "\n" + transliteration, "latin")
        self.output.config(state="disabled")

    def read_aloud(self) -> None:
        text = self.translation
        if not text:
            return
        if len(text) > SPEECH_MAX_LENGTH:
            messagebox.showwarning(
                "Darija Translator",
                f"Read aloud is limited to {SPEECH_MAX_LENGTH} characters.")
            return
        if self.audio_path and self.audio_text == text:
            audio.play(self.audio_path, block=False)  # replay without using quota
            return
        self.speak_button.config(state="disabled")
        self.status.config(text="Generating audio...")
        self._run(lambda: self.client.speech(text), lambda wav: self._play(text, wav))

    def _play(self, text: str, wav: bytes) -> None:
        self._delete_audio()
        self.audio_path = audio.save_temp_wav(wav)
        self.audio_text = text
        audio.play(self.audio_path, block=False)
        self.status.config(text="Playing")

    def copy(self) -> None:
        self.root.clipboard_clear()
        self.root.clipboard_append(self.translation)
        self.status.config(text="Copied")

    def clear(self) -> None:
        self.source.delete("1.0", "end")
        self._set_output("", None)
        self.translation = ""
        self.speak_button.config(state="disabled")
        self.copy_button.config(state="disabled")
        self.status.config(text="Ready")
        self.source.focus_set()

    def _delete_audio(self) -> None:
        audio.stop()
        if self.audio_path:
            try:
                os.remove(self.audio_path)
            except OSError:
                pass  # still in use: the OS cleans the temp folder later
            self.audio_path = None

    def close(self) -> None:
        self._delete_audio()
        self.executor.shutdown(wait=False, cancel_futures=True)
        self.root.destroy()


def main() -> None:
    root = tk.Tk()
    try:
        client = DarijaTranslatorClient.from_env()
    except TranslatorError as exc:
        root.withdraw()
        messagebox.showerror("Darija Translator", str(exc))
        root.destroy()
        return
    TranslatorApp(root, client)
    root.mainloop()


if __name__ == "__main__":
    main()
