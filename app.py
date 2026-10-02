import logging
import time
import requests
from flask import Flask, render_template, request, jsonify
from deep_translator import MyMemoryTranslator

app = Flask(__name__)
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

SUPPORTED_LANGUAGES = [
    {"code": "auto", "name": "Auto Detect", "native": "Auto Detect", "flag": "🌐"},
    {"code": "en", "name": "English", "native": "English", "flag": "🇺🇸"},
    {"code": "es", "name": "Spanish", "native": "Español", "flag": "🇪🇸"},
    {"code": "fr", "name": "French", "native": "Français", "flag": "🇫🇷"},
    {"code": "de", "name": "German", "native": "Deutsch", "flag": "🇩🇪"},
    {"code": "hi", "name": "Hindi", "native": "हिन्दी", "flag": "🇮🇳"},
    {"code": "zh-CN", "name": "Chinese (Simplified)", "native": "简体中文", "flag": "🇨🇳"},
    {"code": "zh-TW", "name": "Chinese (Traditional)", "native": "繁體中文", "flag": "🇹🇼"},
    {"code": "ja", "name": "Japanese", "native": "日本語", "flag": "🇯🇵"},
    {"code": "ko", "name": "Korean", "native": "한국어", "flag": "🇰🇷"},
    {"code": "ar", "name": "Arabic", "native": "العربية", "flag": "🇸🇦", "dir": "rtl"},
    {"code": "ru", "name": "Russian", "native": "Русский", "flag": "🇷🇺"},
    {"code": "pt", "name": "Portuguese", "native": "Português", "flag": "🇵🇹"},
    {"code": "it", "name": "Italian", "native": "Italiano", "flag": "🇮🇹"},
    {"code": "nl", "name": "Dutch", "native": "Nederlands", "flag": "🇳🇱"},
    {"code": "tr", "name": "Turkish", "native": "Türkçe", "flag": "🇹🇷"},
    {"code": "pl", "name": "Polish", "native": "Polski", "flag": "🇵🇱"},
    {"code": "sv", "name": "Swedish", "native": "Svenska", "flag": "🇸🇪"},
    {"code": "id", "name": "Indonesian", "native": "Bahasa Indonesia", "flag": "🇮🇩"},
    {"code": "vi", "name": "Vietnamese", "native": "Tiếng Việt", "flag": "🇻🇳"},
    {"code": "th", "name": "Thai", "native": "ไทย", "flag": "🇹🇭"},
    {"code": "el", "name": "Greek", "native": "Ελληνικά", "flag": "🇬🇷"},
    {"code": "cs", "name": "Czech", "native": "Čeština", "flag": "🇨🇿"},
    {"code": "da", "name": "Danish", "native": "Dansk", "flag": "🇩🇰"},
    {"code": "fi", "name": "Finnish", "native": "Suomi", "flag": "🇫🇮"},
    {"code": "uk", "name": "Ukrainian", "native": "Українська", "flag": "🇺🇦"},
    {"code": "he", "name": "Hebrew", "native": "עברית", "flag": "🇮🇱", "dir": "rtl"},
    {"code": "bn", "name": "Bengali", "native": "বাংলা", "flag": "🇧🇩"},
    {"code": "pa", "name": "Punjabi", "native": "ਪੰਜਾਬੀ", "flag": "🇮🇳"},
    {"code": "ur", "name": "Urdu", "native": "اردو", "flag": "🇵🇰", "dir": "rtl"},
    {"code": "ta", "name": "Tamil", "native": "தமிழ்", "flag": "🇮🇳"},
    {"code": "te", "name": "Telugu", "native": "తెలుగు", "flag": "🇮🇳"},
    {"code": "mr", "name": "Marathi", "native": "मराठी", "flag": "🇮🇳"},
    {"code": "gu", "name": "Gujarati", "native": "ગુજરાતી", "flag": "🇮🇳"},
    {"code": "ml", "name": "Malayalam", "native": "മലയാളം", "flag": "🇮🇳"},
    {"code": "ne", "name": "Nepali", "native": "नेपाली", "flag": "🇳🇵"},
    {"code": "fa", "name": "Persian", "native": "فارسی", "flag": "🇮🇷", "dir": "rtl"},
    {"code": "no", "name": "Norwegian", "native": "Norsk", "flag": "🇳🇴"},
    {"code": "ro", "name": "Romanian", "native": "Română", "flag": "🇷🇴"},
    {"code": "hu", "name": "Hungarian", "native": "Magyar", "flag": "🇭🇺"}
]

