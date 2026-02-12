import React, { useState, useRef, useEffect } from 'react';

// API URL для переводов
const API_URL = 'https://api.apifree.ai/v1/chat/completions';
const API_MODELS = ['openai/gpt-4o-mini', 'openai/gpt-3.5-turbo', 'openai/gpt-4o', 'openai/gpt-4.1-nano'];

interface TranslationEntry {
  id: string;
  original: string;
  translated: string;
  fromLang: string;
  toLang: string;
  timestamp: Date;
  speaker: 'user1' | 'user2' | 'single';
  audioUrl?: string;
}

interface Language {
  code: string;
  name: string;
  nativeName: string;
  speechCode: string;
}

interface TranslatorModeProps {
  isOpen: boolean;
  onClose: () => void;
  groqApiKey: string;
}

const LANGUAGES: Language[] = [
  { code: 'ru', name: 'Русский', nativeName: 'Русский', speechCode: 'ru-RU' },
  { code: 'en', name: 'Английский', nativeName: 'English', speechCode: 'en-US' },
  { code: 'uz', name: 'Узбекский', nativeName: "O'zbek", speechCode: 'uz-UZ' },
  { code: 'es', name: 'Испанский', nativeName: 'Español', speechCode: 'es-ES' },
  { code: 'fr', name: 'Французский', nativeName: 'Français', speechCode: 'fr-FR' },
  { code: 'de', name: 'Немецкий', nativeName: 'Deutsch', speechCode: 'de-DE' },
  { code: 'it', name: 'Итальянский', nativeName: 'Italiano', speechCode: 'it-IT' },
  { code: 'pt', name: 'Португальский', nativeName: 'Português', speechCode: 'pt-PT' },
  { code: 'zh', name: 'Китайский', nativeName: '中文', speechCode: 'zh-CN' },
  { code: 'ja', name: 'Японский', nativeName: '日本語', speechCode: 'ja-JP' },
  { code: 'ko', name: 'Корейский', nativeName: '한국어', speechCode: 'ko-KR' },
  { code: 'ar', name: 'Арабский', nativeName: 'العربية', speechCode: 'ar-SA' },
  { code: 'tr', name: 'Турецкий', nativeName: 'Türkçe', speechCode: 'tr-TR' },
  { code: 'hi', name: 'Хинди', nativeName: 'हिन्दी', speechCode: 'hi-IN' },
  { code: 'th', name: 'Тайский', nativeName: 'ไทย', speechCode: 'th-TH' },
  { code: 'vi', name: 'Вьетнамский', nativeName: 'Tiếng Việt', speechCode: 'vi-VN' },
  { code: 'pl', name: 'Польский', nativeName: 'Polski', speechCode: 'pl-PL' },
  { code: 'uk', name: 'Украинский', nativeName: 'Українська', speechCode: 'uk-UA' },
  { code: 'kk', name: 'Казахский', nativeName: 'Қазақша', speechCode: 'kk-KZ' },
  { code: 'az', name: 'Азербайджанский', nativeName: 'Azərbaycan', speechCode: 'az-AZ' },
];

