import { useState, useEffect } from 'react';

interface Stat {
  label: string;
  value: string;
  icon: string;
  trend?: 'up' | 'down' | 'neutral';
}

export function StatsPanel() {
  const [stats, setStats] = useState<Stat[]>([
    { label: 'Команд сегодня', value: '0', icon: '💬', trend: 'up' },
    { label: 'Время отклика', value: '0.3s', icon: '⚡', trend: 'neutral' },
    { label: 'Точность', value: '99.2%', icon: '🎯', trend: 'up' },
    { label: 'Онлайн', value: '24/7', icon: '🟢', trend: 'neutral' },
  ]);

  useEffect(() => {
    const interval = setInterval(() => {
      setStats(prev => prev.map(stat => {
        if (stat.label === 'Команд сегодня') {
          return { ...stat, value: String(parseInt(stat.value) + Math.floor(Math.random() * 3)) };
        }
        if (stat.label === 'Время отклика') {
          return { ...stat, value: `${(0.2 + Math.random() * 0.2).toFixed(2)}s` };
        }
        return stat;
      }));
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="glass rounded-2xl p-4">
      <h3 className="text-cyan-400 font-semibold mb-4 flex items-center gap-2">
        <span className="text-lg">📊</span>
        Статистика
      </h3>
      <div className="grid grid-cols-2 gap-3">
        {stats.map((stat, index) => (
          <div
            key={index}
            className="p-3 rounded-xl bg-gradient-to-br from-cyan-500/5 to-purple-500/5 border border-cyan-400/10"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-lg">{stat.icon}</span>
              {stat.trend === 'up' && <span className="text-green-400 text-xs">↑</span>}
              {stat.trend === 'down' && <span className="text-red-400 text-xs">↓</span>}
            </div>
            <div className="text-white font-bold text-lg">{stat.value}</div>
            <div className="text-cyan-300/50 text-xs">{stat.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