LANGUAGE_MAP = {lang["code"]: lang["name"] for lang in SUPPORTED_LANGUAGES}


def translate_with_google(text: str, source: str = "auto", target: str = "es"):
    """
    Translates text using Google GTX HTTP service.
    Handles multi-line and chunked responses.
    """
    url = "https://translate.googleapis.com/translate_a/single"
    params = {
        "client": "gtx",
        "sl": source,
        "tl": target,
        "dt": "t",
        "q": text,
    }
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }

    response = requests.get(url, params=params, headers=headers, timeout=10)
    response.raise_for_status()
    data = response.json()

    translated_parts = []
    if data and isinstance(data, list) and len(data) > 0 and isinstance(data[0], list):
        for part in data[0]:
            if part and len(part) > 0 and part[0]:
                translated_parts.append(part[0])

    translated_text = "".join(translated_parts)
    detected_lang = source
    if len(data) > 2 and data[2]:
        detected_lang = data[2]

    return translated_text, detected_lang


def translate_with_mymemory(text: str, source: str = "auto", target: str = "es"):
    """
    Fallback translation engine using MyMemory via deep-translator.
    """
    src = "en" if source == "auto" else source
    translator = MyMemoryTranslator(source=src, target=target)
    translated = translator.translate(text)
    return translated, src


def perform_translation(text: str, source: str = "auto", target: str = "es"):
    """
    Orchestrates translation with automatic fallbacks and error handling.
    """
    text = text.strip()
    if not text:
        return "", source

    try:
        translated, detected = translate_with_google(text, source, target)
        if translated:
            return translated, detected
    except Exception as e:
        logging.warning("Google GTX failed: %s. Attempting fallback...", e)

    try:
        translated, detected = translate_with_mymemory(text, source, target)
        if translated:
            return translated, detected
    except Exception as e:
        logging.error("Fallback translation also failed: %s", e)
        raise RuntimeError("All translation engines failed. Please try again.")

    return text, source


@app.route("/")
def index():
    return render_template("index.html", languages=SUPPORTED_LANGUAGES)


@app.route("/api/languages", methods=["GET"])
def get_languages():
    return jsonify({"languages": SUPPORTED_LANGUAGES})


@app.route("/api/translate", methods=["POST"])
def api_translate():
    try:
        data = request.get_json(force=True, silent=True) or {}
        text = data.get("text", "")
        source = data.get("source", "auto")
        target = data.get("target", "es")

        if not text or not text.strip():
            return jsonify({
                "success": False,
                "error": "Please provide text to translate."
            }), 400

        if target == "auto":
            target = "en"

        start_time = time.time()
        translated_text, detected_lang = perform_translation(text, source, target)
        elapsed_ms = round((time.time() - start_time) * 1000)

        detected_name = LANGUAGE_MAP.get(detected_lang, detected_lang.upper())
        target_name = LANGUAGE_MAP.get(target, target.upper())

        return jsonify({
            "success": True,
            "original_text": text,
            "translated_text": translated_text,
            "source_code": source,
            "detected_code": detected_lang,
            "detected_name": detected_name,
            "target_code": target,
            "target_name": target_name,
            "char_count": len(text),
            "word_count": len(text.split()),
            "elapsed_ms": elapsed_ms
        })

    except Exception as err:
        logging.exception("Translation error occurred")
        return jsonify({
            "success": False,
            "error": str(err) or "An unexpected error occurred during translation."
        }), 500


@app.route("/api/detect", methods=["POST"])
def api_detect():
    try:
        data = request.get_json(force=True, silent=True) or {}
        text = data.get("text", "")
        if not text.strip():
            return jsonify({"success": False, "error": "No text provided"}), 400

        _, detected_lang = translate_with_google(text[:200], source="auto", target="en")
        detected_name = LANGUAGE_MAP.get(detected_lang, detected_lang.upper())

        return jsonify({
            "success": True,
            "detected_code": detected_lang,
            "detected_name": detected_name
        })
    except Exception as err:
        return jsonify({"success": False, "error": str(err)}), 500


if __name__ == "__main__":
    logging.info("Starting LingoSphere Translator server on http://127.0.0.1:5000")
    app.run(host="0.0.0.0", port=5000, debug=True)
