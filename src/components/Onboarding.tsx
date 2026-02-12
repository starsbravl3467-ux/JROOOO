import { useState, useEffect, useRef } from 'react';

interface OnboardingProps {
  onComplete: () => void;
}

interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

const slides = [
  {
    id: 1,
    title: 'Добро пожаловать в JIRO',
    subtitle: 'Ваш персональный AI-помощник будущего',
    description: 'JIRO — это инновационный голосовой ассистент, созданный для того, чтобы сделать вашу жизнь проще и продуктивнее.',
    icon: (
      <div className="relative">
        <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-gradient-to-r from-cyan-500 to-purple-500 flex items-center justify-center">
          <span className="text-4xl md:text-5xl font-bold text-white">J</span>
        </div>
        <div className="absolute inset-0 rounded-full border-4 border-cyan-400 animate-ping opacity-30"></div>
      </div>
    )
  },
  {
    id: 2,
    title: 'История создания',
    subtitle: 'Разработано с любовью',
    description: 'JIRO был создан разработчиком Soul с целью создать умного и дружелюбного помощника, который понимает вас с полуслова.',
    icon: (
      <div className="relative">
        <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl bg-gradient-to-br from-purple-600 to-pink-500 flex items-center justify-center">
          <svg className="w-12 h-12 md:w-16 md:h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
          </svg>
        </div>
        <div className="absolute -bottom-2 -right-2 bg-cyan-500 text-white text-xs px-2 py-1 rounded-full">by Soul</div>
      </div>
    )
  },
  {
    id: 3,
    title: 'Голосовое управление',
    subtitle: 'Просто говорите',
    description: 'Нажмите на микрофон и скажите команду. JIRO понимает русский и английский языки.',
    icon: (
      <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-gradient-to-r from-green-500 to-cyan-500 flex items-center justify-center">
        <svg className="w-12 h-12 md:w-16 md:h-16 text-white" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
          <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
        </svg>
      </div>
    )
  },
  {
    id: 4,
    title: 'Открытие приложений',
    subtitle: 'Мгновенный доступ',
    description: 'Скажите "Открой YouTube" или "Запусти Telegram" — JIRO откроет нужное приложение. Поддержка 200+ приложений.',
    icon: (
      <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl bg-gradient-to-r from-blue-500 to-indigo-500 flex items-center justify-center">
        <svg className="w-12 h-12 md:w-16 md:h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        </svg>
      </div>
    )
  },
  {
    id: 5,
    title: 'Поиск информации',
    subtitle: 'Ответы на любые вопросы',
    description: 'Спросите что угодно — JIRO ответит и озвучит ответ голосом благодаря AI.',
    icon: (
      <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-gradient-to-r from-yellow-500 to-orange-500 flex items-center justify-center">
        <svg className="w-12 h-12 md:w-16 md:h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </div>
    )
  },
  {
    id: 6,
    title: 'Музыка и медиа',
    subtitle: 'Ваш DJ и плеер',
    description: 'Загружайте музыку в библиотеку. Скажите "Включи рок" — JIRO найдёт музыку.',
    icon: (
      <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl bg-gradient-to-r from-pink-500 to-rose-500 flex items-center justify-center">
        <svg className="w-12 h-12 md:w-16 md:h-16 text-white" fill="currentColor" viewBox="0 0 24 24">
          <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
        </svg>
      </div>
    )
  },
  {
    id: 7,
    title: 'Управление устройством',
    subtitle: 'Полный контроль',
    description: 'Скриншоты, громкость, системные приложения — JIRO умеет всё.',
    icon: (
      <div className="w-24 h-24 md:w-32 md:h-32 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-500 flex items-center justify-center">
        <svg className="w-12 h-12 md:w-16 md:h-16 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
      </div>
    )
  },
  {
    id: 8,
    title: 'JIRO vs Конкуренты',
    subtitle: 'Сравнение возможностей',
    description: '',
    isComparison: true,
    icon: null
  },
  {
    id: 9,
    title: 'Настройка "Hey Jiro"',
    subtitle: 'Научите JIRO узнавать ваш голос',
    description: 'Скажите "Hey Jiro" три раза, чтобы настроить активацию голосом.',
    isVoiceTraining: true,
    icon: null
  },
  {
    id: 10,
    title: 'Готовы начать?',
    subtitle: 'JIRO ждёт ваших команд',
    description: 'Нажмите на микрофон и скажите "Hey Jiro" + вашу команду!',
    icon: (
      <div className="relative">
        <div className="w-28 h-28 md:w-36 md:h-36 rounded-full bg-gradient-to-r from-cyan-500 via-purple-500 to-pink-500 flex items-center justify-center animate-pulse">
          <span className="text-3xl md:text-4xl font-bold text-white">JIRO</span>
        </div>
        <div className="absolute inset-0 rounded-full border-4 border-white/30 animate-ping"></div>
      </div>
    ),
    isFinal: true
  }
];

