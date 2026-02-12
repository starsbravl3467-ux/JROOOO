# JIRO AI Assistant — Сборка .exe версии

## Требования

- Node.js 18+ 
- npm или yarn

## Шаги для сборки .exe

### 1. Установите зависимости Electron

```bash
npm install electron electron-builder --save-dev
```

### 2. Добавьте скрипты в package.json

```json
{
  "main": "electron/main.js",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "electron:dev": "vite build && electron .",
    "electron:build": "vite build && electron-builder --config electron-builder.json"
  }
}
```

### 3. Соберите веб-приложение

```bash
npm run build
```

### 4. Запустите в режиме разработки Electron

```bash
npm run electron:dev
```

### 5. Соберите .exe файл

```bash
npm run electron:build
```

После сборки файлы появятся в папке `release/`:
- `JIRO-1.0.0-x64.exe` — установщик
- `JIRO-1.0.0-x64-portable.exe` — портативная версия (без установки)

## Особенности Electron версии

### Микрофон
- Electron автоматически разрешает доступ к микрофону
- Не требуется HTTPS (в отличие от браузера)

### Открытие сайтов
- При команде "Открой YouTube" — откроется браузер по умолчанию
- JIRO остаётся активным в фоне
- Работает даже если браузер закрыт

### Системные приложения
- На Windows используются URI схемы (calculator:, ms-settings:, и т.д.)
- Работает без интернета для локальных приложений

## Структура файлов

```
project/
├── electron/
│   ├── main.js        # Главный процесс Electron
│   └── preload.js     # Preload скрипт для безопасного API
├── electron-builder.json  # Конфигурация сборки
├── src/
│   ├── utils/
│   │   └── electron.ts    # Утилиты для Electron
│   └── components/
│       └── ChatInterface.tsx  # Основной интерфейс
└── dist/              # Собранное веб-приложение
```

## Иконки

Для красивой иконки приложения создайте:
- `electron/icon.ico` — для Windows (256x256 px)
- `electron/icon.icns` — для macOS
- `electron/icon.png` — для Linux (512x512 px)

## Troubleshooting

### Микрофон не работает
1. Проверьте что microphone permission установлен в main.js
2. Убедитесь что ОС разрешила доступ приложению

### Сайты не открываются
1. Проверьте что shell.openExternal вызывается
2. Откройте DevTools (Ctrl+Shift+I) и проверьте консоль

### Ошибка сборки
1. Удалите node_modules и package-lock.json
2. Запустите `npm install` заново
3. Убедитесь что Node.js версии 18+
