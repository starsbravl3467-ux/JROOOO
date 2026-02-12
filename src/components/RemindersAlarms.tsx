import React, { useState, useEffect, useRef } from 'react';

interface Reminder {
  id: string;
  text: string;
  time: Date;
  isCompleted: boolean;
  createdAt: Date;
}

interface Alarm {
  id: string;
  time: string;
  label: string;
  isEnabled: boolean;
  days: number[];
  sound: string;
  createdAt: Date;
}

interface Timer {
  id: string;
  duration: number; // в секундах
  remaining: number; // оставшееся время в секундах
  label: string;
  isRunning: boolean;
  createdAt: Date;
}

interface RemindersAlarmsProps {
  isOpen: boolean;
  onClose: () => void;
  onSpeak: (text: string) => void;
}

const ALARM_SOUNDS = [
  { id: 'default', name: 'Стандартный', frequency: 800 },
  { id: 'gentle', name: 'Мягкий', frequency: 400 },
  { id: 'energetic', name: 'Энергичный', frequency: 1000 },
  { id: 'classic', name: 'Классический', frequency: 600 },
];

const DAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export const RemindersAlarms: React.FC<RemindersAlarmsProps> = ({
  isOpen,
  onClose,
  onSpeak
}) => {
  const [activeTab, setActiveTab] = useState<'reminders' | 'alarms' | 'timers'>('reminders');
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [timers, setTimers] = useState<Timer[]>([]);
  const [showAddTimer, setShowAddTimer] = useState(false);
  const [newTimerMinutes, setNewTimerMinutes] = useState(5);
  const [newTimerSeconds, setNewTimerSeconds] = useState(0);
  const [newTimerLabel, setNewTimerLabel] = useState('');
  const [showAddReminder, setShowAddReminder] = useState(false);
  const [showAddAlarm, setShowAddAlarm] = useState(false);
  const [activeAlarm, setActiveAlarm] = useState<Alarm | null>(null);
  
  const [newReminderText, setNewReminderText] = useState('');
  const [newReminderDate, setNewReminderDate] = useState('');
  const [newReminderTime, setNewReminderTime] = useState('');
  
  const [newAlarmTime, setNewAlarmTime] = useState('07:00');
  const [newAlarmLabel, setNewAlarmLabel] = useState('');
  const [newAlarmDays, setNewAlarmDays] = useState<number[]>([]);
  const [newAlarmSound, setNewAlarmSound] = useState('default');
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const alarmIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Загрузка данных из localStorage
  useEffect(() => {
    const savedReminders = localStorage.getItem('jiro_reminders');
    const savedAlarms = localStorage.getItem('jiro_alarms');
    const savedTimers = localStorage.getItem('jiro_timers');
    
    if (savedReminders) {
      const parsed = JSON.parse(savedReminders);
      setReminders(parsed.map((r: Reminder) => ({
        ...r,
        time: new Date(r.time),
        createdAt: new Date(r.createdAt)
      })));
    }
    
    if (savedAlarms) {
      const parsed = JSON.parse(savedAlarms);
      setAlarms(parsed.map((a: Alarm) => ({
        ...a,
        createdAt: new Date(a.createdAt)
      })));
    }
    
    if (savedTimers) {
      const parsed = JSON.parse(savedTimers);
      setTimers(parsed.map((t: Timer) => ({
        ...t,
        createdAt: new Date(t.createdAt)
      })));
    }
  }, []);

  // Сохранение данных
  useEffect(() => {
    localStorage.setItem('jiro_reminders', JSON.stringify(reminders));
  }, [reminders]);

  useEffect(() => {
    localStorage.setItem('jiro_alarms', JSON.stringify(alarms));
  }, [alarms]);

  useEffect(() => {
    localStorage.setItem('jiro_timers', JSON.stringify(timers));
  }, [timers]);

  // Тик таймеров каждую секунду
  useEffect(() => {
    const timerInterval = setInterval(() => {
      setTimers(prev => prev.map(timer => {
        if (timer.isRunning && timer.remaining > 0) {
          const newRemaining = timer.remaining - 1;
          if (newRemaining === 0) {
            triggerTimer(timer);
            return { ...timer, remaining: 0, isRunning: false };
          }
          return { ...timer, remaining: newRemaining };
        }
        return timer;
      }));
    }, 1000);

    return () => clearInterval(timerInterval);
  }, []);

  const triggerTimer = (timer: Timer) => {
    onSpeak(`Таймер завершён! ${timer.label || 'Время вышло!'}`);
    playAlarmSound('energetic');
    
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('JIRO - Таймер', {
        body: timer.label || 'Время вышло!',
        icon: '/favicon.ico'
      });
    }
  };

  const addTimer = () => {
    const totalSeconds = (newTimerMinutes * 60) + newTimerSeconds;
    if (totalSeconds <= 0) {
      onSpeak('Укажите время таймера');
      return;
    }
    
    const timer: Timer = {
      id: `timer_${Date.now()}`,
      duration: totalSeconds,
      remaining: totalSeconds,
      label: newTimerLabel || `Таймер на ${formatTimerDisplay(totalSeconds)}`,
      isRunning: true,
      createdAt: new Date()
    };
    
    setTimers(prev => [...prev, timer]);
    setNewTimerMinutes(5);
    setNewTimerSeconds(0);
    setNewTimerLabel('');
    setShowAddTimer(false);
    
    onSpeak(`Таймер запущен на ${formatTimerDisplay(totalSeconds)}`);
  };

  const toggleTimer = (id: string) => {
    setTimers(prev => prev.map(t => 
      t.id === id ? { ...t, isRunning: !t.isRunning } : t
    ));
  };

  const resetTimer = (id: string) => {
    setTimers(prev => prev.map(t => 
      t.id === id ? { ...t, remaining: t.duration, isRunning: false } : t
    ));
  };

  const deleteTimer = (id: string) => {
    setTimers(prev => prev.filter(t => t.id !== id));
  };

  const formatTimerDisplay = (seconds: number): string => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Проверка напоминаний и будильников каждую секунду
  useEffect(() => {
    const checkInterval = setInterval(() => {
      const now = new Date();
      
      // Проверка напоминаний
      reminders.forEach(reminder => {
        if (!reminder.isCompleted && new Date(reminder.time) <= now) {
          triggerReminder(reminder);
        }
      });
      
      // Проверка будильников
      alarms.forEach(alarm => {
        if (alarm.isEnabled) {
          const [hours, minutes] = alarm.time.split(':').map(Number);
          const currentDay = now.getDay();
          
          if (
            now.getHours() === hours &&
            now.getMinutes() === minutes &&
            now.getSeconds() === 0 &&
            (alarm.days.length === 0 || alarm.days.includes(currentDay))
          ) {
            triggerAlarm(alarm);
          }
        }
      });
    }, 1000);

    return () => clearInterval(checkInterval);
  }, [reminders, alarms]);

  const triggerReminder = (reminder: Reminder) => {
    setReminders(prev => prev.map(r => 
      r.id === reminder.id ? { ...r, isCompleted: true } : r
    ));
    
    onSpeak(`Напоминание: ${reminder.text}`);
    
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('JIRO - Напоминание', {
        body: reminder.text,
        icon: '/favicon.ico'
      });
    }
  };

  const triggerAlarm = (alarm: Alarm) => {
    setActiveAlarm(alarm);
    playAlarmSound(alarm.sound);
    onSpeak(`Будильник! ${alarm.label || 'Время просыпаться!'}`);
    
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification('JIRO - Будильник', {
        body: alarm.label || 'Время просыпаться!',
        icon: '/favicon.ico'
      });
    }
  };

  const playAlarmSound = (soundId: string) => {
    const sound = ALARM_SOUNDS.find(s => s.id === soundId) || ALARM_SOUNDS[0];
    
    try {
      audioContextRef.current = new AudioContext();
      
      const playBeep = () => {
        if (!audioContextRef.current) return;
        
        const oscillator = audioContextRef.current.createOscillator();
        const gainNode = audioContextRef.current.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContextRef.current.destination);
        
        oscillator.frequency.value = sound.frequency;
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.3, audioContextRef.current.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContextRef.current.currentTime + 0.5);
        
        oscillator.start(audioContextRef.current.currentTime);
        oscillator.stop(audioContextRef.current.currentTime + 0.5);
      };
      
      playBeep();
      alarmIntervalRef.current = setInterval(playBeep, 1000);
    } catch (e) {
      console.error('Audio error:', e);
    }
  };

  const stopAlarm = () => {
    if (alarmIntervalRef.current) {
      clearInterval(alarmIntervalRef.current);
      alarmIntervalRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    setActiveAlarm(null);
  };

  const snoozeAlarm = () => {
    stopAlarm();
    onSpeak('Будильник отложен на 5 минут');
    
    // Создаём напоминание через 5 минут
    const snoozeTime = new Date();
    snoozeTime.setMinutes(snoozeTime.getMinutes() + 5);
    
    const snoozeReminder: Reminder = {
      id: `snooze_${Date.now()}`,
      text: activeAlarm?.label || 'Отложенный будильник',
      time: snoozeTime,
      isCompleted: false,
      createdAt: new Date()
    };
    
    setReminders(prev => [...prev, snoozeReminder]);
  };

  const addReminder = () => {
    if (!newReminderText || !newReminderDate || !newReminderTime) {
      onSpeak('Пожалуйста, заполните все поля');
      return;
    }
    
    const reminderTime = new Date(`${newReminderDate}T${newReminderTime}`);
    
    if (reminderTime <= new Date()) {
      onSpeak('Время напоминания должно быть в будущем');
      return;
    }
    
    const reminder: Reminder = {
      id: `reminder_${Date.now()}`,
      text: newReminderText,
      time: reminderTime,
      isCompleted: false,
      createdAt: new Date()
    };
    
    setReminders(prev => [...prev, reminder]);
    setNewReminderText('');
    setNewReminderDate('');
    setNewReminderTime('');
    setShowAddReminder(false);
    
    onSpeak(`Напоминание установлено на ${formatDateTime(reminderTime)}`);
  };

  const addAlarm = () => {
    if (!newAlarmTime) {
      onSpeak('Пожалуйста, укажите время будильника');
      return;
    }
    
    const alarm: Alarm = {
      id: `alarm_${Date.now()}`,
      time: newAlarmTime,
      label: newAlarmLabel || 'Будильник',
      isEnabled: true,
      days: newAlarmDays,
      sound: newAlarmSound,
      createdAt: new Date()
    };
    
    setAlarms(prev => [...prev, alarm]);
    setNewAlarmTime('07:00');
    setNewAlarmLabel('');
    setNewAlarmDays([]);
    setNewAlarmSound('default');
    setShowAddAlarm(false);
    
    const daysText = newAlarmDays.length > 0 
      ? newAlarmDays.map(d => DAYS[d]).join(', ')
      : 'каждый день';
    onSpeak(`Будильник установлен на ${newAlarmTime}, ${daysText}`);
  };

  const deleteReminder = (id: string) => {
    setReminders(prev => prev.filter(r => r.id !== id));
  };

  const deleteAlarm = (id: string) => {
    setAlarms(prev => prev.filter(a => a.id !== id));
  };

  const toggleAlarm = (id: string) => {
    setAlarms(prev => prev.map(a => 
      a.id === id ? { ...a, isEnabled: !a.isEnabled } : a
    ));
  };

  const toggleDay = (day: number) => {
    setNewAlarmDays(prev => 
      prev.includes(day) 
        ? prev.filter(d => d !== day)
        : [...prev, day]
    );
  };

  const formatDateTime = (date: Date) => {
    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  const formatTimeLeft = (date: Date) => {
    const diff = date.getTime() - Date.now();
    if (diff <= 0) return 'Сейчас';
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `через ${days} дн.`;
    if (hours > 0) return `через ${hours} ч.`;
    return `через ${minutes} мин.`;
  };

  // Запрос разрешения на уведомления
  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  if (!isOpen) return null;

  return (
    <>
      {/* Активный будильник */}
      {activeAlarm && (
        <div className="fixed inset-0 bg-black/90 z-[200] flex items-center justify-center">
          <div className="text-center p-8">
            <div className="w-32 h-32 mx-auto mb-6 rounded-full bg-gradient-to-r from-cyan-500 to-purple-500 flex items-center justify-center animate-pulse">
              <svg className="w-16 h-16 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
            </div>
            
            <h2 className="text-4xl font-bold text-white mb-2">{activeAlarm.time}</h2>
            <p className="text-xl text-gray-300 mb-8">{activeAlarm.label}</p>
            
            <div className="flex gap-4 justify-center">
              <button
                onClick={snoozeAlarm}
                className="px-8 py-4 bg-gray-700 hover:bg-gray-600 rounded-2xl text-white text-lg font-medium transition-colors"
              >
                +5 минут
              </button>
              <button
                onClick={stopAlarm}
                className="px-8 py-4 bg-gradient-to-r from-cyan-500 to-purple-500 rounded-2xl text-white text-lg font-medium transition-colors"
              >
                Выключить
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Основной интерфейс */}
      <div className="fixed inset-0 bg-black/95 z-[100] flex flex-col">
        {/* Заголовок */}
        <div className="p-4 border-b border-gray-800 flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Напоминания и Будильники</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-800 rounded-lg transition-colors"
          >
            <svg className="w-6 h-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Табы */}
        <div className="flex border-b border-gray-800">
          <button
            onClick={() => setActiveTab('reminders')}
            className={`flex-1 py-3 text-center font-medium transition-colors text-sm ${
              activeTab === 'reminders'
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            Напоминания ({reminders.filter(r => !r.isCompleted).length})
          </button>
          <button
            onClick={() => setActiveTab('alarms')}
            className={`flex-1 py-3 text-center font-medium transition-colors text-sm ${
              activeTab === 'alarms'
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            Будильники ({alarms.filter(a => a.isEnabled).length})
          </button>
          <button
            onClick={() => setActiveTab('timers')}
            className={`flex-1 py-3 text-center font-medium transition-colors text-sm ${
              activeTab === 'timers'
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            Таймеры ({timers.filter(t => t.isRunning).length})
          </button>
        </div>

        {/* Контент */}
        <div className="flex-1 overflow-y-auto p-4">
          {activeTab === 'reminders' && (
            <div className="space-y-3">
              {reminders.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p>Нет напоминаний</p>
                  <p className="text-sm mt-2">Скажите: "Напомни мне через 10 минут позвонить"</p>
                </div>
              ) : (
                reminders
                  .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime())
                  .map(reminder => (
                    <div
                      key={reminder.id}
                      className={`p-4 rounded-xl border ${
                        reminder.isCompleted
                          ? 'bg-gray-900/50 border-gray-800 opacity-50'
                          : 'bg-gray-900 border-gray-700'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className={`font-medium ${reminder.isCompleted ? 'line-through text-gray-500' : 'text-white'}`}>
                            {reminder.text}
                          </p>
                          <p className="text-sm text-gray-500 mt-1">
                            {formatDateTime(new Date(reminder.time))}
                            {!reminder.isCompleted && (
                              <span className="text-cyan-400 ml-2">
                                ({formatTimeLeft(new Date(reminder.time))})
                              </span>
                            )}
                          </p>
                        </div>
                        <button
                          onClick={() => deleteReminder(reminder.id)}
                          className="p-2 hover:bg-red-500/20 rounded-lg transition-colors"
                        >
                          <svg className="w-5 h-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  ))
              )}
            </div>
          )}
          
          {activeTab === 'alarms' && (
            <div className="space-y-3">
              {alarms.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                  <p>Нет будильников</p>
                  <p className="text-sm mt-2">Скажите: "Поставь будильник на 7 утра"</p>
                </div>
              ) : (
                alarms.map(alarm => (
                  <div
                    key={alarm.id}
                    className={`p-4 rounded-xl border ${
                      alarm.isEnabled
                        ? 'bg-gray-900 border-gray-700'
                        : 'bg-gray-900/50 border-gray-800 opacity-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <p className="text-3xl font-light text-white">{alarm.time}</p>
                        <p className="text-sm text-gray-400 mt-1">{alarm.label}</p>
                        {alarm.days.length > 0 && (
                          <div className="flex gap-1 mt-2">
                            {DAYS.map((day, index) => (
                              <span
                                key={day}
                                className={`text-xs px-2 py-0.5 rounded ${
                                  alarm.days.includes(index)
                                    ? 'bg-cyan-500/20 text-cyan-400'
                                    : 'bg-gray-800 text-gray-600'
                                }`}
                              >
                                {day}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => toggleAlarm(alarm.id)}
                          className={`w-12 h-6 rounded-full transition-colors ${
                            alarm.isEnabled ? 'bg-cyan-500' : 'bg-gray-700'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-full bg-white transition-transform ${
                              alarm.isEnabled ? 'translate-x-6' : 'translate-x-0.5'
                            }`}
                          />
                        </button>
                        <button
                          onClick={() => deleteAlarm(alarm.id)}
                          className="p-2 hover:bg-red-500/20 rounded-lg transition-colors"
                        >
                          <svg className="w-5 h-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
          
          {activeTab === 'timers' && (
            <div className="space-y-3">
              {timers.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <svg className="w-16 h-16 mx-auto mb-4 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p>Нет активных таймеров</p>
                  <p className="text-sm mt-2">Скажите: "Поставь таймер на 5 минут"</p>
                </div>
              ) : (
                timers.map(timer => (
                  <div
                    key={timer.id}
                    className={`p-4 rounded-xl border ${
                      timer.isRunning
                        ? 'bg-gray-900 border-cyan-500/50'
                        : 'bg-gray-900/50 border-gray-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <p className={`text-4xl font-mono ${timer.isRunning ? 'text-cyan-400' : 'text-gray-400'}`}>
                          {formatTimerDisplay(timer.remaining)}
                        </p>
                        <p className="text-sm text-gray-500 mt-1">{timer.label}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => toggleTimer(timer.id)}
                          className={`p-3 rounded-full transition-colors ${
                            timer.isRunning 
                              ? 'bg-yellow-500/20 hover:bg-yellow-500/30' 
                              : 'bg-green-500/20 hover:bg-green-500/30'
                          }`}
                        >
                          {timer.isRunning ? (
                            <svg className="w-6 h-6 text-yellow-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          ) : (
                            <svg className="w-6 h-6 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          )}
                        </button>
                        <button
                          onClick={() => resetTimer(timer.id)}
                          className="p-3 rounded-full bg-blue-500/20 hover:bg-blue-500/30 transition-colors"
                        >
                          <svg className="w-6 h-6 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                          </svg>
                        </button>
                        <button
                          onClick={() => deleteTimer(timer.id)}
                          className="p-3 rounded-full bg-red-500/20 hover:bg-red-500/30 transition-colors"
                        >
                          <svg className="w-6 h-6 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Кнопка добавления */}
        <div className="p-4 border-t border-gray-800">
          <button
            onClick={() => {
              if (activeTab === 'reminders') setShowAddReminder(true);
              else if (activeTab === 'alarms') setShowAddAlarm(true);
              else setShowAddTimer(true);
            }}
            className="w-full py-3 bg-gradient-to-r from-cyan-500 to-purple-500 rounded-xl text-white font-medium"
          >
            {activeTab === 'reminders' ? 'Добавить напоминание' : activeTab === 'alarms' ? 'Добавить будильник' : 'Добавить таймер'}
          </button>
        </div>

        {/* Модал добавления напоминания */}
        {showAddReminder && (
          <div className="fixed inset-0 bg-black/80 z-[150] flex items-center justify-center p-4">
            <div className="bg-gray-900 rounded-2xl p-6 w-full max-w-md border border-gray-700">
              <h3 className="text-xl font-bold text-white mb-4">Новое напоминание</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">О чём напомнить?</label>
                  <input
                    type="text"
                    value={newReminderText}
                    onChange={(e) => setNewReminderText(e.target.value)}
                    placeholder="Позвонить маме"
                    className="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Дата</label>
                    <input
                      type="date"
                      value={newReminderDate}
                      onChange={(e) => setNewReminderDate(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm text-gray-400 mb-1">Время</label>
                    <input
                      type="time"
                      value={newReminderTime}
                      onChange={(e) => setNewReminderTime(e.target.value)}
                      className="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
              
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowAddReminder(false)}
                  className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 rounded-xl text-white font-medium transition-colors"
                >
                  Отмена
                </button>
                <button
                  onClick={addReminder}
                  className="flex-1 py-3 bg-gradient-to-r from-cyan-500 to-purple-500 rounded-xl text-white font-medium"
                >
                  Сохранить
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Модал добавления таймера */}
        {showAddTimer && (
          <div className="fixed inset-0 bg-black/80 z-[150] flex items-center justify-center p-4">
            <div className="bg-gray-900 rounded-2xl p-6 w-full max-w-md border border-gray-700">
              <h3 className="text-xl font-bold text-white mb-4">Новый таймер</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Время</label>
                  <div className="flex items-center justify-center gap-4">
                    <div className="text-center">
                      <input
                        type="number"
                        min="0"
                        max="59"
                        value={newTimerMinutes}
                        onChange={(e) => setNewTimerMinutes(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                        className="w-20 p-4 bg-gray-800 border border-gray-700 rounded-xl text-white text-3xl text-center focus:border-cyan-500 focus:outline-none"
                      />
                      <p className="text-xs text-gray-500 mt-1">минут</p>
                    </div>
                    <span className="text-3xl text-gray-500">:</span>
                    <div className="text-center">
                      <input
                        type="number"
                        min="0"
                        max="59"
                        value={newTimerSeconds}
                        onChange={(e) => setNewTimerSeconds(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                        className="w-20 p-4 bg-gray-800 border border-gray-700 rounded-xl text-white text-3xl text-center focus:border-cyan-500 focus:outline-none"
                      />
                      <p className="text-xs text-gray-500 mt-1">секунд</p>
                    </div>
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Название (опционально)</label>
                  <input
                    type="text"
                    value={newTimerLabel}
                    onChange={(e) => setNewTimerLabel(e.target.value)}
                    placeholder="Варить яйца"
                    className="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                
                <div className="grid grid-cols-4 gap-2">
                  {[1, 3, 5, 10, 15, 20, 30, 60].map(mins => (
                    <button
                      key={mins}
                      onClick={() => { setNewTimerMinutes(mins); setNewTimerSeconds(0); }}
                      className="py-2 bg-gray-800 hover:bg-gray-700 rounded-lg text-gray-300 text-sm transition-colors"
                    >
                      {mins} мин
                    </button>
                  ))}
                </div>
              </div>
              
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowAddTimer(false)}
                  className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 rounded-xl text-white font-medium transition-colors"
                >
                  Отмена
                </button>
                <button
                  onClick={addTimer}
                  className="flex-1 py-3 bg-gradient-to-r from-cyan-500 to-purple-500 rounded-xl text-white font-medium"
                >
                  Запустить
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Модал добавления будильника */}
        {showAddAlarm && (
          <div className="fixed inset-0 bg-black/80 z-[150] flex items-center justify-center p-4">
            <div className="bg-gray-900 rounded-2xl p-6 w-full max-w-md border border-gray-700 max-h-[90vh] overflow-y-auto">
              <h3 className="text-xl font-bold text-white mb-4">Новый будильник</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Время</label>
                  <input
                    type="time"
                    value={newAlarmTime}
                    onChange={(e) => setNewAlarmTime(e.target.value)}
                    className="w-full p-4 bg-gray-800 border border-gray-700 rounded-xl text-white text-2xl text-center focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Название (опционально)</label>
                  <input
                    type="text"
                    value={newAlarmLabel}
                    onChange={(e) => setNewAlarmLabel(e.target.value)}
                    placeholder="Утренняя тренировка"
                    className="w-full p-3 bg-gray-800 border border-gray-700 rounded-xl text-white placeholder-gray-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Дни недели</label>
                  <div className="flex gap-2">
                    {DAYS.map((day, index) => (
                      <button
                        key={day}
                        onClick={() => toggleDay(index)}
                        className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                          newAlarmDays.includes(index)
                            ? 'bg-cyan-500 text-white'
                            : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                        }`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {newAlarmDays.length === 0 ? 'Один раз' : 'По выбранным дням'}
                  </p>
                </div>
                
                <div>
                  <label className="block text-sm text-gray-400 mb-2">Звук</label>
                  <div className="grid grid-cols-2 gap-2">
                    {ALARM_SOUNDS.map(sound => (
                      <button
                        key={sound.id}
                        onClick={() => setNewAlarmSound(sound.id)}
                        className={`p-3 rounded-xl text-sm font-medium transition-colors ${
                          newAlarmSound === sound.id
                            ? 'bg-cyan-500 text-white'
                            : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
                        }`}
                      >
                        {sound.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowAddAlarm(false)}
                  className="flex-1 py-3 bg-gray-800 hover:bg-gray-700 rounded-xl text-white font-medium transition-colors"
                >
                  Отмена
                </button>
                <button
                  onClick={addAlarm}
                  className="flex-1 py-3 bg-gradient-to-r from-cyan-500 to-purple-500 rounded-xl text-white font-medium"
                >
                  Сохранить
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

// Экспорт функций для использования в ChatInterface
export const parseReminderCommand = (text: string): { text: string; minutes: number } | null => {
  const lowerText = text.toLowerCase();
  
  // Паттерны: "напомни через 10 минут позвонить", "напомни мне через час купить молоко"
  const patterns = [
    /напомни?(?:\s+мне)?\s+через\s+(\d+)\s*(минут|мин|час|часов|часа|секунд|сек)/i,
    /через\s+(\d+)\s*(минут|мин|час|часов|часа)\s+напомни?/i,
    /поставь\s+напоминание\s+(?:на|через)\s+(\d+)\s*(минут|мин|час|часов|часа)/i,
  ];
  
  for (const pattern of patterns) {
    const match = lowerText.match(pattern);
    if (match) {
      let minutes = parseInt(match[1]);
      const unit = match[2].toLowerCase();
      
      if (unit.startsWith('час')) {
        minutes *= 60;
      } else if (unit.startsWith('сек')) {
        minutes = Math.ceil(minutes / 60);
      }
      
      // Извлекаем текст напоминания
      let reminderText = text
        .replace(pattern, '')
        .replace(/напомни?(?:\s+мне)?/gi, '')
        .replace(/поставь\s+напоминание/gi, '')
        .trim();
      
      if (!reminderText) {
        reminderText = 'Напоминание';
      }
      
      return { text: reminderText, minutes };
    }
  }
  
  return null;
};

export const parseAlarmCommand = (text: string): { hours: number; minutes: number; label?: string } | null => {
  const lowerText = text.toLowerCase();
  
  // Паттерны: "поставь будильник на 7:30", "разбуди меня в 6 утра"
  const patterns = [
    /(?:поставь|установи|включи)\s+будильник\s+(?:на|в)\s+(\d{1,2})(?::(\d{2}))?\s*(утра|вечера|ночи|дня)?/i,
    /(?:разбуди|буди)\s+(?:меня\s+)?(?:в|на)\s+(\d{1,2})(?::(\d{2}))?\s*(утра|вечера|ночи|дня)?/i,
    /будильник\s+(?:на|в)\s+(\d{1,2})(?::(\d{2}))?\s*(утра|вечера|ночи|дня)?/i,
  ];
  
  for (const pattern of patterns) {
    const match = lowerText.match(pattern);
    if (match) {
      let hours = parseInt(match[1]);
      const minutes = match[2] ? parseInt(match[2]) : 0;
      const period = match[3]?.toLowerCase();
      
      // Конвертация в 24-часовой формат
      if (period === 'вечера' || period === 'дня') {
        if (hours < 12) hours += 12;
      } else if (period === 'утра' && hours === 12) {
        hours = 0;
      } else if (period === 'ночи') {
        if (hours < 12) hours = hours; // 1 ночи = 1:00
      }
      
      return { hours, minutes };
    }
  }
  
  return null;
};

export const parseTimerCommand = (text: string): { minutes: number; seconds: number; label?: string } | null => {
  const lowerText = text.toLowerCase();
  
  // Паттерны: "поставь таймер на 5 минут", "таймер 10 минут", "засеки 30 секунд"
  const patterns = [
    /(?:поставь|установи|включи|запусти|засеки)\s+таймер\s+(?:на\s+)?(\d+)\s*(минут|мин|секунд|сек|час|часов|часа)/i,
    /таймер\s+(?:на\s+)?(\d+)\s*(минут|мин|секунд|сек|час|часов|часа)/i,
    /засеки\s+(\d+)\s*(минут|мин|секунд|сек)/i,
  ];
  
  for (const pattern of patterns) {
    const match = lowerText.match(pattern);
    if (match) {
      let value = parseInt(match[1]);
      const unit = match[2].toLowerCase();
      
      let minutes = 0;
      let seconds = 0;
      
      if (unit.startsWith('час')) {
        minutes = value * 60;
      } else if (unit.startsWith('мин') || unit === 'минут') {
        minutes = value;
      } else if (unit.startsWith('сек')) {
        seconds = value;
      }
      
      return { minutes, seconds };
    }
  }
  
  return null;
};

export default RemindersAlarms;
