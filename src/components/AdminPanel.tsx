import { useState, useEffect } from 'react';
import { getSecurityLogs, logSecurityEvent } from '../utils/security';

interface SecurityLog {
  id?: string;
  timestamp: Date;
  type: 'warning' | 'error' | 'info' | 'attack' | 'auth';
  message: string;
  details?: string;
  userId?: string;
  deviceFingerprint?: string;
}

interface UserInfo {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  passwordHash?: string;
  passwordSalt?: string;
}

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AdminPanel({ isOpen, onClose }: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'logs' | 'users' | 'settings'>('overview');
  const [logs, setLogs] = useState<SecurityLog[]>([]);
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [logFilter, setLogFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  // Загрузка данных
  useEffect(() => {
    if (!isOpen) return;

    // Загрузка логов
    const secLogs = getSecurityLogs(500);
    setLogs(secLogs);

    // Загрузка пользователей
    const savedUsers = JSON.parse(localStorage.getItem('jiro_users') || '[]');
    setUsers(savedUsers);
  }, [isOpen, refreshKey]);

  const refresh = () => setRefreshKey(k => k + 1);

  // Удаление пользователя
  const deleteUser = (userId: string) => {
    if (!confirm('Удалить этого пользователя?')) return;
    const updatedUsers = users.filter(u => u.id !== userId);
    localStorage.setItem('jiro_users', JSON.stringify(updatedUsers));
    setUsers(updatedUsers);
    logSecurityEvent('info', `Admin deleted user ${userId}`);
    refresh();
  };

  // Очистка всех логов
  const clearAllLogs = () => {
    if (!confirm('Очистить все логи безопасности?')) return;
    logSecurityEvent('info', 'Admin cleared all security logs');
    refresh();
  };

  // Очистка всех данных
  const clearAllData = () => {
    if (!confirm('Вы уверены? Это удалит ВСЕ данные (кроме пользователей).')) return;
    localStorage.removeItem('jiro_reminders');
    localStorage.removeItem('jiro_alarms');
    localStorage.removeItem('jiro_timers');
    logSecurityEvent('info', 'Admin cleared all app data');
    refresh();
  };

  // Фильтрация логов
  const filteredLogs = logs.filter(log => {
    if (logFilter !== 'all' && log.type !== logFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return log.message.toLowerCase().includes(q) || (log.details || '').toLowerCase().includes(q);
    }
    return true;
  });

  // Статистика
  const stats = {
    totalUsers: users.length,
    totalLogs: logs.length,
    attacks: logs.filter(l => l.type === 'attack').length,
    warnings: logs.filter(l => l.type === 'warning').length,
    errors: logs.filter(l => l.type === 'error').length,
    infos: logs.filter(l => l.type === 'info').length,
    reminders: JSON.parse(localStorage.getItem('jiro_reminders') || '[]').length,
    alarms: JSON.parse(localStorage.getItem('jiro_alarms') || '[]').length,
    timers: JSON.parse(localStorage.getItem('jiro_timers') || '[]').length,
  };

  const getLogColor = (type: string) => {
    switch (type) {
      case 'attack': return 'text-red-400 bg-red-500/10 border-red-500/30';
      case 'error': return 'text-orange-400 bg-orange-500/10 border-orange-500/30';
      case 'warning': return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
      case 'info': return 'text-blue-400 bg-blue-500/10 border-blue-500/30';
      case 'auth': return 'text-purple-400 bg-purple-500/10 border-purple-500/30';
      default: return 'text-gray-400 bg-gray-500/10 border-gray-500/30';
    }
  };

  const getLogIcon = (type: string) => {
    switch (type) {
      case 'attack': return (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      );
      case 'error': return (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
      case 'warning': return (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
      case 'auth': return (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
        </svg>
      );
      default: return (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    }
  };

  const formatDate = (date: Date) => {
    const d = new Date(date);
    return d.toLocaleString('ru-RU', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/95 z-[200] flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-r from-red-900/50 to-orange-900/50 p-4 border-b border-red-500/30 flex-shrink-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-r from-red-500 to-orange-500 flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">JIRO Admin Panel</h2>
              <p className="text-xs text-red-300">Soul — Администратор</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={refresh}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition text-white"
              title="Обновить"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition text-white"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-800 flex-shrink-0">
        <div className="max-w-6xl mx-auto flex">
          {[
            { id: 'overview', label: 'Обзор', icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
            )},
            { id: 'logs', label: 'Логи безопасности', icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            )},
            { id: 'users', label: 'Пользователи', icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            )},
            { id: 'settings', label: 'Настройки', icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            )},
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
                activeTab === tab.id
                  ? 'text-cyan-400 border-cyan-400'
                  : 'text-gray-500 border-transparent hover:text-gray-300'
              }`}
            >
              {tab.icon}
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-4">

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Stats Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                  <p className="text-gray-500 text-xs uppercase">Пользователи</p>
                  <p className="text-3xl font-bold text-white mt-1">{stats.totalUsers}</p>
                </div>
                <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                  <p className="text-gray-500 text-xs uppercase">Всего логов</p>
                  <p className="text-3xl font-bold text-white mt-1">{stats.totalLogs}</p>
                </div>
                <div className="bg-gray-900 border border-red-500/30 rounded-xl p-4">
                  <p className="text-red-400 text-xs uppercase">Атаки</p>
                  <p className="text-3xl font-bold text-red-400 mt-1">{stats.attacks}</p>
                </div>
                <div className="bg-gray-900 border border-yellow-500/30 rounded-xl p-4">
                  <p className="text-yellow-400 text-xs uppercase">Предупреждения</p>
                  <p className="text-3xl font-bold text-yellow-400 mt-1">{stats.warnings}</p>
                </div>
              </div>

              {/* App Data */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <h3 className="text-lg font-bold text-white mb-4">Данные приложения</h3>
                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-gray-800 rounded-lg p-4 text-center">
                    <p className="text-2xl font-bold text-cyan-400">{stats.reminders}</p>
                    <p className="text-gray-500 text-sm mt-1">Напоминания</p>
                  </div>
                  <div className="bg-gray-800 rounded-lg p-4 text-center">
                    <p className="text-2xl font-bold text-purple-400">{stats.alarms}</p>
                    <p className="text-gray-500 text-sm mt-1">Будильники</p>
                  </div>
                  <div className="bg-gray-800 rounded-lg p-4 text-center">
                    <p className="text-2xl font-bold text-orange-400">{stats.timers}</p>
                    <p className="text-gray-500 text-sm mt-1">Таймеры</p>
                  </div>
                </div>
              </div>

              {/* Recent Logs */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <h3 className="text-lg font-bold text-white mb-4">Последние события</h3>
                <div className="space-y-2">
                  {logs.slice(0, 10).map((log, i) => (
                    <div key={i} className={`flex items-start gap-3 p-3 rounded-lg border ${getLogColor(log.type)}`}>
                      {getLogIcon(log.type)}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{log.message}</p>
                        {log.details && <p className="text-xs opacity-60 mt-0.5 truncate">{log.details}</p>}
                      </div>
                      <span className="text-xs opacity-50 flex-shrink-0">{formatDate(log.timestamp)}</span>
                    </div>
                  ))}
                  {logs.length === 0 && (
                    <p className="text-gray-500 text-center py-8">Нет событий</p>
                  )}
                </div>
              </div>

              {/* System Info */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <h3 className="text-lg font-bold text-white mb-4">Системная информация</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between py-2 border-b border-gray-800">
                    <span className="text-gray-500">User Agent</span>
                    <span className="text-gray-300 text-right max-w-md truncate">{navigator.userAgent}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-800">
                    <span className="text-gray-500">Разрешение экрана</span>
                    <span className="text-gray-300">{window.innerWidth} x {window.innerHeight}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-800">
                    <span className="text-gray-500">Платформа</span>
                    <span className="text-gray-300">{navigator.platform}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-800">
                    <span className="text-gray-500">Язык</span>
                    <span className="text-gray-300">{navigator.language}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-800">
                    <span className="text-gray-500">Online</span>
                    <span className={navigator.onLine ? 'text-green-400' : 'text-red-400'}>
                      {navigator.onLine ? 'Да' : 'Нет'}
                    </span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-gray-500">LocalStorage</span>
                    <span className="text-gray-300">
                      {(JSON.stringify(localStorage).length / 1024).toFixed(1)} KB
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* LOGS TAB */}
          {activeTab === 'logs' && (
            <div className="space-y-4">
              {/* Filters */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex bg-gray-800 rounded-lg p-1">
                  {['all', 'attack', 'warning', 'error', 'info', 'auth'].map(f => (
                    <button
                      key={f}
                      onClick={() => setLogFilter(f)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                        logFilter === f
                          ? f === 'attack' ? 'bg-red-600 text-white'
                            : f === 'warning' ? 'bg-yellow-600 text-white'
                            : f === 'error' ? 'bg-orange-600 text-white'
                            : f === 'info' ? 'bg-blue-600 text-white'
                            : f === 'auth' ? 'bg-purple-600 text-white'
                            : 'bg-cyan-600 text-white'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      {f === 'all' ? 'Все' : f === 'attack' ? 'Атаки' : f === 'warning' ? 'Предупр.' : f === 'error' ? 'Ошибки' : f === 'auth' ? 'Авторизация' : 'Инфо'}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Поиск по логам..."
                  className="flex-1 min-w-[200px] px-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white text-sm placeholder-gray-500 focus:border-cyan-500 focus:outline-none"
                />

                <button
                  onClick={clearAllLogs}
                  className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 rounded-lg text-red-400 text-sm transition"
                >
                  Очистить логи
                </button>

                <span className="text-gray-500 text-sm">{filteredLogs.length} записей</span>
              </div>

              {/* Logs List */}
              <div className="space-y-2">
                {filteredLogs.length === 0 ? (
                  <p className="text-gray-500 text-center py-12">Нет логов для отображения</p>
                ) : (
                  filteredLogs.map((log, i) => (
                    <div key={i} className={`flex items-start gap-3 p-3 rounded-lg border ${getLogColor(log.type)}`}>
                      <div className="flex-shrink-0 mt-0.5">{getLogIcon(log.type)}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className={`text-xs font-mono px-1.5 py-0.5 rounded uppercase ${
                            log.type === 'attack' ? 'bg-red-500/20 text-red-400'
                            : log.type === 'error' ? 'bg-orange-500/20 text-orange-400'
                            : log.type === 'warning' ? 'bg-yellow-500/20 text-yellow-400'
                            : log.type === 'auth' ? 'bg-purple-500/20 text-purple-400'
                            : 'bg-blue-500/20 text-blue-400'
                          }`}>
                            {log.type}
                          </span>
                          <span className="text-xs text-gray-600">{formatDate(log.timestamp)}</span>
                        </div>
                        <p className="text-sm">{log.message}</p>
                        {log.details && (
                          <p className="text-xs opacity-50 mt-1 font-mono break-all">{log.details}</p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* USERS TAB */}
          {activeTab === 'users' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">
                  Зарегистрированные пользователи ({users.length})
                </h3>
              </div>

              {users.length === 0 ? (
                <p className="text-gray-500 text-center py-12">Нет зарегистрированных пользователей</p>
              ) : (
                <div className="space-y-3">
                  {users.map(user => (
                    <div key={user.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-full bg-gradient-to-r from-cyan-500 to-purple-500 flex items-center justify-center text-white font-bold text-lg">
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="text-white font-medium flex items-center gap-2">
                              {user.name}
                              {user.name === 'Soul' && (
                                <span className="text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full border border-red-500/30">ADMIN</span>
                              )}
                            </p>
                            <p className="text-gray-500 text-sm">{user.email}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="text-right hidden sm:block">
                            <p className="text-xs text-gray-500">ID: {user.id}</p>
                            <p className="text-xs text-gray-600">
                              Создан: {new Date(user.createdAt).toLocaleDateString('ru-RU')}
                            </p>
                            <p className="text-xs text-gray-600">
                              Пароль: {user.passwordHash ? 'SHA-256' : 'Base64 (устарел)'}
                            </p>
                          </div>
                          {user.name !== 'Soul' && (
                            <button
                              onClick={() => deleteUser(user.id)}
                              className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 transition"
                            >
                              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SETTINGS TAB */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              {/* Danger Zone */}
              <div className="bg-gray-900 border border-red-500/30 rounded-xl p-6">
                <h3 className="text-lg font-bold text-red-400 mb-4 flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  Опасная зона
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-4 bg-gray-800 rounded-lg">
                    <div>
                      <p className="text-white font-medium">Очистить логи безопасности</p>
                      <p className="text-gray-500 text-sm">Удалит все записи логов</p>
                    </div>
                    <button
                      onClick={clearAllLogs}
                      className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 rounded-lg text-red-400 text-sm transition"
                    >
                      Очистить
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-gray-800 rounded-lg">
                    <div>
                      <p className="text-white font-medium">Очистить данные приложения</p>
                      <p className="text-gray-500 text-sm">Удалит напоминания, будильники, таймеры</p>
                    </div>
                    <button
                      onClick={clearAllData}
                      className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 rounded-lg text-red-400 text-sm transition"
                    >
                      Очистить
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-gray-800 rounded-lg">
                    <div>
                      <p className="text-white font-medium">Сбросить всё</p>
                      <p className="text-gray-500 text-sm">Полный сброс всех данных JIRO</p>
                    </div>
                    <button
                      onClick={() => {
                        if (confirm('Это удалит ВСЕ данные включая пользователей. Продолжить?')) {
                          localStorage.clear();
                          indexedDB.deleteDatabase('JiroMusicDB');
                          logSecurityEvent('info', 'Admin performed full reset');
                          window.location.reload();
                        }
                      }}
                      className="px-4 py-2 bg-red-600 hover:bg-red-500 rounded-lg text-white text-sm transition"
                    >
                      Полный сброс
                    </button>
                  </div>
                </div>
              </div>

              {/* About */}
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
                <h3 className="text-lg font-bold text-white mb-4">О JIRO</h3>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between py-2 border-b border-gray-800">
                    <span className="text-gray-500">Версия</span>
                    <span className="text-gray-300">1.0.0</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-800">
                    <span className="text-gray-500">Разработчик</span>
                    <span className="text-cyan-400">Soul</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-800">
                    <span className="text-gray-500">AI Модель</span>
                    <span className="text-gray-300">Llama 3.3 70B (Groq)</span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-gray-800">
                    <span className="text-gray-500">Хеширование</span>
                    <span className="text-gray-300">SHA-256 + Salt</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-gray-500">Безопасность</span>
                    <span className="text-green-400">Активна</span>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