const comparisonData = [
  { feature: 'Голосовое управление', jiro: true, siri: true, google: true },
  { feature: 'Работает в браузере', jiro: true, siri: false, google: false },
  { feature: 'Своя музыкальная библиотека', jiro: true, siri: false, google: false },
  { feature: 'Поддержка 200+ сайтов', jiro: true, siri: false, google: true },
  { feature: 'Аниме и узбекские сайты', jiro: true, siri: false, google: false },
  { feature: 'Бесплатный', jiro: true, siri: true, google: true },
  { feature: 'Кроссплатформенный', jiro: true, siri: false, google: true },
];

// Компонент для тренировки голоса "Hey Jiro"
function VoiceTraining({ onComplete }: { onComplete: () => void }) {
  const [trainingStep, setTrainingStep] = useState(0); // 0, 1, 2 = попытки, 3 = завершено
  const [isListening, setIsListening] = useState(false);
  const [status, setStatus] = useState('Нажмите на микрофон и скажите "Hey Jiro"');
  const [error, setError] = useState('');
  const recognitionRef = useRef<any>(null);

  // Паттерны для распознавания "Hey Jiro"
  const wakeWordPatterns = [
    /hey\s*jiro/i,
    /hi\s*jiro/i,
    /ok\s*jiro/i,
    /хей\s*джиро/i,
    /эй\s*джиро/i,
    /привет\s*джиро/i,
    /окей\s*джиро/i,
    /слушай\s*джиро/i,
    /джиро/i,
    /жиро/i,
    /хей\s*жиро/i,
    /jiro/i,
    /джайро/i,
    /жайро/i,
  ];

  const checkWakeWord = (text: string): boolean => {
    const normalizedText = text.toLowerCase().trim();
    return wakeWordPatterns.some(pattern => pattern.test(normalizedText));
  };

  useEffect(() => {
    // Инициализация Web Speech API
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'ru-RU';

      recognitionRef.current.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = event.results[0][0].transcript.toLowerCase();
        console.log('[Training] Распознано:', transcript);
        
        if (checkWakeWord(transcript)) {
          // Успешное распознавание
          setTrainingStep(prev => {
            const newStep = prev + 1;
            if (newStep >= 3) {
              setStatus('Отлично! JIRO теперь узнаёт ваш голос!');
              // Сохраняем что тренировка пройдена
              localStorage.setItem('jiro_voice_trained', 'true');
              setTimeout(() => {
                onComplete();
              }, 1500);
            } else {
              setStatus(`Отлично! Ещё ${3 - newStep} раз(а). Скажите "Hey Jiro"`);
            }
            return newStep;
          });
          setError('');
        } else {
          setError(`Не распознано. Вы сказали: "${transcript}". Попробуйте ещё раз.`);
          setStatus('Скажите "Hey Jiro"');
        }
        setIsListening(false);
      };

      recognitionRef.current.onerror = (event: SpeechRecognitionErrorEvent) => {
        console.error('[Training] Ошибка:', event.error);
        setError('Ошибка распознавания. Попробуйте ещё раз.');
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
    };
  }, [onComplete]);

  const startListening = async () => {
    if (!recognitionRef.current) {
      setError('Голосовое распознавание не поддерживается в вашем браузере');
      return;
    }

    try {
      // Запрос доступа к микрофону
      await navigator.mediaDevices.getUserMedia({ audio: true });
      
      setIsListening(true);
      setError('');
      setStatus('Слушаю...');
      recognitionRef.current.start();
    } catch (err) {
      setError('Нет доступа к микрофону. Разрешите доступ в настройках браузера.');
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    setIsListening(false);
  };

  return (
    <div className="flex flex-col items-center w-full max-w-md mx-auto">
      {/* Анимированная иконка микрофона */}
      <div className="relative mb-8">
        {/* Внешние анимированные кольца */}
        {isListening && (
          <>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="absolute inset-0 rounded-full"
                style={{
                  animation: `ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite`,
                  animationDelay: `${i * 0.3}s`,
                  border: '3px solid',
                  borderColor: `rgba(239, 68, 68, ${0.5 - i * 0.15})`,
                  transform: `scale(${1 + i * 0.15})`,
                }}
              />
            ))}
            {/* Вращающееся градиентное кольцо */}
            <div 
              className="absolute -inset-3 rounded-full border-4 border-transparent"
              style={{
                background: 'linear-gradient(90deg, transparent, #ef4444, transparent) border-box',
                WebkitMask: 'linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
                animation: 'spin 2s linear infinite',
              }}
            />
          </>
        )}
        
        {/* Успешное завершение - анимация */}
        {trainingStep >= 3 && (
          <>
            <div className="absolute -inset-4 rounded-full bg-green-500/20 animate-pulse" />
            <div className="absolute -inset-8 rounded-full bg-green-500/10 animate-ping" />
          </>
        )}
        
        {/* Основной круг */}
        <div className={`relative w-32 h-32 md:w-40 md:h-40 rounded-full flex items-center justify-center transition-all duration-500 ${
          isListening 
            ? 'bg-gradient-to-br from-red-500 via-pink-500 to-rose-500 scale-105 shadow-2xl shadow-red-500/50' 
            : trainingStep >= 3
              ? 'bg-gradient-to-br from-green-400 via-emerald-500 to-green-600 scale-110 shadow-2xl shadow-green-500/50'
              : 'bg-gradient-to-br from-cyan-500 via-purple-500 to-pink-500 shadow-xl shadow-purple-500/30'
        }`}>
          {/* Внутренний круг */}
          <div className={`absolute inset-2 rounded-full ${
            isListening ? 'bg-gray-900/80' : trainingStep >= 3 ? 'bg-gray-900/60' : 'bg-gray-900/70'
          } flex items-center justify-center`}>
            {trainingStep >= 3 ? (
              <svg className="w-16 h-16 md:w-20 md:h-20 text-green-400 animate-bounce" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className={`w-14 h-14 md:w-16 md:h-16 transition-all duration-300 ${
                isListening ? 'text-red-400 scale-110' : 'text-white'
              }`} fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
                <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
              </svg>
            )}
          </div>
        </div>
      </div>

      {/* Улучшенный прогресс */}
      <div className="flex gap-4 mb-8">
        {[0, 1, 2].map((step) => (
          <div key={step} className="flex flex-col items-center gap-2">
            <div
              className={`w-5 h-5 rounded-full transition-all duration-500 transform ${
                step < trainingStep
                  ? 'bg-gradient-to-r from-green-400 to-emerald-500 scale-125 shadow-lg shadow-green-500/50'
                  : step === trainingStep
                    ? 'bg-gradient-to-r from-cyan-400 to-blue-500 animate-pulse scale-110'
                    : 'bg-gray-700'
              }`}
            >
              {step < trainingStep && (
                <svg className="w-5 h-5 text-white p-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </div>
            <span className={`text-xs transition-colors ${
              step < trainingStep ? 'text-green-400' : step === trainingStep ? 'text-cyan-400' : 'text-gray-600'
            }`}>
              {step + 1}
            </span>
          </div>
        ))}
      </div>

      {/* Заголовок */}
      <h3 className="text-xl md:text-2xl font-bold text-white text-center mb-2">
        {trainingStep >= 3 ? 'Настройка завершена!' : `Попытка ${trainingStep + 1} из 3`}
      </h3>

      {/* Статус */}
      <p className="text-cyan-400 text-center mb-4">{status}</p>

      {/* Ошибка */}
      {error && (
        <p className="text-red-400 text-center text-sm mb-4 px-4">{error}</p>
      )}

      {/* Подсказка */}
      <div className="bg-white/5 rounded-xl p-4 mb-6 w-full">
        <p className="text-gray-400 text-center text-sm">
          Скажите одну из фраз:
        </p>
        <div className="flex flex-wrap justify-center gap-2 mt-2">
          {['Hey Jiro', 'Хей Джиро', 'Привет Джиро', 'Окей Джиро'].map((phrase) => (
            <span key={phrase} className="bg-cyan-500/20 text-cyan-400 px-3 py-1 rounded-full text-sm">
              "{phrase}"
            </span>
          ))}
        </div>
      </div>

      {/* Кнопка */}
      {trainingStep < 3 && (
        <button
          onClick={isListening ? stopListening : startListening}
          className={`px-8 py-4 rounded-full font-bold text-white transition-all duration-300 ${
            isListening
              ? 'bg-red-500 hover:bg-red-600'
              : 'bg-gradient-to-r from-cyan-500 to-purple-500 hover:opacity-90'
          }`}
        >
          {isListening ? 'Остановить' : 'Начать говорить'}
        </button>
      )}

      {/* Кнопка пропустить */}
      {trainingStep < 3 && (
        <button
          onClick={onComplete}
          className="mt-4 text-gray-500 hover:text-gray-400 text-sm transition-colors"
        >
          Пропустить настройку
        </button>
      )}
    </div>
  );
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const [currentSlide, setCurrentSlide] = useState(0);

  const nextSlide = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide(currentSlide + 1);
    }
  };

  const prevSlide = () => {
    if (currentSlide > 0) {
      setCurrentSlide(currentSlide - 1);
    }
  };

  const slide = slides[currentSlide];

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-gray-900 via-slate-900 to-black flex flex-col">
      {/* Background effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-64 h-64 md:w-96 md:h-96 bg-cyan-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-1/4 right-1/4 w-64 h-64 md:w-96 md:h-96 bg-purple-500/10 rounded-full blur-3xl"></div>
      </div>

      {/* Progress bar - Fixed at top */}
      <div className="flex-shrink-0 w-full px-6 pt-6 z-10">
        <div className="max-w-md mx-auto">
          <div className="flex gap-1">
            {slides.map((_, index) => (
              <div
                key={index}
                className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                  index <= currentSlide ? 'bg-cyan-500' : 'bg-gray-700'
                }`}
              />
            ))}
          </div>
          <p className="text-gray-500 text-sm text-center mt-2">
            {currentSlide + 1} / {slides.length}
          </p>
        </div>
      </div>

      {/* Content - Scrollable */}
      <div className="flex-1 overflow-y-auto px-6 py-4 z-10">
        <div className="flex flex-col items-center justify-center min-h-full max-w-2xl mx-auto">
          {slide.isComparison ? (
            <div className="w-full">
              <h2 className="text-xl md:text-2xl font-bold text-white text-center mb-1">{slide.title}</h2>
              <p className="text-cyan-400 text-center text-sm mb-4">{slide.subtitle}</p>
              
              <div className="bg-white/5 backdrop-blur-sm rounded-xl p-3 md:p-4">
                <table className="w-full text-xs md:text-sm">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="text-left text-gray-400 py-2 px-1 md:px-2">Функция</th>
                      <th className="text-center text-cyan-400 py-2 px-1 md:px-2">JIRO</th>
                      <th className="text-center text-gray-400 py-2 px-1 md:px-2">Siri</th>
                      <th className="text-center text-gray-400 py-2 px-1 md:px-2">Google</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisonData.map((row, index) => (
                      <tr key={index} className="border-b border-white/5">
                        <td className="text-white py-2 px-1 md:px-2 text-xs md:text-sm">{row.feature}</td>
                        <td className="text-center py-2 px-1 md:px-2">
                          {row.jiro ? (
                            <span className="text-green-400 text-lg">✓</span>
                          ) : (
                            <span className="text-red-400 text-lg">✗</span>
                          )}
                        </td>
                        <td className="text-center py-2 px-1 md:px-2">
                          {row.siri ? (
                            <span className="text-green-400 text-lg">✓</span>
                          ) : (
                            <span className="text-red-400 text-lg">✗</span>
                          )}
                        </td>
                        <td className="text-center py-2 px-1 md:px-2">
                          {row.google ? (
                            <span className="text-green-400 text-lg">✓</span>
                          ) : (
                            <span className="text-red-400 text-lg">✗</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              
              <p className="text-center text-cyan-400 mt-3 text-xs md:text-sm">
                JIRO — уникальный ассистент, который работает прямо в браузере!
              </p>
            </div>
          ) : slide.isVoiceTraining ? (
            <div className="w-full">
              <h2 className="text-xl md:text-2xl font-bold text-white text-center mb-1">{slide.title}</h2>
              <p className="text-cyan-400 text-center text-sm mb-6">{slide.subtitle}</p>
              <VoiceTraining onComplete={nextSlide} />
            </div>
          ) : (
            <div className="flex flex-col items-center">
              {slide.icon && (
                <div className="mb-6">
                  {slide.icon}
                </div>
              )}
              
              <h2 className="text-xl md:text-3xl font-bold text-white text-center mb-2">
                {slide.title}
              </h2>
              
              <p className="text-cyan-400 text-base md:text-lg text-center mb-3">
                {slide.subtitle}
              </p>
              
              <p className="text-gray-400 text-center max-w-md text-sm md:text-base leading-relaxed">
                {slide.description}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Navigation - Fixed at bottom */}
      <div className="flex-shrink-0 px-6 pb-6 z-10">
        <div className="max-w-md mx-auto">
          {!slide.isVoiceTraining && (
            <div className="flex items-center gap-3">
              {currentSlide > 0 && (
                <button
                  onClick={prevSlide}
                  className="flex-1 py-3 px-4 rounded-xl bg-white/10 text-white font-medium hover:bg-white/20 transition-all"
                >
                  Назад
                </button>
              )}
              
              {slide.isFinal ? (
                <button
                  onClick={onComplete}
                  className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-500 text-white font-bold hover:opacity-90 transition-all"
                >
                  Начать
                </button>
              ) : (
                <button
                  onClick={nextSlide}
                  className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-purple-500 text-white font-medium hover:opacity-90 transition-all"
                >
                  Далее
                </button>
              )}
            </div>
          )}

          {/* Skip button */}
          {!slide.isFinal && !slide.isVoiceTraining && (
            <button
              onClick={onComplete}
              className="w-full mt-3 text-gray-500 hover:text-gray-400 text-sm transition-colors"
            >
              Пропустить
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
