"""Command-line client.

    python cli.py "Hello, how are you?"
    python cli.py --speak "Good night"
    python cli.py                     # interactive mode
"""

from __future__ import annotations

import argparse
import os
import sys

import audio
from translator_client import DarijaTranslatorClient, TranslatorError


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Translate text into Moroccan Darija.")
    parser.add_argument("text", nargs="*", help="text to translate (omit for interactive mode)")
    parser.add_argument("-s", "--source", default="auto",
                        help="source language code, e.g. en, fr (default: auto)")
    parser.add_argument("--speak", action="store_true", help="read the translation aloud")
    parser.add_argument("-o", "--output", metavar="FILE.wav",
                        help="save the spoken translation to a WAV file")
    return parser.parse_args(argv)


def translate_and_show(client: DarijaTranslatorClient, text: str, args: argparse.Namespace) -> bool:
    try:
        result = client.translate(text, args.source)
        print(f"[{result.source_lang} -> {result.target_lang}]")
        print(result.translation)
        if result.transliteration:
            print(result.transliteration)

        if args.speak or args.output:
            wav = client.speech(result.translation)
            if args.output:
                with open(args.output, "wb") as file:
                    file.write(wav)
                print(f"Audio saved to {args.output}")
            if args.speak:
                path = audio.save_temp_wav(wav)
                try:
                    audio.play(path)
                finally:
                    os.remove(path)
        return True
    except (TranslatorError, OSError, RuntimeError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return False


def interactive(client: DarijaTranslatorClient, args: argparse.Namespace) -> None:
    print("Type a sentence and press Enter (empty line or Ctrl+C to quit).")
    while True:
        try:
            text = input("\n> ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            return
        if not text:
            return
        translate_and_show(client, text, args)


def main(argv: list[str] | None = None) -> int:
    # Arabic output must not crash on Windows consoles that default to a legacy code page.
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="replace")

    args = parse_args(argv)
    try:
        client = DarijaTranslatorClient.from_env()
    except TranslatorError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    if args.text:
        return 0 if translate_and_show(client, " ".join(args.text), args) else 1
    interactive(client, args)
    return 0


if __name__ == "__main__":
    sys.exit(main())
