"""Generate the default pre-recorded audio sets (spec §6.1) with gTTS.

Usage: python3 tools/generate-audio.py
Output: audio/en/*.mp3, audio/bg/*.mp3, audio/en/praise/*.mp3,
        audio/bg/praise/*.mp3, audio/CREDITS.txt
The app falls back to SpeechSynthesis if any file is missing.
"""
import pathlib
import sys

try:
    from gtts import gTTS
except ImportError:
    sys.exit("gTTS not installed: pip3 install gTTS")

ROOT = pathlib.Path(__file__).resolve().parent.parent

LOCALES = {
    "en": {
        "lang": "en", "tld": "com",
        "words": {
            "0": "zero", "1": "one", "2": "two", "3": "three", "4": "four",
            "5": "five", "6": "six", "7": "seven", "8": "eight", "9": "nine",
            "star": "star", "hash": "hash", "wrong": "Try again",
        },
        "praise": {"great": "Great!", "yes": "Yes!", "well-done": "Well done!"},
    },
    "bg": {
        "lang": "bg", "tld": "com",
        "words": {
            "0": "нула", "1": "едно", "2": "две", "3": "три", "4": "четири",
            "5": "пет", "6": "шест", "7": "седем", "8": "осем", "9": "девет",
            "star": "звезда", "hash": "решетка", "wrong": "Опитай отново",
        },
        "praise": {"great": "Браво!", "yes": "Да!", "well-done": "Много добре!"},
    },
    "ro": {
        "lang": "ro", "tld": "com",
        "words": {
            "0": "zero", "1": "unu", "2": "doi", "3": "trei", "4": "patru",
            "5": "cinci", "6": "șase", "7": "șapte", "8": "opt", "9": "nouă",
            "star": "stea", "hash": "grilă", "wrong": "Încearcă din nou",
        },
        "praise": {"great": "Bravo!", "yes": "Da!", "well-done": "Foarte bine!"},
    },
    "sr": {
        "lang": "sr", "tld": "com",
        "words": {
            "0": "nula", "1": "jedan", "2": "dva", "3": "tri", "4": "četiri",
            "5": "pet", "6": "šest", "7": "sedam", "8": "osam", "9": "devet",
            "star": "zvezda", "hash": "rešetka", "wrong": "Pokušaj ponovo",
        },
        "praise": {"great": "Bravo!", "yes": "Da!", "well-done": "Odlično!"},
    },
    "hr": {
        "lang": "hr", "tld": "com",
        "words": {
            "0": "nula", "1": "jedan", "2": "dva", "3": "tri", "4": "četiri",
            "5": "pet", "6": "šest", "7": "sedam", "8": "osam", "9": "devet",
            "star": "zvijezda", "hash": "rešetka", "wrong": "Pokušaj ponovo",
        },
        "praise": {"great": "Bravo!", "yes": "Da!", "well-done": "Odlično!"},
    },
    "mk": {
        # Google Translate TTS has no Macedonian voice: use the closest
        # Cyrillic voice (bg) with Macedonian text. TTS fallback uses mk-MK.
        "lang": "bg", "tld": "com",
        "words": {
            "0": "нула", "1": "едно", "2": "две", "3": "три", "4": "четири",
            "5": "пет", "6": "шест", "7": "седем", "8": "осум", "9": "девет",
            "star": "ѕвезда", "hash": "решетка", "wrong": "Обиди се повторно",
        },
        "praise": {"great": "Браво!", "yes": "Да!", "well-done": "Многу добро!"},
    },
    "sq": {
        "lang": "sq", "tld": "com",
        "words": {
            "0": "zero", "1": "një", "2": "dy", "3": "tre", "4": "katër",
            "5": "pesë", "6": "gjashtë", "7": "shtatë", "8": "tetë", "9": "nëntë",
            "star": "yll", "hash": "rrjetë", "wrong": "Provo përsëri",
        },
        "praise": {"great": "Bravo!", "yes": "Po!", "well-done": "Shumë mirë!"},
    },
    "tr": {
        "lang": "tr", "tld": "com",
        "words": {
            "0": "sıfır", "1": "bir", "2": "iki", "3": "üç", "4": "dört",
            "5": "beş", "6": "altı", "7": "yedi", "8": "sekiz", "9": "dokuz",
            "star": "yıldız", "hash": "ızgara", "wrong": "Tekrar dene",
        },
        "praise": {"great": "Bravo!", "yes": "Evet!", "well-done": "Çok iyi!"},
    },
    "el": {
        "lang": "el", "tld": "com",
        "words": {
            "0": "μηδέν", "1": "ένα", "2": "δύο", "3": "τρία", "4": "τέσσερα",
            "5": "πέντε", "6": "έξι", "7": "επτά", "8": "οκτώ", "9": "εννέα",
            "star": "αστέρι", "hash": "χαστάγκ", "wrong": "Δοκίμασε ξανά",
        },
        "praise": {"great": "Μπράβο!", "yes": "Ναι!", "well-done": "Πολύ καλά!"},
    },
    "he": {
        # gTTS uses the old ISO code "iw" for Hebrew; TTS fallback uses he-IL.
        "lang": "iw", "tld": "com",
        "words": {
            "0": "אפס", "1": "אחד", "2": "שתיים", "3": "שלוש", "4": "ארבע",
            "5": "חמש", "6": "שש", "7": "שבע", "8": "שמונה", "9": "תשע",
            "star": "כוכב", "hash": "גריל", "wrong": "נסה שוב",
        },
        "praise": {"great": "כל הכבוד!", "yes": "כן!", "well-done": "עבודה טובה!"},
    },
    "uk": {
        "lang": "uk", "tld": "com",
        "words": {
            "0": "нуль", "1": "один", "2": "два", "3": "три", "4": "чотири",
            "5": "п'ять", "6": "шість", "7": "сім", "8": "вісім", "9": "дев'ять",
            "star": "зірка", "hash": "решітка", "wrong": "Спробуй ще раз",
        },
        "praise": {"great": "Браво!", "yes": "Так!", "well-done": "Дуже добре!"},
    },
}


def speak(text, path, lang, tld):
    gTTS(text=text, lang=lang, tld=tld).save(str(path))
    print(f"wrote {path.relative_to(ROOT)}")


for code, pack in LOCALES.items():
    base = ROOT / "audio" / code
    (base / "praise").mkdir(parents=True, exist_ok=True)
    for key, text in pack["words"].items():
        speak(text, base / f"{key}.mp3", pack["lang"], pack["tld"])
    for key, text in pack["praise"].items():
        speak(text, base / "praise" / f"{key}.mp3", pack["lang"], pack["tld"])

(ROOT / "audio" / "CREDITS.txt").write_text(
    "Audio generated with gTTS (Google Translate text-to-speech).\n"
    "audio/en/ — en-US, audio/bg/ — bg-BG, audio/ro/ — ro-RO, audio/sr/ — sr-RS,\n" "audio/hr/ — hr-HR, audio/mk/ — mk-MK, audio/sq/ — sq-AL, audio/tr/ — tr-TR. The voice output is free for\n"
    "use in this app. Replace any file with a parent/child recording via\n"
    "the in-app parent settings (hold the gear button for 1.5 s) — custom\n"
    "recordings stay on the device in IndexedDB, keyed per language.\n"
)
print("done")