export const TranslatorMode: React.FC<TranslatorModeProps> = ({
  isOpen,
  onClose,
  groqApiKey
}) => {
  const [mode, setMode] = useState<'single' | 'conversation'>('single');
  const [lang1, setLang1] = useState<Language>(LANGUAGES[0]); // Русский
  const [lang2, setLang2] = useState<Language>(LANGUAGES[1]); // Английский
  const [isListening, setIsListening] = useState(false);
  const [currentSpeaker, setCurrentSpeaker] = useState<'user1' | 'user2'>('user1');
  const [translations, setTranslations] = useState<TranslationEntry[]>([]);
  const [inputText, setInputText] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [autoDetect, setAutoDetect] = useState(true);
  const [detectedLang, setDetectedLang] = useState<string | null>(null);
  const [volume, setVolume] = useState(1);
  const [showPrivacyNote, setShowPrivacyNote] = useState(true);
  
  const recognitionRef = useRef<any>(null);
  const translationsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    translationsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [translations]);

  // Определение языка текста с fallback моделями
  const detectLanguage = async (text: string): Promise<string> => {
    const systemPrompt = 'You are a language detector. Respond ONLY with the ISO 639-1 language code (2 letters) of the text. Nothing else. Examples: en, ru, uz, es, fr, de, zh, ja, ko, ar, tr';
    
    for (const model of API_MODELS) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        
        const response = await fetch(API_URL, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${groqApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: `Detect language: "${text}"` }
            ],
            max_tokens: 4096,
            stream: false
          }),
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        if (response.ok) {
          const data = await response.json();
          const langCode = data.choices?.[0]?.message?.content?.trim().toLowerCase().substring(0, 2);
          if (langCode) return langCode;
        }
      } catch (error) {
        console.log(`[Translator] detectLanguage model ${model} failed:`, error);
      }
    }
    
    return 'en';
  };

  // Перевод с контекстом через AI с fallback
  const translateText = async (
    text: string,
    fromLang: string,
    toLang: string,
    context?: string
  ): Promise<{ translation: string; note?: string }> => {
    const fromLangName = LANGUAGES.find(l => l.code === fromLang)?.name || fromLang;
    const toLangName = LANGUAGES.find(l => l.code === toLang)?.name || toLang;
    
    const systemPrompt = `You are a professional translator like Google Translate. 
Your task:
1. Translate the text from ${fromLangName} to ${toLangName}
2. Keep the meaning and context accurate
3. Use natural, conversational language
4. For idioms and expressions, translate the meaning, not literally
5. If there's ambiguity, choose the most common interpretation

${context ? `Previous context: ${context}` : ''}

Respond in JSON format:
{
  "translation": "translated text here",
  "note": "optional note about translation choices or ambiguity (in Russian)"
}`;

    const parseResponse = (content: string): { translation: string; note?: string } => {
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return {
            translation: parsed.translation || content,
            note: parsed.note
          };
        }
      } catch {
        // Если не JSON, просто возвращаем текст
      }
      return { translation: content };
    };

    for (const model of API_MODELS) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);
        
        const response = await fetch(API_URL, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${groqApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: text }
            ],
            max_tokens: 4096,
            stream: false
          }),
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        if (response.ok) {
          const data = await response.json();
          const content = data.choices?.[0]?.message?.content || '';
          if (content) return parseResponse(content);
        }
        console.log(`[Translator] translate model ${model} failed, status:`, response.status);
      } catch (error) {
        console.log(`[Translator] translate model ${model} error:`, error);
      }
    }
    
    return { translation: 'Ошибка перевода. Попробуйте снова.' };
  };

  // Озвучивание текста (только перевод, без голоса JIRO)
  const speakTranslation = (text: string, langCode: string) => {
    // Останавливаем любую текущую озвучку (включая JIRO)
    window.speechSynthesis.cancel();
    
    // Небольшая задержка чтобы убедиться что всё остановлено
    setTimeout(() => {
      const utterance = new SpeechSynthesisUtterance(text);
      const lang = LANGUAGES.find(l => l.code === langCode);
      utterance.lang = lang?.speechCode || 'en-US';
      utterance.volume = volume;
      utterance.rate = 0.9;
      
      // Выбираем голос для языка
      const voices = speechSynthesis.getVoices();
      const voice = voices.find(v => v.lang.startsWith(langCode));
      if (voice) utterance.voice = voice;
      
      window.speechSynthesis.speak(utterance);
    }, 100);
  };

  // Начать прослушивание речи
  const startListening = (forSpeaker: 'user1' | 'user2') => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      alert('Ваш браузер не поддерживает распознавание речи');
      return;
    }

    setCurrentSpeaker(forSpeaker);
    setIsListening(true);

    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    
    // Устанавливаем язык распознавания
    const listenLang = forSpeaker === 'user1' ? lang1 : lang2;
    recognition.lang = listenLang.speechCode;
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      
      if (event.results[0].isFinal) {
        setIsListening(false);
        await handleTranslation(transcript, forSpeaker);
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  // Остановить прослушивание
  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  };

  // Обработка перевода
  const handleTranslation = async (text: string, speaker: 'user1' | 'user2' | 'single') => {
    setIsTranslating(true);
    
    let fromLang: string;
    let toLang: string;
    
    if (mode === 'conversation') {
      fromLang = speaker === 'user1' ? lang1.code : lang2.code;
      toLang = speaker === 'user1' ? lang2.code : lang1.code;
    } else {
      if (autoDetect) {
        fromLang = await detectLanguage(text);
        setDetectedLang(fromLang);
        toLang = fromLang === lang2.code ? lang1.code : lang2.code;
      } else {
        fromLang = lang1.code;
        toLang = lang2.code;
      }
    }

    // Получаем контекст из последних переводов
    const context = translations.slice(-3).map(t => 
      `${t.original} -> ${t.translated}`
    ).join('; ');

    const result = await translateText(text, fromLang, toLang, context);
    
    const entry: TranslationEntry = {
      id: Date.now().toString(),
      original: text,
      translated: result.translation,
      fromLang,
      toLang,
      timestamp: new Date(),
      speaker
    };
    
    setTranslations(prev => [...prev, entry]);
    setIsTranslating(false);
    
    // Озвучиваем только перевод (без примечания и без голоса JIRO)
    speakTranslation(result.translation, toLang);
  };

  // Перевод текста из поля ввода
  const handleTextTranslate = async () => {
    if (!inputText.trim()) return;
    await handleTranslation(inputText.trim(), 'single');
    setInputText('');
  };

  // Поменять языки местами
  const swapLanguages = () => {
    setLang1(lang2);
    setLang2(lang1);
  };

  // Копировать перевод
  const copyTranslation = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  // Очистить историю
  const clearHistory = () => {
    setTranslations([]);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/95 z-50 flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-900/50 to-blue-900/50 p-4 border-b border-cyan-500/30">
        <div className="flex items-center justify-between max-w-4xl mx-auto">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-cyan-500 to-purple-500 flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">JIRO Переводчик</h2>
              <p className="text-xs text-cyan-300">Умный перевод с контекстом</p>
            </div>
          </div>
          
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition"
          >
            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Privacy Note */}
      {showPrivacyNote && (
        <div className="bg-yellow-900/30 border-b border-yellow-500/30 p-3">
          <div className="max-w-4xl mx-auto flex items-start gap-3">
            <svg className="w-5 h-5 text-yellow-400 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <div className="flex-1">
              <p className="text-yellow-200 text-sm">
                Ваши переводы обрабатываются через AI. Не вводите конфиденциальную информацию. 
                Перевод может содержать неточности.
              </p>
            </div>
            <button
              onClick={() => setShowPrivacyNote(false)}
              className="text-yellow-400 hover:text-yellow-200"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Mode Selector */}
      <div className="bg-black/50 p-4 border-b border-gray-700">
        <div className="max-w-4xl mx-auto flex flex-wrap gap-4 items-center justify-center">
          <div className="flex bg-gray-800 rounded-lg p-1">
            <button
              onClick={() => setMode('single')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition ${
                mode === 'single' 
                  ? 'bg-cyan-600 text-white' 
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Обычный перевод
            </button>
            <button
              onClick={() => setMode('conversation')}
              className={`px-4 py-2 rounded-md text-sm font-medium transition ${
                mode === 'conversation' 
                  ? 'bg-cyan-600 text-white' 
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              Диалог двух людей
            </button>
          </div>
          
          {mode === 'single' && (
            <label className="flex items-center gap-2 text-gray-300 text-sm">
              <input
                type="checkbox"
                checked={autoDetect}
                onChange={(e) => setAutoDetect(e.target.checked)}
                className="rounded bg-gray-700 border-gray-600"
              />
              Автоопределение языка
            </label>
          )}
        </div>
      </div>

      {/* Language Selectors */}
      <div className="bg-black/30 p-4 border-b border-gray-700">
        <div className="max-w-4xl mx-auto flex items-center justify-center gap-4">
          <div className="flex-1 max-w-xs">
            <label className="text-xs text-gray-400 mb-1 block">
              {mode === 'conversation' ? 'Человек 1' : autoDetect ? 'Определён автоматически' : 'Исходный язык'}
            </label>
            <select
              value={lang1.code}
              onChange={(e) => setLang1(LANGUAGES.find(l => l.code === e.target.value)!)}
              disabled={mode === 'single' && autoDetect}
              className="w-full bg-gray-800 text-white rounded-lg px-4 py-3 border border-gray-600 focus:border-cyan-500 focus:outline-none disabled:opacity-50"
            >
              {LANGUAGES.map(lang => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
            {mode === 'single' && autoDetect && detectedLang && (
              <p className="text-xs text-cyan-400 mt-1">
                Определён: {LANGUAGES.find(l => l.code === detectedLang)?.name || detectedLang}
              </p>
            )}
          </div>
          
          <button
            onClick={swapLanguages}
            className="p-3 rounded-full bg-gray-700 hover:bg-gray-600 transition mt-5"
          >
            <svg className="w-6 h-6 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
          </button>
          
          <div className="flex-1 max-w-xs">
            <label className="text-xs text-gray-400 mb-1 block">
              {mode === 'conversation' ? 'Человек 2' : 'Язык перевода'}
            </label>
            <select
              value={lang2.code}
              onChange={(e) => setLang2(LANGUAGES.find(l => l.code === e.target.value)!)}
              className="w-full bg-gray-800 text-white rounded-lg px-4 py-3 border border-gray-600 focus:border-cyan-500 focus:outline-none"
            >
              {LANGUAGES.map(lang => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Translations History */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-4xl mx-auto space-y-4">
          {translations.length === 0 && (
            <div className="text-center text-gray-500 py-12">
              <svg className="w-16 h-16 mx-auto mb-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
              </svg>
              <p className="text-lg">Начните говорить или введите текст для перевода</p>
              <p className="text-sm mt-2">
                {mode === 'conversation' 
                  ? 'Нажмите на кнопку нужного человека для записи'
                  : 'Нажмите на микрофон или введите текст ниже'
                }
              </p>
            </div>
          )}
          
          {translations.map((entry) => (
            <div
              key={entry.id}
              className={`rounded-xl overflow-hidden ${
                entry.speaker === 'user2' 
                  ? 'ml-auto bg-gradient-to-r from-purple-900/50 to-purple-800/50' 
                  : 'mr-auto bg-gradient-to-r from-cyan-900/50 to-blue-900/50'
              } max-w-lg`}
            >
              {/* Original */}
              <div className="p-4 border-b border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-gray-400 uppercase">
                    {LANGUAGES.find(l => l.code === entry.fromLang)?.name || entry.fromLang}
                    {mode === 'conversation' && (
                      <span className="ml-2 text-cyan-400">
                        ({entry.speaker === 'user1' ? 'Человек 1' : 'Человек 2'})
                      </span>
                    )}
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => speakTranslation(entry.original, entry.fromLang)}
                      className="p-1 rounded hover:bg-white/10"
                      title="Озвучить"
                    >
                      <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => copyTranslation(entry.original)}
                      className="p-1 rounded hover:bg-white/10"
                      title="Копировать"
                    >
                      <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </button>
                  </div>
                </div>
                <p className="text-white text-lg">{entry.original}</p>
              </div>
              
              {/* Translated */}
              <div className="p-4 bg-black/20">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-cyan-400 uppercase">
                    {LANGUAGES.find(l => l.code === entry.toLang)?.name || entry.toLang}
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => speakTranslation(entry.translated, entry.toLang)}
                      className="p-1 rounded hover:bg-white/10"
                      title="Озвучить"
                    >
                      <svg className="w-4 h-4 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => copyTranslation(entry.translated)}
                      className="p-1 rounded hover:bg-white/10"
                      title="Копировать"
                    >
                      <svg className="w-4 h-4 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    </button>
                  </div>
                </div>
                <p className="text-cyan-100 text-lg font-medium">{entry.translated}</p>
              </div>
            </div>
          ))}
          
          {isTranslating && (
            <div className="flex items-center justify-center gap-3 py-8">
              <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-cyan-400">Перевожу...</span>
            </div>
          )}
          
          <div ref={translationsEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="bg-gradient-to-t from-black to-transparent p-4 border-t border-gray-700">
        <div className="max-w-4xl mx-auto">
          {/* Clear History Button */}
          {translations.length > 0 && (
            <div className="flex justify-center mb-4">
              <button
                onClick={clearHistory}
                className="text-sm text-gray-500 hover:text-gray-300 flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Очистить историю
              </button>
            </div>
          )}
          
          {mode === 'conversation' ? (
            /* Conversation Mode - Two Microphone Buttons */
            <div className="flex items-center justify-center gap-8">
              <div className="text-center">
                <button
                  onClick={() => isListening && currentSpeaker === 'user1' ? stopListening() : startListening('user1')}
                  disabled={isListening && currentSpeaker !== 'user1'}
                  className={`w-20 h-20 rounded-full flex items-center justify-center transition-all ${
                    isListening && currentSpeaker === 'user1'
                      ? 'bg-red-500 animate-pulse'
                      : 'bg-gradient-to-r from-cyan-600 to-blue-600 hover:scale-105'
                  } disabled:opacity-50`}
                >
                  <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                </button>
                <p className="text-white mt-2 font-medium">{lang1.nativeName}</p>
                <p className="text-gray-400 text-sm">Человек 1</p>
              </div>
              
              <div className="text-gray-500">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              </div>
              
              <div className="text-center">
                <button
                  onClick={() => isListening && currentSpeaker === 'user2' ? stopListening() : startListening('user2')}
                  disabled={isListening && currentSpeaker !== 'user2'}
                  className={`w-20 h-20 rounded-full flex items-center justify-center transition-all ${
                    isListening && currentSpeaker === 'user2'
                      ? 'bg-red-500 animate-pulse'
                      : 'bg-gradient-to-r from-purple-600 to-pink-600 hover:scale-105'
                  } disabled:opacity-50`}
                >
                  <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                </button>
                <p className="text-white mt-2 font-medium">{lang2.nativeName}</p>
                <p className="text-gray-400 text-sm">Человек 2</p>
              </div>
            </div>
          ) : (
            /* Single Mode - Text Input + Microphone */
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleTextTranslate()}
                placeholder="Введите текст для перевода..."
                className="flex-1 bg-gray-800 text-white rounded-xl px-4 py-3 border border-gray-600 focus:border-cyan-500 focus:outline-none"
              />
              
              <button
                onClick={handleTextTranslate}
                disabled={!inputText.trim() || isTranslating}
                className="p-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
              
              <button
                onClick={() => isListening ? stopListening() : startListening('user1')}
                className={`p-3 rounded-xl transition-all ${
                  isListening
                    ? 'bg-red-500 animate-pulse'
                    : 'bg-gradient-to-r from-cyan-600 to-purple-600 hover:scale-105'
                }`}
              >
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
              </button>
            </div>
          )}
          
          {/* Volume Control */}
          <div className="flex items-center justify-center gap-3 mt-4">
            <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
            </svg>
            <input
              type="range"
              min="0"
              max="1"
              step="0.1"
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-32 accent-cyan-500"
            />
            <span className="text-gray-400 text-sm w-12">{Math.round(volume * 100)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TranslatorMode;
