

document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Elements ---
    const sourceSelect = document.getElementById('source-language-select');
    const targetSelect = document.getElementById('target-language-select');
    const sourceTextarea = document.getElementById('source-textarea');
    const targetTextarea = document.getElementById('target-textarea');
    const translateBtn = document.getElementById('translate-action-btn');
    const swapBtn = document.getElementById('swap-lang-btn');
    const liveModeToggle = document.getElementById('live-mode-toggle');
    const actionSpinner = document.getElementById('action-spinner');
    const targetShimmer = document.getElementById('target-shimmer');

    // Tools & Meta
    const charCounter = document.getElementById('char-counter');
    const targetWordCount = document.getElementById('target-word-count');
    const detectedBadge = document.getElementById('detected-lang-badge');
    const detectedLangName = document.getElementById('detected-lang-name');
    const speedStat = document.getElementById('speed-stat');
    const speedMs = document.getElementById('speed-ms');

    // Action buttons
    const clearBtn = document.getElementById('clear-btn');
    const pasteBtn = document.getElementById('paste-btn');
    const micBtn = document.getElementById('mic-btn');
    const dictationIndicator = document.getElementById('dictation-indicator');
    const speakSourceBtn = document.getElementById('speak-source-btn');
    const speakTargetBtn = document.getElementById('speak-target-btn');
    const copyBtn = document.getElementById('copy-btn');
    const copyBtnText = document.getElementById('copy-btn-text');
    const downloadBtn = document.getElementById('download-btn');

    // Quick Pills
    const sourcePills = document.querySelectorAll('#source-quick-pills .pill');
    const targetPills = document.querySelectorAll('#target-quick-pills .pill');

    // Samples
    const sampleChips = document.querySelectorAll('.sample-chip');

    // Theme & History
    const themeToggleBtn = document.getElementById('theme-toggle-btn');
    const historyToggleBtn = document.getElementById('history-toggle-btn');
    const historyDrawer = document.getElementById('history-drawer');
    const drawerOverlay = document.getElementById('drawer-overlay');
    const closeHistoryBtn = document.getElementById('close-history-btn');
    const clearHistoryBtn = document.getElementById('clear-history-btn');
    const historyContainer = document.getElementById('history-items-container');
    const toastContainer = document.getElementById('toast-container');

    // State Variables
    let debounceTimer = null;
    let isTranslating = false;
    let lastDetectedLang = 'en';
    let recognition = null;
    let isRecording = false;

    // --- Toast Notifications ---
    function showToast(message, type = 'info', duration = 3000) {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        let iconSvg = '';
        if (type === 'success') {
            iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
        } else if (type === 'error') {
            iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`;
        } else {
            iconSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
        }

        toast.innerHTML = `${iconSvg}<span>${message}</span>`;
        toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'slideOutToast 0.3s forwards';
            setTimeout(() => toast.remove(), 300);
        }, duration);
    }

    // --- Theme Controller ---
    function initTheme() {
        const savedTheme = localStorage.getItem('lingosphere_theme') || 'dark';
        document.documentElement.setAttribute('data-theme', savedTheme);
    }

    themeToggleBtn.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('lingosphere_theme', newTheme);
        showToast(`Switched to ${newTheme} mode`, 'info', 1800);
    });

    initTheme();

    // --- Character & Word Counters ---
    function updateSourceCounters() {
        const text = sourceTextarea.value;
        charCounter.textContent = `${text.length.toLocaleString()} / 5,000`;
    }

    function updateTargetCounters(text) {
        if (!text || !text.trim()) {
            targetWordCount.textContent = '0 words';
            return;
        }
        const words = text.trim().split(/\s+/).filter(Boolean).length;
        targetWordCount.textContent = `${words} ${words === 1 ? 'word' : 'words'}`;
    }

    // --- Translation Core Function ---
    async function translateText() {
        const text = sourceTextarea.value.trim();
        const sourceLang = sourceSelect.value;
        const targetLang = targetSelect.value;

        if (!text) {
            targetTextarea.value = '';
            detectedBadge.classList.add('hidden');
            speedStat.classList.add('hidden');
            updateTargetCounters('');
            return;
        }

        if (sourceLang !== 'auto' && sourceLang === targetLang) {
            targetTextarea.value = text;
            updateTargetCounters(text);
            return;
        }

        // Show loading state
        isTranslating = true;
        targetShimmer.classList.remove('hidden');
        actionSpinner.classList.remove('hidden');
        translateBtn.querySelector('.arrow-icon').classList.add('hidden');

        try {
            const response = await fetch('/api/translate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    text: text,
                    source: sourceLang,
                    target: targetLang
                })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.error || 'Translation request failed');
            }

            // Populate result
            targetTextarea.value = data.translated_text;
            updateTargetCounters(data.translated_text);

            // Detected language handling
            if (data.detected_code && sourceLang === 'auto') {
                lastDetectedLang = data.detected_code;
                detectedLangName.textContent = data.detected_name || data.detected_code;
                detectedBadge.classList.remove('hidden');
            } else {
                detectedBadge.classList.add('hidden');
            }

            // Speed display
            if (data.elapsed_ms !== undefined) {
                speedMs.textContent = `${data.elapsed_ms}ms`;
                speedStat.classList.remove('hidden');
            }

            // Save to history
            saveToHistory({
                original: data.original_text,
                translated: data.translated_text,
                source: data.detected_name || sourceLang,
                sourceCode: data.detected_code || sourceLang,
                target: data.target_name || targetLang,
                targetCode: targetLang,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            });

        } catch (err) {
            console.error('Translation error:', err);
            showToast(err.message || 'Error communicating with translation service', 'error', 4000);
        } finally {
            isTranslating = false;
            targetShimmer.classList.add('hidden');
            actionSpinner.classList.add('hidden');
            translateBtn.querySelector('.arrow-icon').classList.remove('hidden');
        }
    }

    // --- Debounced Input Handler for Live Mode ---
    sourceTextarea.addEventListener('input', () => {
        updateSourceCounters();
        if (liveModeToggle.checked) {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                translateText();
            }, 450);
        }
    });

    translateBtn.addEventListener('click', () => {
        translateText();
    });

    // --- Swap Languages Button ---
    swapBtn.addEventListener('click', () => {
        swapBtn.classList.add('rotate-animate');
        setTimeout(() => swapBtn.classList.remove('rotate-animate'), 400);

        let currentSource = sourceSelect.value;
        const currentTarget = targetSelect.value;
        const currentSourceText = sourceTextarea.value;
        const currentTargetText = targetTextarea.value;

        // If source was 'auto', swap target with the detected language
        if (currentSource === 'auto') {
            currentSource = lastDetectedLang || 'en';
        }

        // Apply swap to dropdowns
        sourceSelect.value = currentTarget;
        targetSelect.value = currentSource;

        // Sync pills
        syncPills(sourcePills, currentTarget);
        syncPills(targetPills, currentSource);

        // Swap texts if target text is present
        if (currentTargetText.trim()) {
            sourceTextarea.value = currentTargetText;
            targetTextarea.value = currentSourceText;
            updateSourceCounters();
            updateTargetCounters(currentSourceText);
            translateText();
        }

        showToast('Languages swapped', 'info', 1500);
    });

    // --- Quick Pills Selection Sync ---
    function syncPills(pillList, langCode) {
        pillList.forEach(pill => {
            if (pill.dataset.lang === langCode) {
                pill.classList.add('active');
            } else {
                pill.classList.remove('active');
            }
        });
    }

    sourcePills.forEach(pill => {
        pill.addEventListener('click', () => {
            const lang = pill.dataset.lang;
            sourceSelect.value = lang;
            syncPills(sourcePills, lang);
            if (sourceTextarea.value.trim()) translateText();
        });
    });

    targetPills.forEach(pill => {
        pill.addEventListener('click', () => {
            const lang = pill.dataset.lang;
            targetSelect.value = lang;
            syncPills(targetPills, lang);
            if (sourceTextarea.value.trim()) translateText();
        });
    });

    sourceSelect.addEventListener('change', () => {
        syncPills(sourcePills, sourceSelect.value);
        if (sourceTextarea.value.trim()) translateText();
    });

    targetSelect.addEventListener('change', () => {
        syncPills(targetPills, targetSelect.value);
        if (sourceTextarea.value.trim()) translateText();
    });

    // --- Sample Chips ---
    sampleChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const phrase = chip.dataset.phrase;
            sourceTextarea.value = phrase;
            updateSourceCounters();
            sourceTextarea.focus();
            translateText();
            showToast('Sample phrase loaded', 'info', 1500);
        });
    });

    // --- Clear & Paste Tools ---
    clearBtn.addEventListener('click', () => {
        sourceTextarea.value = '';
        targetTextarea.value = '';
        updateSourceCounters();
        updateTargetCounters('');
        detectedBadge.classList.add('hidden');
        speedStat.classList.add('hidden');
        sourceTextarea.focus();
    });

    pasteBtn.addEventListener('click', async () => {
        try {
            const text = await navigator.clipboard.readText();
            if (text) {
                sourceTextarea.value = text;
                updateSourceCounters();
                translateText();
                showToast('Text pasted from clipboard', 'success', 2000);
            } else {
                showToast('Clipboard is empty', 'info', 2000);
            }
        } catch (err) {
            showToast('Permission needed to read clipboard', 'error', 2500);
        }
    });

    // --- Copy Translation Tool ---
    copyBtn.addEventListener('click', async () => {
        const text = targetTextarea.value;
        if (!text) {
            showToast('No translation to copy', 'info', 2000);
            return;
        }

        try {
            await navigator.clipboard.writeText(text);
            const originalText = copyBtnText.textContent;
            copyBtnText.textContent = 'Copied!';
            copyBtn.classList.add('highlight');
            showToast('Translation copied to clipboard!', 'success', 2000);

            setTimeout(() => {
                copyBtnText.textContent = originalText;
            }, 2000);
        } catch (err) {
            showToast('Failed to copy to clipboard', 'error', 2000);
        }
    });

    // --- Download as .txt File ---
    downloadBtn.addEventListener('click', () => {
        const text = targetTextarea.value;
        if (!text) {
            showToast('No translation to download', 'info', 2000);
            return;
        }

        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `translation_${targetSelect.value}_${Date.now()}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('Downloaded text file', 'success', 2000);
    });

    // --- BCP-47 Locale Map for Speech APIs ---
    // Maps short language codes to full BCP-47 locale tags required by Speech APIs
    const LANG_LOCALE_MAP = {
        'auto': 'en-US', 'en': 'en-US', 'es': 'es-ES', 'fr': 'fr-FR',
        'de': 'de-DE', 'hi': 'hi-IN', 'zh-CN': 'zh-CN', 'zh-TW': 'zh-TW',
        'ja': 'ja-JP', 'ko': 'ko-KR', 'ar': 'ar-SA', 'ru': 'ru-RU',
        'pt': 'pt-PT', 'it': 'it-IT', 'nl': 'nl-NL', 'tr': 'tr-TR',
        'pl': 'pl-PL', 'sv': 'sv-SE', 'id': 'id-ID', 'vi': 'vi-VN',
        'th': 'th-TH', 'el': 'el-GR', 'cs': 'cs-CZ', 'da': 'da-DK',
        'fi': 'fi-FI', 'uk': 'uk-UA', 'he': 'he-IL', 'bn': 'bn-BD',
        'pa': 'pa-IN', 'ur': 'ur-PK', 'ta': 'ta-IN', 'te': 'te-IN',
        'mr': 'mr-IN', 'fa': 'fa-IR', 'no': 'nb-NO', 'ro': 'ro-RO',
        'hu': 'hu-HU'
    };

    function getLocale(code) {
        return LANG_LOCALE_MAP[code] || (code.includes('-') ? code : code + '-' + code.toUpperCase());
    }

    // --- Voice Dictation (Speech Recognition) ---
    const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;

    // Check support once and disable mic button if not supported
    if (!SpeechRecognitionAPI) {
        micBtn.style.opacity = '0.45';
        micBtn.disabled = true;
        micBtn.title = 'Speech Recognition not supported. Please use Chrome or Edge browser.';
    }

    function createRecognitionInstance(locale) {
        // Always create a fresh instance — reusing after onend causes InvalidStateError
        const rec = new SpeechRecognitionAPI();
        rec.continuous = false;
        rec.interimResults = true; // Show partial results while speaking
        rec.lang = locale;
        rec.maxAlternatives = 1;
        return rec;
    }

    function startRecording() {
        if (!SpeechRecognitionAPI) {
            showToast('Voice input not supported. Please use Chrome or Edge.', 'error', 4000);
            return;
        }

        const rawCode = sourceSelect.value === 'auto' ? 'en' : sourceSelect.value;
        const locale = getLocale(rawCode);

        // Create a brand new instance every time (required for reliability)
        recognition = createRecognitionInstance(locale);
        isRecording = true;

        let finalTranscript = '';
        let interimDisplayed = false;

        recognition.onstart = () => {
            dictationIndicator.classList.remove('hidden');
            micBtn.classList.add('highlight');
            micBtn.title = 'Click to stop recording';
            showToast('🎙️ Listening... Speak now', 'info', 2500);
        };

        recognition.onresult = (event) => {
            finalTranscript = '';
            let interimTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const result = event.results[i];
                if (result.isFinal) {
                    finalTranscript += result[0].transcript;
                } else {
                    interimTranscript += result[0].transcript;
                }
            }

            // Show interim results in textarea as user speaks
            if (interimTranscript) {
                const base = sourceTextarea.dataset.preRecordText || '';
                sourceTextarea.value = base + interimTranscript;
                interimDisplayed = true;
            }

            if (finalTranscript) {
                const base = sourceTextarea.dataset.preRecordText || '';
                const newText = (base ? base + ' ' : '') + finalTranscript.trim();
                sourceTextarea.value = newText;
                sourceTextarea.dataset.preRecordText = newText;
                interimDisplayed = false;
                updateSourceCounters();
                translateText();
            }
        };

        recognition.onerror = (event) => {
            let msg = 'Voice input error.';
            switch (event.error) {
                case 'not-allowed':
                    msg = '🎙️ Microphone access denied. Please allow microphone permissions in your browser settings.';
                    break;
                case 'no-speech':
                    msg = 'No speech detected. Please speak clearly into your microphone.';
                    break;
                case 'network':
                    msg = 'Network error during voice recognition. Please check your internet connection.';
                    break;
                case 'audio-capture':
                    msg = 'No microphone found. Please connect a microphone and try again.';
                    break;
                case 'aborted':
                    // Aborted by user — not an error
                    return;
                default:
                    msg = `Voice error: ${event.error}`;
            }
            showToast(msg, 'error', 4500);
            stopRecording();
        };

        recognition.onend = () => {
            // If interim text was displayed but no final result, restore pre-record text
            if (interimDisplayed) {
                sourceTextarea.value = sourceTextarea.dataset.preRecordText || '';
                interimDisplayed = false;
            }
            delete sourceTextarea.dataset.preRecordText;
            stopRecording();
        };

        // Store current text so we can append to it
        sourceTextarea.dataset.preRecordText = sourceTextarea.value;

        try {
            recognition.start();
        } catch (err) {
            console.error('Failed to start recognition:', err);
            showToast('Could not start voice input. Please try again.', 'error', 3000);
            stopRecording();
        }
    }

    function stopRecording() {
        isRecording = false;
        dictationIndicator.classList.add('hidden');
        micBtn.classList.remove('highlight');
        micBtn.title = 'Voice Input (Speech to Text)';
        if (recognition) {
            try { recognition.stop(); } catch (e) { /* already stopped */ }
            recognition = null;
        }
    }

    micBtn.addEventListener('click', () => {
        if (!SpeechRecognitionAPI) {
            showToast('Voice input not supported. Please use Chrome or Edge browser.', 'error', 4000);
            return;
        }
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    });

    // --- Speech Synthesis (Text-to-Speech) ---
    let isSpeaking = false;
    let activeSpokenBtn = null;

    // Wait for voices to load (async in most browsers)
    let cachedVoices = [];
    function loadVoices() {
        cachedVoices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
    }

    if ('speechSynthesis' in window) {
        loadVoices();
        window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    function getBestVoice(locale) {
        if (!cachedVoices.length) loadVoices();
        // Try exact match first, then language prefix match
        return (
            cachedVoices.find(v => v.lang === locale) ||
            cachedVoices.find(v => v.lang.startsWith(locale.split('-')[0])) ||
            null
        );
    }

    function speakText(text, langCode, triggerBtn) {
        if (!('speechSynthesis' in window)) {
            showToast('Text-to-Speech is not supported in your browser. Please use Chrome, Edge or Firefox.', 'error', 4000);
            return;
        }

        // If already speaking the same button — act as a stop toggle
        if (isSpeaking && activeSpokenBtn === triggerBtn) {
            window.speechSynthesis.cancel();
            setSpeakingState(false, triggerBtn);
            showToast('Audio stopped', 'info', 1500);
            return;
        }

        // Cancel any ongoing speech
        window.speechSynthesis.cancel();
        if (activeSpokenBtn) setSpeakingState(false, activeSpokenBtn);

        if (!text || !text.trim()) {
            showToast('Nothing to speak — enter some text first.', 'info', 2000);
            return;
        }

        const locale = getLocale(langCode);
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = locale;
        utterance.rate = 0.92;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        // Assign best matching voice
        const voice = getBestVoice(locale);
        if (voice) utterance.voice = voice;

        utterance.onstart = () => {
            isSpeaking = true;
            activeSpokenBtn = triggerBtn;
            setSpeakingState(true, triggerBtn);
            const langDisplay = voice ? voice.lang : locale;
            showToast(`🔊 Playing audio in ${langDisplay}...`, 'info', 2000);
        };

        utterance.onend = () => {
            setSpeakingState(false, triggerBtn);
            isSpeaking = false;
            activeSpokenBtn = null;
        };

        utterance.onerror = (e) => {
            if (e.error === 'interrupted' || e.error === 'canceled') return; // User stopped
            console.warn('Speech synthesis error:', e.error);
            showToast(`Audio playback error: ${e.error}`, 'error', 3000);
            setSpeakingState(false, triggerBtn);
            isSpeaking = false;
            activeSpokenBtn = null;
        };

        // Chromium bug workaround: speechSynthesis can get stuck; keep it alive
        window.speechSynthesis.speak(utterance);

        // Chromium workaround: pause/resume to avoid the speech getting cut off
        const keepAlive = setInterval(() => {
            if (!isSpeaking) { clearInterval(keepAlive); return; }
            if (window.speechSynthesis.speaking) {
                window.speechSynthesis.pause();
                window.speechSynthesis.resume();
            } else {
                clearInterval(keepAlive);
            }
        }, 10000);
    }

    function setSpeakingState(speaking, btn) {
        if (!btn) return;
        if (speaking) {
            btn.classList.add('highlight');
            // Update button icon to show "stop" indicator
            const spanEl = btn.querySelector('span');
            if (spanEl) spanEl.dataset.originalText = spanEl.textContent;
            if (spanEl) spanEl.textContent = 'Stop';
            btn.title = 'Click to stop audio';
        } else {
            btn.classList.remove('highlight');
            const spanEl = btn.querySelector('span');
            if (spanEl && spanEl.dataset.originalText) {
                spanEl.textContent = spanEl.dataset.originalText;
                delete spanEl.dataset.originalText;
            }
            btn.title = btn === speakSourceBtn ? 'Listen to Source Audio' : 'Listen to Translation';
        }
    }

    speakSourceBtn.addEventListener('click', () => {
        const text = sourceTextarea.value;
        const rawCode = sourceSelect.value === 'auto' ? (lastDetectedLang || 'en') : sourceSelect.value;
        if (!text.trim()) {
            showToast('Type some text first before listening.', 'info', 2000);
            return;
        }
        speakText(text, rawCode, speakSourceBtn);
    });

    speakTargetBtn.addEventListener('click', () => {
        const text = targetTextarea.value;
        const rawCode = targetSelect.value;
        if (!text.trim()) {
            showToast('Translate something first before listening.', 'info', 2000);
            return;
        }
        speakText(text, rawCode, speakTargetBtn);
    });

    // Stop audio when language changes
    function cancelSpeech() {
        if (isSpeaking) {
            window.speechSynthesis.cancel();
            if (activeSpokenBtn) setSpeakingState(false, activeSpokenBtn);
            isSpeaking = false;
            activeSpokenBtn = null;
        }
    }
    sourceSelect.addEventListener('change', cancelSpeech);
    targetSelect.addEventListener('change', cancelSpeech);

    // --- Translation History Storage & Drawer ---
    const HISTORY_KEY = 'lingosphere_translations';

    function getHistory() {
        try {
            return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
        } catch (e) {
            return [];
        }
    }

    function saveToHistory(item) {
        const history = getHistory();
        // Prevent duplicate consecutive entries
        if (history.length > 0 && history[0].original === item.original && history[0].targetCode === item.targetCode) {
            return;
        }
        history.unshift(item);
        if (history.length > 30) history.pop();
        localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
        renderHistory();
    }

    function renderHistory() {
        const history = getHistory();
        if (history.length === 0) {
            historyContainer.innerHTML = `
                <div class="history-empty">
                    <p>No recent translations yet.</p>
                    <span>Translate any text to see it saved here automatically.</span>
                </div>
            `;
            return;
        }

        historyContainer.innerHTML = history.map((item, index) => `
            <div class="history-card" data-index="${index}">
                <div class="history-card-header">
                    <span class="history-lang-badge">${item.source} → ${item.target}</span>
                    <span class="history-time">${item.timestamp}</span>
                </div>
                <div class="history-original">${escapeHtml(item.original)}</div>
                <div class="history-translated">${escapeHtml(item.translated)}</div>
                <div class="history-actions">
                    <button class="tool-btn use-history-btn" data-index="${index}" title="Load this into translator">Load</button>
                    <button class="tool-btn copy-history-btn" data-index="${index}" title="Copy translated text">Copy</button>
                </div>
            </div>
        `).join('');

        // Attach listeners to dynamic buttons
        historyContainer.querySelectorAll('.use-history-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = parseInt(btn.dataset.index);
                const item = history[idx];
                if (item) {
                    sourceTextarea.value = item.original;
                    targetTextarea.value = item.translated;
                    sourceSelect.value = item.sourceCode;
                    targetSelect.value = item.targetCode;
                    syncPills(sourcePills, item.sourceCode);
                    syncPills(targetPills, item.targetCode);
                    updateSourceCounters();
                    updateTargetCounters(item.translated);
                    closeDrawer();
                    showToast('Translation restored from history', 'success', 2000);
                }
            });
        });

        historyContainer.querySelectorAll('.copy-history-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const idx = parseInt(btn.dataset.index);
                const item = history[idx];
                if (item && item.translated) {
                    await navigator.clipboard.writeText(item.translated);
                    showToast('Copied history translation!', 'success', 1800);
                }
            });
        });
    }

    function escapeHtml(str) {
        if (!str) return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function openDrawer() {
        renderHistory();
        historyDrawer.classList.add('open');
        drawerOverlay.classList.remove('hidden');
        historyDrawer.setAttribute('aria-hidden', 'false');
    }

    function closeDrawer() {
        historyDrawer.classList.remove('open');
        drawerOverlay.classList.add('hidden');
        historyDrawer.setAttribute('aria-hidden', 'true');
    }

    historyToggleBtn.addEventListener('click', openDrawer);
    closeHistoryBtn.addEventListener('click', closeDrawer);
    drawerOverlay.addEventListener('click', closeDrawer);

    clearHistoryBtn.addEventListener('click', () => {
        if (confirm('Clear all translation history?')) {
            localStorage.removeItem(HISTORY_KEY);
            renderHistory();
            showToast('History cleared', 'info', 1800);
        }
    });

    // --- Keyboard Shortcuts ---
    document.addEventListener('keydown', (e) => {
        // Ctrl+Enter or Cmd+Enter to Translate
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            translateText();
        }
        // Alt + S to Swap languages
        if (e.altKey && (e.key === 's' || e.key === 'S')) {
            e.preventDefault();
            swapBtn.click();
        }
        // Esc to close history or clear
        if (e.key === 'Escape') {
            if (historyDrawer.classList.contains('open')) {
                closeDrawer();
            }
        }
    });

    // Initialize counters
    updateSourceCounters();
    updateTargetCounters('');
});
