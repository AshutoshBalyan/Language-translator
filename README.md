# 🌐 LingoSphere AI Pro — Real-time Language Translator

An intelligent, full-stack multi-language translation web application built with **HTML5**, **Vanilla CSS3**, and **Python (Flask)**.

---

## ✨ Features

- **35+ Global Languages**: Seamless translation between English, Spanish, French, German, Hindi, Japanese, Chinese, Arabic, Russian, and more.
- **Auto-Detection**: Automatically detects the source language in real-time.
- **Instant Translation & Manual Mode**: Translates dynamically as you type (with smooth debouncing) or on demand with `Ctrl + Enter`.
- **🎙️ Speech Recognition (Voice Dictation)**: Speak into your microphone to dictate text in real-time using the Web Speech API.
- **🔊 Speech Synthesis (Text-to-Speech)**: Listen to native pronunciations in both original and translated languages.
- **🔄 Instant Language Swap**: Switch source and target languages (and text) with a single click or `Alt + S`.
- **🕒 Translation History**: Automatically saves recent translations to `localStorage` with quick reload and copy options.
- **🌓 Dark & Light Modes**: Sleek cyberpunk obsidian dark theme with glowing accents and an elegant pearl light theme.
- **📋 Clipboard & Export**: One-click copy with toast feedback and export to `.txt` file.
- **🛡️ Dual-Engine Architecture**: Google GTX engine backed by MyMemory translation fallback for high reliability.

---

## 🚀 Quick Start Guide

### 1. Install Dependencies
```bash
pip install -r requirements.txt
```

### 2. Run the Application
```bash
python app.py
```

### 3. Open in Your Browser
Visit [http://127.0.0.1:5000](http://127.0.0.1:5000) in Chrome, Edge, or Firefox.

---

## ⌨️ Keyboard Shortcuts
- `Ctrl + Enter` (or `Cmd + Enter`): Translate immediately
- `Alt + S`: Swap source and target languages
- `Esc`: Clear input or close history drawer

---

## 📁 Project Structure

```
├── app.py                  # Flask server & translation backend
├── requirements.txt        # Python package dependencies
├── templates/
│   └── index.html          # Semantic HTML5 layout
├── static/
│   ├── css/
│   │   └── style.css       # Design system, glassmorphism, responsive CSS
│   └── js/
│       └── app.js          # Interactive UI, Speech API, and API calls
└── README.md               # Documentation
```
