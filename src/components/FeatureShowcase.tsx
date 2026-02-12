import { useState, useEffect } from 'react';

interface Feature {
  icon: string;
  title: string;
  description: string;
  demo: string;
}

const features: Feature[] = [
  {
    icon: '🔍',
    title: 'Умный поиск',
    description: 'Мгновенный поиск информации в интернете',
    demo: 'Ищи в Google последние новости'
  },
  {
    icon: '📱',
    title: 'Управление приложениями',
    description: 'Открытие и управление приложениями голосом',
    demo: 'Открой YouTube'
  },
  {
    icon: '🎯',
    title: 'Адаптивный интерфейс',
    description: 'Автоматическая оптимизация под ваше устройство',
    demo: 'Работает на любом экране'
  },
  {
    icon: '🧠',
    title: 'Искусственный интеллект',
    description: 'Понимает естественную речь и контекст',
    demo: 'Спроси что угодно'
  },
  {
    icon: '⚡',
    title: 'Мгновенные ответы',
    description: 'Быстрые и точные ответы на ваши вопросы',
    demo: 'Который сейчас час?'
  },
  {
    icon: '🔗',
    title: 'Мультизадачность',
    description: 'Выполнение нескольких задач одновременно',
    demo: 'Комплексные команды'
  }
];

export function FeatureShowcase() {
  const [activeFeature, setActiveFeature] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveFeature(prev => (prev + 1) % features.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="glass rounded-2xl p-6">
      <h3 className="text-cyan-400 font-semibold mb-6 flex items-center gap-2">
        <span className="text-lg">✨</span>
        Возможности JIRO
      </h3>

      {/* Feature cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {features.map((feature, index) => (
          <div
            key={index}
            className={`p-4 rounded-xl border transition-all duration-500 cursor-pointer ${
              activeFeature === index
                ? 'border-cyan-400 bg-cyan-500/10 scale-105'
                : 'border-cyan-400/20 bg-cyan-500/5 hover:border-cyan-400/50'
            }`}
            onClick={() => setActiveFeature(index)}
          >
            <div className="text-3xl mb-2">{feature.icon}</div>
            <h4 className="text-white font-medium text-sm mb-1">{feature.title}</h4>
            <p className="text-cyan-300/60 text-xs">{feature.description}</p>
          </div>
        ))}
      </div>

      {/* Active feature demo */}
      <div className="mt-6 p-4 rounded-xl bg-gradient-to-r from-cyan-500/10 to-purple-500/10 border border-cyan-400/30">
        <div className="flex items-center gap-3">
          <div className="text-4xl animate-float">{features[activeFeature].icon}</div>
          <div>
            <h4 className="text-white font-semibold">{features[activeFeature].title}</h4>
            <p className="text-cyan-400 text-sm">Попробуйте: "{features[activeFeature].demo}"</p>
          </div>
        </div>
      </div>

      {/* Progress dots */}
      <div className="flex justify-center gap-2 mt-4">
        {features.map((_, index) => (
          <button
            key={index}
            onClick={() => setActiveFeature(index)}
            className={`w-2 h-2 rounded-full transition-all duration-300 ${
              activeFeature === index ? 'bg-cyan-400 w-6' : 'bg-cyan-400/30'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
