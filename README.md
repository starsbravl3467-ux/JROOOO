# JIRO - AI Голосовой Помощник

**JIRO** — это современный голосовой AI-помощник, созданный разработчиком **Soul**.

## Возможности

- Голосовое управление (Web Speech API)
- Открытие приложений и сайтов (200+ приложений)
- Открытие установленных игр (60+ игр)
- Поиск в Google
- AI ответы (Groq Llama 3)
- Музыкальная библиотека с загрузкой треков
- Переводчик (20+ языков)
- Будильники, напоминания, таймеры
- Отправка сообщений в WhatsApp
- Звонки и SMS
- Скриншоты
- Управление громкостью
- Построение маршрутов
- Поиск мест поблизости

## Веб-версия

```bash
# Установка зависимостей
npm install

# Запуск в режиме разработки
npm run dev

# Сборка для продакшена
npm run build
```

## Десктопная версия (.exe)

### Требования

- Node.js 18+
- npm или yarn

### Шаг 1: Установка зависимостей

```bash
npm install
```

### Шаг 2: Тестирование Electron

```bash
# Сначала соберите веб-версию
npm run build

# Запустите Electron для теста
npm run electron:preview
```

### Шаг 3: Сборка .exe

#### Windows

```bash
npm run electron:build:win
```

Готовые файлы будут в папке `release/`:
- `JIRO Assistant-1.0.0-x64.exe` — установщик
- `JIRO Assistant-1.0.0-x64-portable.exe` — портативная версия

#### macOS

```bash
npm run electron:build:mac
```

#### Linux

```bash
npm run electron:build:linux
```

### Шаг 4: Режим разработки Electron

```bash
npm run electron:dev
```

Это запустит Vite dev server и Electron одновременно с hot reload.

## Структура проекта

```
jiro-assistant/
├── electron/
│   ├── main.js        # Главный процесс Electron
│   └── preload.js     # Preload скрипт для безопасного API
├── src/
│   ├── components/
│   │   ├── ChatInterface.tsx    # Основной интерфейс
│   │   ├── MusicLibrary.tsx     # Музыкальная библиотека
│   │   ├── TranslatorMode.tsx   # Переводчик
│   │   ├── RemindersAlarms.tsx  # Напоминания и будильники
│   │   ├── SplashScreen.tsx     # Заставка
│   │   ├── Onboarding.tsx       # Туториал
│   │   ├── PrivacyPolicy.tsx    # Политика конфиденциальности
│   │   ├── Auth.tsx             # Авторизация
│   │   └── AdminPanel.tsx       # Админ-панель
│   ├── utils/
│   │   ├── security.ts          # Модуль безопасности
│   │   └── electron.ts          # Утилиты Electron
│   ├── App.tsx
│   └── main.tsx
├── package.json
├── vite.config.ts
└── README.md
```

## Особенности Electron версии

### Микрофон
Electron автоматически разрешает доступ к микрофону без дополнительных запросов.

### Открытие URL
Когда вы говорите "Открой YouTube", JIRO откроет его в вашем браузере по умолчанию (Chrome, Firefox и т.д.), даже если сам JIRO запущен как .exe приложение.

### Системные приложения
На Windows JIRO может открывать:
- Калькулятор (`calculator:`)
- Настройки (`ms-settings:`)
- Камеру (`microsoft.windows.camera:`)
- Фотографии (`ms-photos:`)
- И многое другое...

## Безопасность

- Защита от Prompt Injection (50+ паттернов)
- PBKDF2 хеширование паролей
- Rate Limiting (30 запросов/мин)
- XSS защита
- Логирование событий безопасности

## Администрирование

**Админ-аккаунт:**
- Email: `soul@jiro.admin`
- Пароль: `daraxt2012`

Админ-панель доступна через красную кнопку "ADMIN" в правом верхнем углу.

## Лицензия

© 2024 Soul. Все права защищены.

---

**JIRO — ваш персональный AI-помощник будущего!**
