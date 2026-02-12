import type { DeviceType } from './DeviceDetector';

interface QuickAction {
  icon: string;
  label: string;
  command: string;
  color: string;
}

const quickActions: QuickAction[] = [
  { icon: '▶️', label: 'YouTube', command: 'Открой YouTube', color: 'from-red-500 to-red-700' },
  { icon: '🔍', label: 'Поиск', command: 'Ищи в Google', color: 'from-blue-500 to-blue-700' },
  { icon: '📝', label: 'Заметки', command: 'Открой заметки', color: 'from-yellow-500 to-yellow-700' },
  { icon: '📧', label: 'Gmail', command: 'Открой Gmail', color: 'from-orange-500 to-orange-700' },
  { icon: '📅', label: 'Календарь', command: 'Открой календарь', color: 'from-green-500 to-green-700' },
  { icon: '🗺️', label: 'Карты', command: 'Открой карты', color: 'from-teal-500 to-teal-700' },
  { icon: '💬', label: 'Telegram', command: 'Открой Telegram', color: 'from-sky-500 to-sky-700' },
  { icon: '💻', label: 'GitHub', command: 'Открой GitHub', color: 'from-gray-600 to-gray-800' },
];

interface QuickActionsProps {
  deviceType: DeviceType;
  onAction: (command: string) => void;
}

export function QuickActions({ deviceType, onAction }: QuickActionsProps) {
  const isCompact = deviceType === 'smartphone';
  const displayActions = isCompact ? quickActions.slice(0, 4) : quickActions;

  return (
    <div className="glass rounded-2xl p-4">
      <h3 className="text-cyan-400 font-semibold mb-4 flex items-center gap-2">
        <span className="text-lg">⚡</span>
        Быстрые действия
      </h3>
      <div className={`grid gap-3 ${isCompact ? 'grid-cols-2' : 'grid-cols-4'}`}>
        {displayActions.map((action, index) => (
          <button
            key={index}
            onClick={() => onAction(action.command)}
            className={`p-4 rounded-xl bg-gradient-to-br ${action.color} hover:scale-105 transition-all duration-300 flex flex-col items-center gap-2 shadow-lg animate-slide-up`}
            style={{ animationDelay: `${index * 0.1}s` }}
          >
            <span className="text-2xl">{action.icon}</span>
            <span className="text-white text-sm font-medium">{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
