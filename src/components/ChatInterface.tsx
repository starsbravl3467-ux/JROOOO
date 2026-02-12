import { useState, useEffect, useCallback, useRef } from 'react';
import MusicLibrary, { getTrackFromDB, getAllTracksFromDB, type TrackMeta } from './MusicLibrary';
import TranslatorMode from './TranslatorMode';
import RemindersAlarms, { parseReminderCommand, parseAlarmCommand } from './RemindersAlarms';
import SecurityManager, { 
  analyzeIntent, 
  sanitizeForDisplay, 
  logSecurityEvent,
  filterAIResponse,
  generateSecureSystemPrompt
} from '../utils/security';

// API Free (OpenAI-совместимый API)
const API_KEY = 'sk-p7eHAe2mnwedWxr2FjWWBNhJWysbS';
const API_URL = 'https://api.apifree.ai/v1/chat/completions';
// Список моделей для попыток (от предпочтительной к запасной)
const API_MODELS = ['openai/gpt-4o-mini', 'openai/gpt-3.5-turbo', 'openai/gpt-4o', 'openai/gpt-4.1-nano'];

// Активационные фразы для пробуждения JIRO
const WAKE_WORDS = [
  'hey jiro', 'хей джиро', 'эй джиро', 'привет джиро',
  'hi jiro', 'ok jiro', 'окей джиро', 'слушай джиро',
  'jiro', 'джиро', 'жиро', 'хей жиро', 'эй жиро'
];

// Проверка активационного слова
function detectWakeWord(text: string): boolean {
  const lowerText = text.toLowerCase().trim();
  for (const wakeWord of WAKE_WORDS) {
    if (lowerText.includes(wakeWord) || lowerText.startsWith(wakeWord)) {
      return true;
    }
  }
  // Проверяем фонетические вариации
  const variations = ['джайро', 'жайро', 'дзиро', 'гиро', 'хиро'];
  for (const variation of variations) {
    if (lowerText.includes(variation)) {
      return true;
    }
  }
  return false;
}

// Извлечение команды после активационного слова
function extractCommandAfterWakeWord(text: string): string {
  const lowerText = text.toLowerCase().trim();
  
  // Сортируем по длине (более длинные фразы сначала)
  const allWakeWords = [...WAKE_WORDS, 'джайро', 'жайро', 'дзиро', 'гиро', 'хиро']
    .sort((a, b) => b.length - a.length);
  
  for (const wakeWord of allWakeWords) {
    const index = lowerText.indexOf(wakeWord);
    if (index !== -1) {
      // Возвращаем текст после активационного слова
      const afterWakeWord = text.substring(index + wakeWord.length).trim();
      // Убираем запятые и лишние пробелы в начале
      return afterWakeWord.replace(/^[,\s]+/, '').trim();
    }
  }
  
  return text;
}

// Определение устройства
function detectDevice(): { type: string; name: string; isAndroid: boolean; isIOS: boolean; isMobile: boolean; isWindows: boolean; isMac: boolean; isLinux: boolean } {
  const ua = navigator.userAgent.toLowerCase();
  
  const isAndroid = /android/.test(ua);
  const isIOS = /iphone|ipad|ipod/.test(ua);
  const isWindows = /windows/.test(ua);
  const isMac = /macintosh|mac os/.test(ua);
  const isLinux = /linux/.test(ua) && !isAndroid;
  const isTablet = /tablet|ipad/.test(ua) || (isAndroid && !/mobile/.test(ua));
  const isMobile = /mobile|android|iphone|ipod/.test(ua) && !isTablet;
  
  if (isTablet) {
    return { type: 'tablet', name: 'Планшет', isAndroid, isIOS, isMobile: true, isWindows: false, isMac: false, isLinux: false };
  } else if (isMobile) {
    if (isAndroid) {
      return { type: 'smartphone', name: 'Android смартфон', isAndroid: true, isIOS: false, isMobile: true, isWindows: false, isMac: false, isLinux: false };
    } else if (isIOS) {
      return { type: 'smartphone', name: 'iPhone', isAndroid: false, isIOS: true, isMobile: true, isWindows: false, isMac: false, isLinux: false };
    }
    return { type: 'smartphone', name: 'Смартфон', isAndroid, isIOS, isMobile: true, isWindows: false, isMac: false, isLinux: false };
  } else {
    let name = 'Компьютер';
    if (isWindows) name = 'Windows ПК';
    else if (isMac) name = 'Mac';
    else if (isLinux) name = 'Linux ПК';
    return { type: 'desktop', name, isAndroid: false, isIOS: false, isMobile: false, isWindows, isMac, isLinux };
  }
}

// Музыкальные жанры
const MUSIC_GENRES: { [key: string]: { name: string; query: string } } = {
  'phonk': { name: 'Phonk', query: 'phonk+music+mix' },
  'фонк': { name: 'Phonk', query: 'phonk+music+mix' },
  'рок': { name: 'Rock', query: 'rock+music+mix' },
  'rock': { name: 'Rock', query: 'rock+music+mix' },
  'поп': { name: 'Pop', query: 'pop+music+2024' },
  'pop': { name: 'Pop', query: 'pop+music+2024' },
  'джаз': { name: 'Jazz', query: 'jazz+music' },
  'jazz': { name: 'Jazz', query: 'jazz+music' },
  'классика': { name: 'Classical', query: 'classical+music' },
  'хип-хоп': { name: 'Hip-Hop', query: 'hip+hop+mix' },
  'hip-hop': { name: 'Hip-Hop', query: 'hip+hop+mix' },
  'рэп': { name: 'Rap', query: 'rap+music+mix' },
  'rap': { name: 'Rap', query: 'rap+music+mix' },
  'лофи': { name: 'Lo-Fi', query: 'lofi+hip+hop+beats' },
  'lofi': { name: 'Lo-Fi', query: 'lofi+hip+hop+beats' },
  'металл': { name: 'Metal', query: 'metal+music+mix' },
  'metal': { name: 'Metal', query: 'metal+music+mix' },
  'техно': { name: 'Techno', query: 'techno+music+mix' },
  'techno': { name: 'Techno', query: 'techno+music+mix' },
  'хаус': { name: 'House', query: 'house+music+mix' },
  'house': { name: 'House', query: 'house+music+mix' },
  'дабстеп': { name: 'Dubstep', query: 'dubstep+mix' },
  'dubstep': { name: 'Dubstep', query: 'dubstep+mix' },
  'транс': { name: 'Trance', query: 'trance+music+mix' },
  'инди': { name: 'Indie', query: 'indie+music+mix' },
  'русский рэп': { name: 'Russian Rap', query: 'русский+рэп+микс' },
  'русский рок': { name: 'Russian Rock', query: 'русский+рок+микс' },
  'k-pop': { name: 'K-Pop', query: 'kpop+music+2024' },
  'кпоп': { name: 'K-Pop', query: 'kpop+music+2024' },
  'аниме': { name: 'Anime', query: 'anime+music+mix' },
  'чилл': { name: 'Chill', query: 'chill+music+mix' },
  'электронная': { name: 'Electronic', query: 'electronic+music' },
  'блюз': { name: 'Blues', query: 'blues+music' },
  'регги': { name: 'Reggae', query: 'reggae+music' },
  'кантри': { name: 'Country', query: 'country+music' },
  'ретро': { name: 'Retro', query: '80s+music+hits' },
};

// Расширенная база приложений
const APPS_DATABASE: { [key: string]: { 
  url: string; 
  androidPackage?: string;
  androidScheme?: string; 
  iosScheme?: string 
} } = {
  // Видео
  'youtube': { url: 'https://youtube.com', androidPackage: 'com.google.android.youtube', androidScheme: 'vnd.youtube://', iosScheme: 'youtube://' },
  'ютуб': { url: 'https://youtube.com', androidPackage: 'com.google.android.youtube', androidScheme: 'vnd.youtube://', iosScheme: 'youtube://' },
  'ютюб': { url: 'https://youtube.com', androidPackage: 'com.google.android.youtube', androidScheme: 'vnd.youtube://', iosScheme: 'youtube://' },
  'youtube music': { url: 'https://music.youtube.com', androidPackage: 'com.google.android.apps.youtube.music', androidScheme: 'vnd.youtube.music://', iosScheme: 'youtubemusic://' },
  'ютуб музыка': { url: 'https://music.youtube.com', androidPackage: 'com.google.android.apps.youtube.music', androidScheme: 'vnd.youtube.music://', iosScheme: 'youtubemusic://' },
  'netflix': { url: 'https://netflix.com', androidPackage: 'com.netflix.mediaclient', androidScheme: 'nflx://', iosScheme: 'nflx://' },
  'нетфликс': { url: 'https://netflix.com', androidPackage: 'com.netflix.mediaclient', androidScheme: 'nflx://', iosScheme: 'nflx://' },
  'twitch': { url: 'https://twitch.tv', androidPackage: 'tv.twitch.android.app', androidScheme: 'twitch://', iosScheme: 'twitch://' },
  'твич': { url: 'https://twitch.tv', androidPackage: 'tv.twitch.android.app', androidScheme: 'twitch://', iosScheme: 'twitch://' },
  'кинопоиск': { url: 'https://kinopoisk.ru', androidPackage: 'ru.kinopoisk', androidScheme: 'kinopoisk://', iosScheme: 'kinopoisk://' },
  
  // Социальные сети
  'вконтакте': { url: 'https://vk.com', androidPackage: 'com.vkontakte.android', androidScheme: 'vk://', iosScheme: 'vk://' },
  'вк': { url: 'https://vk.com', androidPackage: 'com.vkontakte.android', androidScheme: 'vk://', iosScheme: 'vk://' },
  'vk': { url: 'https://vk.com', androidPackage: 'com.vkontakte.android', androidScheme: 'vk://', iosScheme: 'vk://' },
  'instagram': { url: 'https://instagram.com', androidPackage: 'com.instagram.android', androidScheme: 'instagram://', iosScheme: 'instagram://' },
  'инстаграм': { url: 'https://instagram.com', androidPackage: 'com.instagram.android', androidScheme: 'instagram://', iosScheme: 'instagram://' },
  'инста': { url: 'https://instagram.com', androidPackage: 'com.instagram.android', androidScheme: 'instagram://', iosScheme: 'instagram://' },
  'tiktok': { url: 'https://tiktok.com', androidPackage: 'com.zhiliaoapp.musically', androidScheme: 'snssdk1233://', iosScheme: 'tiktok://' },
  'тикток': { url: 'https://tiktok.com', androidPackage: 'com.zhiliaoapp.musically', androidScheme: 'snssdk1233://', iosScheme: 'tiktok://' },
  'twitter': { url: 'https://twitter.com', androidPackage: 'com.twitter.android', androidScheme: 'twitter://', iosScheme: 'twitter://' },
  'твиттер': { url: 'https://twitter.com', androidPackage: 'com.twitter.android', androidScheme: 'twitter://', iosScheme: 'twitter://' },
  'x': { url: 'https://x.com', androidPackage: 'com.twitter.android', androidScheme: 'twitter://', iosScheme: 'twitter://' },
  'facebook': { url: 'https://facebook.com', androidPackage: 'com.facebook.katana', androidScheme: 'fb://', iosScheme: 'fb://' },
  'фейсбук': { url: 'https://facebook.com', androidPackage: 'com.facebook.katana', androidScheme: 'fb://', iosScheme: 'fb://' },
  'reddit': { url: 'https://reddit.com', androidPackage: 'com.reddit.frontpage', androidScheme: 'reddit://', iosScheme: 'reddit://' },
  'реддит': { url: 'https://reddit.com', androidPackage: 'com.reddit.frontpage', androidScheme: 'reddit://', iosScheme: 'reddit://' },
  'pinterest': { url: 'https://pinterest.com', androidPackage: 'com.pinterest', androidScheme: 'pinterest://', iosScheme: 'pinterest://' },
  'пинтерест': { url: 'https://pinterest.com', androidPackage: 'com.pinterest', androidScheme: 'pinterest://', iosScheme: 'pinterest://' },
  'snapchat': { url: 'https://snapchat.com', androidPackage: 'com.snapchat.android', androidScheme: 'snapchat://', iosScheme: 'snapchat://' },
  'снэпчат': { url: 'https://snapchat.com', androidPackage: 'com.snapchat.android', androidScheme: 'snapchat://', iosScheme: 'snapchat://' },
  'одноклассники': { url: 'https://ok.ru', androidPackage: 'ru.ok.android', androidScheme: 'odnoklassniki://', iosScheme: 'ok://' },
  'ок': { url: 'https://ok.ru', androidPackage: 'ru.ok.android', androidScheme: 'odnoklassniki://', iosScheme: 'ok://' },
  'linkedin': { url: 'https://linkedin.com', androidPackage: 'com.linkedin.android', androidScheme: 'linkedin://', iosScheme: 'linkedin://' },
  
  // Мессенджеры
  'telegram': { url: 'https://web.telegram.org', androidPackage: 'org.telegram.messenger', androidScheme: 'tg://', iosScheme: 'tg://' },
  'телеграм': { url: 'https://web.telegram.org', androidPackage: 'org.telegram.messenger', androidScheme: 'tg://', iosScheme: 'tg://' },
  'телега': { url: 'https://web.telegram.org', androidPackage: 'org.telegram.messenger', androidScheme: 'tg://', iosScheme: 'tg://' },
  'whatsapp': { url: 'https://web.whatsapp.com', androidPackage: 'com.whatsapp', androidScheme: 'whatsapp://', iosScheme: 'whatsapp://' },
  'ватсап': { url: 'https://web.whatsapp.com', androidPackage: 'com.whatsapp', androidScheme: 'whatsapp://', iosScheme: 'whatsapp://' },
  'вотсап': { url: 'https://web.whatsapp.com', androidPackage: 'com.whatsapp', androidScheme: 'whatsapp://', iosScheme: 'whatsapp://' },
  'viber': { url: 'https://viber.com', androidPackage: 'com.viber.voip', androidScheme: 'viber://', iosScheme: 'viber://' },
  'вайбер': { url: 'https://viber.com', androidPackage: 'com.viber.voip', androidScheme: 'viber://', iosScheme: 'viber://' },
  'discord': { url: 'https://discord.com/app', androidPackage: 'com.discord', androidScheme: 'discord://', iosScheme: 'discord://' },
  'дискорд': { url: 'https://discord.com/app', androidPackage: 'com.discord', androidScheme: 'discord://', iosScheme: 'discord://' },
  'skype': { url: 'https://web.skype.com', androidPackage: 'com.skype.raider', androidScheme: 'skype://', iosScheme: 'skype://' },
  'скайп': { url: 'https://web.skype.com', androidPackage: 'com.skype.raider', androidScheme: 'skype://', iosScheme: 'skype://' },
  'zoom': { url: 'https://zoom.us/join', androidPackage: 'us.zoom.videomeetings', androidScheme: 'zoomus://', iosScheme: 'zoomus://' },
  'зум': { url: 'https://zoom.us/join', androidPackage: 'us.zoom.videomeetings', androidScheme: 'zoomus://', iosScheme: 'zoomus://' },
  
  // Музыка
  'spotify': { url: 'https://open.spotify.com', androidPackage: 'com.spotify.music', androidScheme: 'spotify://', iosScheme: 'spotify://' },
  'спотифай': { url: 'https://open.spotify.com', androidPackage: 'com.spotify.music', androidScheme: 'spotify://', iosScheme: 'spotify://' },
  'яндекс музыка': { url: 'https://music.yandex.ru', androidPackage: 'ru.yandex.music', androidScheme: 'yandexmusic://', iosScheme: 'yandexmusic://' },
  'soundcloud': { url: 'https://soundcloud.com', androidPackage: 'com.soundcloud.android', androidScheme: 'soundcloud://', iosScheme: 'soundcloud://' },
  'apple music': { url: 'https://music.apple.com', iosScheme: 'music://' },
  
  // Покупки
  'ozon': { url: 'https://ozon.ru', androidPackage: 'ru.ozon.app.android', androidScheme: 'ozon://', iosScheme: 'ozon://' },
  'озон': { url: 'https://ozon.ru', androidPackage: 'ru.ozon.app.android', androidScheme: 'ozon://', iosScheme: 'ozon://' },
  'wildberries': { url: 'https://wildberries.ru', androidPackage: 'com.wildberries.ru', androidScheme: 'wildberries://', iosScheme: 'wildberries://' },
  'вайлдберриз': { url: 'https://wildberries.ru', androidPackage: 'com.wildberries.ru', androidScheme: 'wildberries://', iosScheme: 'wildberries://' },
  'вб': { url: 'https://wildberries.ru', androidPackage: 'com.wildberries.ru', androidScheme: 'wildberries://', iosScheme: 'wildberries://' },
  'aliexpress': { url: 'https://aliexpress.ru', androidPackage: 'com.alibaba.aliexpresshd', androidScheme: 'aliexpress://', iosScheme: 'aliexpress://' },
  'алиэкспресс': { url: 'https://aliexpress.ru', androidPackage: 'com.alibaba.aliexpresshd', androidScheme: 'aliexpress://', iosScheme: 'aliexpress://' },
  'amazon': { url: 'https://amazon.com', androidPackage: 'com.amazon.mShop.android.shopping', androidScheme: 'amazon://', iosScheme: 'amazon://' },
  'авито': { url: 'https://avito.ru', androidPackage: 'com.avito.android', androidScheme: 'avito://', iosScheme: 'avito://' },
  'avito': { url: 'https://avito.ru', androidPackage: 'com.avito.android', androidScheme: 'avito://', iosScheme: 'avito://' },
  
  // Банки
  'сбербанк': { url: 'https://online.sberbank.ru', androidPackage: 'ru.sberbankmobile', androidScheme: 'sberbankretail://' },
  'сбер': { url: 'https://online.sberbank.ru', androidPackage: 'ru.sberbankmobile', androidScheme: 'sberbankretail://' },
  'тинькофф': { url: 'https://tinkoff.ru', androidPackage: 'com.idamob.tinkoff.android', androidScheme: 'tinkoff://' },
  'альфа банк': { url: 'https://alfabank.ru', androidPackage: 'ru.alfabank.mobile.android', androidScheme: 'alfabank://' },
  
  // Такси и еда
  'яндекс такси': { url: 'https://taxi.yandex.ru', androidPackage: 'ru.yandex.taxi', androidScheme: 'yandextaxi://' },
  'uber': { url: 'https://uber.com', androidPackage: 'com.ubercab', androidScheme: 'uber://' },
  'яндекс еда': { url: 'https://eda.yandex.ru', androidPackage: 'ru.foodfox.courier', androidScheme: 'yandexeda://' },
  'delivery club': { url: 'https://delivery-club.ru', androidPackage: 'com.deliveryclub', androidScheme: 'deliveryclub://' },
  
  // Продуктивность
  'google': { url: 'https://google.com' },
  'гугл': { url: 'https://google.com' },
  'gmail': { url: 'https://mail.google.com', androidPackage: 'com.google.android.gm', androidScheme: 'googlegmail://', iosScheme: 'googlegmail://' },
  'почта': { url: 'https://mail.google.com', androidPackage: 'com.google.android.gm', androidScheme: 'googlegmail://', iosScheme: 'googlegmail://' },
  'карты': { url: 'https://maps.google.com', androidPackage: 'com.google.android.apps.maps', androidScheme: 'geo://', iosScheme: 'comgooglemaps://' },
  'google maps': { url: 'https://maps.google.com', androidPackage: 'com.google.android.apps.maps', androidScheme: 'geo://', iosScheme: 'comgooglemaps://' },
  'яндекс карты': { url: 'https://yandex.ru/maps', androidPackage: 'ru.yandex.yandexmaps', androidScheme: 'yandexmaps://', iosScheme: 'yandexmaps://' },
  'google drive': { url: 'https://drive.google.com', androidPackage: 'com.google.android.apps.docs', androidScheme: 'googledrive://', iosScheme: 'googledrive://' },
  'гугл диск': { url: 'https://drive.google.com', androidPackage: 'com.google.android.apps.docs', androidScheme: 'googledrive://', iosScheme: 'googledrive://' },
  'яндекс': { url: 'https://ya.ru', androidPackage: 'ru.yandex.searchplugin' },
  'яндекс браузер': { url: 'https://ya.ru', androidPackage: 'com.yandex.browser', androidScheme: 'yandexbrowser://', iosScheme: 'yandexbrowser://' },
  'notion': { url: 'https://notion.so', androidPackage: 'notion.id', androidScheme: 'notion://', iosScheme: 'notion://' },
  'ноушен': { url: 'https://notion.so', androidPackage: 'notion.id', androidScheme: 'notion://', iosScheme: 'notion://' },
  'trello': { url: 'https://trello.com', androidPackage: 'com.trello', androidScheme: 'trello://', iosScheme: 'trello://' },
  'figma': { url: 'https://figma.com' },
  'фигма': { url: 'https://figma.com' },
  'github': { url: 'https://github.com' },
  'гитхаб': { url: 'https://github.com' },
  'slack': { url: 'https://slack.com', androidPackage: 'com.Slack', androidScheme: 'slack://', iosScheme: 'slack://' },
  'dropbox': { url: 'https://dropbox.com', androidPackage: 'com.dropbox.android', androidScheme: 'dbapi-1://', iosScheme: 'dbapi-1://' },
  'google calendar': { url: 'https://calendar.google.com', androidPackage: 'com.google.android.calendar', androidScheme: 'googlecalendar://' },
  'календарь': { url: 'https://calendar.google.com', androidPackage: 'com.google.android.calendar', androidScheme: 'googlecalendar://' },
  'google keep': { url: 'https://keep.google.com', androidPackage: 'com.google.android.keep', androidScheme: 'com.google.android.keep://' },
  'заметки': { url: 'https://keep.google.com', androidPackage: 'com.google.android.keep', androidScheme: 'com.google.android.keep://' },
  
  // Другое
  'новости': { url: 'https://news.google.com' },
  'хабр': { url: 'https://habr.com' },
  'пикабу': { url: 'https://pikabu.ru' },
  'steam': { url: 'https://store.steampowered.com', androidScheme: 'steam://', iosScheme: 'steam://' },
  'стим': { url: 'https://store.steampowered.com', androidScheme: 'steam://', iosScheme: 'steam://' },
  'погода': { url: 'https://weather.com' },
  'переводчик': { url: 'https://translate.google.com', androidPackage: 'com.google.android.apps.translate' },
  'калькулятор': { url: 'https://www.google.com/search?q=calculator', androidPackage: 'com.android.calculator2' },
  'википедия': { url: 'https://ru.wikipedia.org' },
  'wikipedia': { url: 'https://en.wikipedia.org' },
  'chatgpt': { url: 'https://chat.openai.com' },
  'чатгпт': { url: 'https://chat.openai.com' },
  
  // === УЗБЕКСКИЕ САЙТЫ И ПРИЛОЖЕНИЯ ===
  
  // Маркетплейсы и покупки
  'uzum': { url: 'https://uzum.uz', androidPackage: 'uz.uzum.market', androidScheme: 'uzum://' },
  'узум': { url: 'https://uzum.uz', androidPackage: 'uz.uzum.market', androidScheme: 'uzum://' },
  'olx': { url: 'https://olx.uz', androidPackage: 'com.olx.pk', androidScheme: 'olx://' },
  'олх': { url: 'https://olx.uz', androidPackage: 'com.olx.pk', androidScheme: 'olx://' },
  'sello': { url: 'https://sello.uz', androidPackage: 'uz.sello.app' },
  'селло': { url: 'https://sello.uz', androidPackage: 'uz.sello.app' },
  'asaxiy': { url: 'https://asaxiy.uz', androidPackage: 'uz.asaxiy.app' },
  'асаксий': { url: 'https://asaxiy.uz', androidPackage: 'uz.asaxiy.app' },
  'mediapark': { url: 'https://mediapark.uz', androidPackage: 'uz.mediapark.app' },
  'медиапарк': { url: 'https://mediapark.uz', androidPackage: 'uz.mediapark.app' },
  'texnomart': { url: 'https://texnomart.uz', androidPackage: 'uz.texnomart.app' },
  'техномарт': { url: 'https://texnomart.uz', androidPackage: 'uz.texnomart.app' },
  'makro': { url: 'https://makro.uz', androidPackage: 'uz.makro.app' },
  'макро': { url: 'https://makro.uz', androidPackage: 'uz.makro.app' },
  'korzinka': { url: 'https://korzinka.uz', androidPackage: 'uz.korzinka.app' },
  'корзинка': { url: 'https://korzinka.uz', androidPackage: 'uz.korzinka.app' },
  'arzon': { url: 'https://arzon.uz' },
  'арзон': { url: 'https://arzon.uz' },
  
  // Платежные системы
  'payme': { url: 'https://payme.uz', androidPackage: 'uz.payme.app', androidScheme: 'payme://' },
  'пайме': { url: 'https://payme.uz', androidPackage: 'uz.payme.app', androidScheme: 'payme://' },
  'click': { url: 'https://click.uz', androidPackage: 'air.com.ssdsoftware.clickuz', androidScheme: 'click://' },
  'клик': { url: 'https://click.uz', androidPackage: 'air.com.ssdsoftware.clickuz', androidScheme: 'click://' },
  'uzcard': { url: 'https://uzcard.uz', androidPackage: 'uz.uzcard.humo' },
  'узкард': { url: 'https://uzcard.uz', androidPackage: 'uz.uzcard.humo' },
  'humo': { url: 'https://humocard.uz', androidPackage: 'uz.humo.card' },
  'хумо': { url: 'https://humocard.uz', androidPackage: 'uz.humo.card' },
  'apelsin': { url: 'https://apelsin.uz', androidPackage: 'com.kapitalbank.android' },
  'апельсин': { url: 'https://apelsin.uz', androidPackage: 'com.kapitalbank.android' },
  
  // Банки Узбекистана
  'kapitalbank': { url: 'https://kapitalbank.uz', androidPackage: 'com.kapitalbank.android' },
  'капиталбанк': { url: 'https://kapitalbank.uz', androidPackage: 'com.kapitalbank.android' },
  'ipoteka bank': { url: 'https://ipotekabank.uz', androidPackage: 'uz.ipotekabank.mobile' },
  'ипотека банк': { url: 'https://ipotekabank.uz', androidPackage: 'uz.ipotekabank.mobile' },
  'asaka bank': { url: 'https://asakabank.uz', androidPackage: 'uz.asakabank.mobile' },
  'асака банк': { url: 'https://asakabank.uz', androidPackage: 'uz.asakabank.mobile' },
  'nbu': { url: 'https://nbu.uz' },
  'infinbank': { url: 'https://infinbank.com', androidPackage: 'uz.infinbank.app' },
  'инфинбанк': { url: 'https://infinbank.com', androidPackage: 'uz.infinbank.app' },
  'tenge bank': { url: 'https://tengebank.uz', androidPackage: 'uz.tengebank.mobile' },
  'тенге банк': { url: 'https://tengebank.uz', androidPackage: 'uz.tengebank.mobile' },
  
  // Такси и доставка
  'mytaxi': { url: 'https://mytaxi.uz', androidPackage: 'uz.mytaxi.passenger', androidScheme: 'mytaxi://' },
  'май такси': { url: 'https://mytaxi.uz', androidPackage: 'uz.mytaxi.passenger', androidScheme: 'mytaxi://' },
  'yandex go': { url: 'https://taxi.yandex.uz', androidPackage: 'ru.yandex.taxi', androidScheme: 'yandextaxi://' },
  'яндекс го': { url: 'https://taxi.yandex.uz', androidPackage: 'ru.yandex.taxi', androidScheme: 'yandextaxi://' },
  'express24': { url: 'https://express24.uz', androidPackage: 'uz.express24.app', androidScheme: 'express24://' },
  'экспресс24': { url: 'https://express24.uz', androidPackage: 'uz.express24.app', androidScheme: 'express24://' },
  'evos': { url: 'https://evos.uz', androidPackage: 'uz.evos.app' },
  'эвос': { url: 'https://evos.uz', androidPackage: 'uz.evos.app' },
  'maxway': { url: 'https://maxway.uz', androidPackage: 'uz.maxway.app' },
  'максвей': { url: 'https://maxway.uz', androidPackage: 'uz.maxway.app' },
  'oqtepa lavash': { url: 'https://oqtepalavash.uz', androidPackage: 'uz.oqtepalavash.app' },
  'октепа лаваш': { url: 'https://oqtepalavash.uz', androidPackage: 'uz.oqtepalavash.app' },
  'bellissimo': { url: 'https://bellissimo.uz', androidPackage: 'uz.bellissimo.app' },
  'белиссимо': { url: 'https://bellissimo.uz', androidPackage: 'uz.bellissimo.app' },
  
  // Новости Узбекистана
  'kun.uz': { url: 'https://kun.uz' },
  'кун уз': { url: 'https://kun.uz' },
  'gazeta.uz': { url: 'https://gazeta.uz' },
  'газета уз': { url: 'https://gazeta.uz' },
  'daryo': { url: 'https://daryo.uz' },
  'дарё': { url: 'https://daryo.uz' },
  'zamin': { url: 'https://zamin.uz' },
  'замин': { url: 'https://zamin.uz' },
  'qalampir': { url: 'https://qalampir.uz' },
  'калампир': { url: 'https://qalampir.uz' },
  'uznews': { url: 'https://uznews.uz' },
  'узньюс': { url: 'https://uznews.uz' },
  'podrobno': { url: 'https://podrobno.uz' },
  'подробно': { url: 'https://podrobno.uz' },
  'anhor': { url: 'https://anhor.uz' },
  'анхор': { url: 'https://anhor.uz' },
  
  // Спорт Узбекистана
  'championat.asia': { url: 'https://championat.asia' },
  'чемпионат азия': { url: 'https://championat.asia' },
  'sports.uz': { url: 'https://sports.uz' },
  'спортс уз': { url: 'https://sports.uz' },
  'ufl': { url: 'https://ufl.uz' },
  'уфл': { url: 'https://ufl.uz' },
  
  // Работа и услуги
  'hh.uz': { url: 'https://hh.uz' },
  'headhunter uz': { url: 'https://hh.uz' },
  'work.uz': { url: 'https://work.uz' },
  'ворк уз': { url: 'https://work.uz' },
  'ish.uz': { url: 'https://ish.uz' },
  'иш уз': { url: 'https://ish.uz' },
  'humans': { url: 'https://humans.uz' },
  'хуманс': { url: 'https://humans.uz' },
  
  // Образование
  'ziyonet': { url: 'https://ziyonet.uz' },
  'зиёнет': { url: 'https://ziyonet.uz' },
  'hemis': { url: 'https://hemis.uz' },
  'хемис': { url: 'https://hemis.uz' },
  
  // Телекоммуникации
  'beeline uz': { url: 'https://beeline.uz', androidPackage: 'uz.beeline.app' },
  'билайн уз': { url: 'https://beeline.uz', androidPackage: 'uz.beeline.app' },
  'ucell': { url: 'https://ucell.uz', androidPackage: 'uz.ucell.app' },
  'юсел': { url: 'https://ucell.uz', androidPackage: 'uz.ucell.app' },
  'mobiuz': { url: 'https://mobiuz.uz', androidPackage: 'uz.mobiuz.app' },
  'мобиуз': { url: 'https://mobiuz.uz', androidPackage: 'uz.mobiuz.app' },
  'uztelecom': { url: 'https://uztelecom.uz' },
  'узтелеком': { url: 'https://uztelecom.uz' },
  'uzmobile': { url: 'https://uzmobile.uz', androidPackage: 'uz.uzmobile.app' },
  'узмобайл': { url: 'https://uzmobile.uz', androidPackage: 'uz.uzmobile.app' },
  
  // Путешествия
  'uzbekistan airways': { url: 'https://uzairways.com', androidPackage: 'com.uzairways.app' },
  'узбекистан хаво йуллари': { url: 'https://uzairways.com', androidPackage: 'com.uzairways.app' },
  'aviasales uz': { url: 'https://aviasales.uz' },
  'авиасейлс уз': { url: 'https://aviasales.uz' },
  'booking uz': { url: 'https://booking.com/uzbekistan' },
  
  // Госуслуги
  'my.gov.uz': { url: 'https://my.gov.uz', androidPackage: 'uz.egov.mygovuz' },
  'госуслуги уз': { url: 'https://my.gov.uz', androidPackage: 'uz.egov.mygovuz' },
  'soliq': { url: 'https://soliq.uz', androidPackage: 'uz.soliq.app' },
  'солик': { url: 'https://soliq.uz', androidPackage: 'uz.soliq.app' },
  'egov': { url: 'https://e-gov.uz' },
  ' егов': { url: 'https://e-gov.uz' },
  
  // Развлечения
  'kinoteatr.uz': { url: 'https://kinoteatr.uz' },
  'кинотеатр уз': { url: 'https://kinoteatr.uz' },
  'afisha.uz': { url: 'https://afisha.uz' },
  'афиша уз': { url: 'https://afisha.uz' },
  
  // === АНИМЕ САЙТЫ ===
  
  // Русскоязычные стриминг платформы
  'jut.su': { url: 'https://jut.su' },
  'jutsu': { url: 'https://jut.su' },
  'джутсу': { url: 'https://jut.su' },
  'jutsunet': { url: 'https://jut.su' },
  'jut su': { url: 'https://jut.su' },
  'animego': { url: 'https://animego.org' },
  'анимего': { url: 'https://animego.org' },
  'anime go': { url: 'https://animego.org' },
  'shikimori': { url: 'https://shikimori.one' },
  'шикимори': { url: 'https://shikimori.one' },
  'шики': { url: 'https://shikimori.one' },
  'yummyanime': { url: 'https://yummyanime.tv' },
  'ямианиме': { url: 'https://yummyanime.tv' },
  'ями аниме': { url: 'https://yummyanime.tv' },
  'anilibria': { url: 'https://anilibria.tv' },
  'анилибрия': { url: 'https://anilibria.tv' },
  'animevost': { url: 'https://animevost.org' },
  'анимевост': { url: 'https://animevost.org' },
  'аниме вост': { url: 'https://animevost.org' },
  'sovetromantica': { url: 'https://sovetromantica.com' },
  'советроматника': { url: 'https://sovetromantica.com' },
  'совет романтика': { url: 'https://sovetromantica.com' },
  'animestars': { url: 'https://animestars.org' },
  'аниместарс': { url: 'https://animestars.org' },
  'аниме старс': { url: 'https://animestars.org' },
  'findanime': { url: 'https://findanime.net' },
  'файнданиме': { url: 'https://findanime.net' },
  'animetube': { url: 'https://animetube.ru' },
  'аниметуб': { url: 'https://animetube.ru' },
  'animelayer': { url: 'https://animelayer.ru' },
  'анимелейер': { url: 'https://animelayer.ru' },
  'animerise': { url: 'https://animerise.org' },
  'анимерайс': { url: 'https://animerise.org' },
  'animefire': { url: 'https://animefire.net' },
  'анимефайр': { url: 'https://animefire.net' },
  'animejoy': { url: 'https://animejoy.ru' },
  'анимеджой': { url: 'https://animejoy.ru' },
  'smotret-anime': { url: 'https://smotret-anime.com' },
  'смотреть аниме': { url: 'https://smotret-anime.com' },
  'animebest': { url: 'https://animebest.org' },
  'анимебест': { url: 'https://animebest.org' },
  'animeflash': { url: 'https://animeflash.org' },
  'анимефлеш': { url: 'https://animeflash.org' },
  'animepik': { url: 'https://animepik.org' },
  'анимепик': { url: 'https://animepik.org' },
  'animekun': { url: 'https://animekun.ru' },
  'анимекун': { url: 'https://animekun.ru' },
  'animerus': { url: 'https://animerus.ru' },
  'анимерус': { url: 'https://animerus.ru' },
  'animelib': { url: 'https://animelib.me' },
  'анимелиб': { url: 'https://animelib.me' },
  'animania': { url: 'https://animania.online' },
  'анимания': { url: 'https://animania.online' },
  'anifilm': { url: 'https://anifilm.net' },
  'анифильм': { url: 'https://anifilm.net' },
  'dream-anime': { url: 'https://dream-anime.org' },
  'дрим аниме': { url: 'https://dream-anime.org' },
  'anime-media': { url: 'https://anime-media.org' },
  'аниме медиа': { url: 'https://anime-media.org' },
  'anitube': { url: 'https://anitube.site' },
  'анитюб': { url: 'https://anitube.site' },
  'animespirit': { url: 'https://animespirit.tv' },
  'анимеспирит': { url: 'https://animespirit.tv' },
  'animelend': { url: 'https://animelend.org' },
  'анимеленд': { url: 'https://animelend.org' },
  'animevideo': { url: 'https://animevideo.tv' },
  'анимевидео': { url: 'https://animevideo.tv' },
  'anidub': { url: 'https://anidub.life' },
  'анидаб': { url: 'https://anidub.life' },
  'aniseria': { url: 'https://aniseria.ru' },
  'анисерия': { url: 'https://aniseria.ru' },
  
  // Международные платформы
  'crunchyroll': { url: 'https://crunchyroll.com', androidPackage: 'com.crunchyroll.crunchyroid', androidScheme: 'crunchyroll://', iosScheme: 'crunchyroll://' },
  'кранчиролл': { url: 'https://crunchyroll.com', androidPackage: 'com.crunchyroll.crunchyroid', androidScheme: 'crunchyroll://', iosScheme: 'crunchyroll://' },
  'funimation': { url: 'https://funimation.com', androidPackage: 'com.funimation.funimation_n', androidScheme: 'funimation://' },
  'фунимейшн': { url: 'https://funimation.com', androidPackage: 'com.funimation.funimation_n', androidScheme: 'funimation://' },
  'myanimelist': { url: 'https://myanimelist.net' },
  'mal': { url: 'https://myanimelist.net' },
  'мал': { url: 'https://myanimelist.net' },
  'anilist': { url: 'https://anilist.co' },
  'анилист': { url: 'https://anilist.co' },
  '9anime': { url: 'https://9anime.to' },
  'найнаниме': { url: 'https://9anime.to' },
  'gogoanime': { url: 'https://gogoanime.film' },
  'гогоаниме': { url: 'https://gogoanime.film' },
  'animelab': { url: 'https://animelab.com' },
  'анимелаб': { url: 'https://animelab.com' },
  'kissanime': { url: 'https://kissanime.com.ru' },
  'киссаниме': { url: 'https://kissanime.com.ru' },
  'animeheaven': { url: 'https://animeheaven.ru' },
  'анимехевен': { url: 'https://animeheaven.ru' },
  'animedao': { url: 'https://animedao.to' },
  'анимедао': { url: 'https://animedao.to' },
  'animeultima': { url: 'https://animeultima.to' },
  'анимеультима': { url: 'https://animeultima.to' },
  'aniwatch': { url: 'https://aniwatch.to' },
  'анивотч': { url: 'https://aniwatch.to' },
  'zoro': { url: 'https://zoro.to' },
  'зоро': { url: 'https://zoro.to' },
  'animepahe': { url: 'https://animepahe.ru' },
  'анимепахе': { url: 'https://animepahe.ru' },
  'animetake': { url: 'https://animetake.tv' },
  'анимейтек': { url: 'https://animetake.tv' },
  'animekisa': { url: 'https://animekisa.tv' },
  'анимекиса': { url: 'https://animekisa.tv' },
  'anime-planet': { url: 'https://anime-planet.com' },
  'аниме планет': { url: 'https://anime-planet.com' },
  'aniwave': { url: 'https://aniwave.to' },
  'анивейв': { url: 'https://aniwave.to' },
  'hianime': { url: 'https://hianime.to' },
  'хайаниме': { url: 'https://hianime.to' },
  'wakanim': { url: 'https://wakanim.tv' },
  'ваканим': { url: 'https://wakanim.tv' },
  'hidive': { url: 'https://hidive.com' },
  'хайдайв': { url: 'https://hidive.com' },
  'vrv': { url: 'https://vrv.co' },
  'врв': { url: 'https://vrv.co' },
  'animeflv': { url: 'https://animeflv.net' },
  'анимефлв': { url: 'https://animeflv.net' },
  'animeonsen': { url: 'https://animeonsen.xyz' },
  'анимеонсен': { url: 'https://animeonsen.xyz' },
  'animefenix': { url: 'https://animefenix.com' },
  'анимефеникс': { url: 'https://animefenix.com' },
  'animesuge': { url: 'https://animesuge.to' },
  'анимесуге': { url: 'https://animesuge.to' },
  'animixplay': { url: 'https://animixplay.to' },
  'анимиксплей': { url: 'https://animixplay.to' },
  'kayoanime': { url: 'https://kayoanime.com' },
  'каёаниме': { url: 'https://kayoanime.com' },
  'animedao2': { url: 'https://animedao2.com' },
  'animeowl': { url: 'https://animeowl.net' },
  'анимеовл': { url: 'https://animeowl.net' },
  'animesaturn': { url: 'https://animesaturn.cc' },
  'анимесатурн': { url: 'https://animesaturn.cc' },
  'animeworld': { url: 'https://animeworld.so' },
  'анимеворлд': { url: 'https://animeworld.so' },
  'animeblix': { url: 'https://animeblix.com' },
  'анимебликс': { url: 'https://animeblix.com' },
  'luciferdonghua': { url: 'https://luciferdonghua.in' },
  'donghua': { url: 'https://luciferdonghua.in' },
  'дунхуа': { url: 'https://luciferdonghua.in' },
  
  // Манга сайты
  'mangadex': { url: 'https://mangadex.org' },
  'мангадекс': { url: 'https://mangadex.org' },
  'mangalib': { url: 'https://mangalib.me' },
  'мангалиб': { url: 'https://mangalib.me' },
  'readmanga': { url: 'https://readmanga.live' },
  'реадманга': { url: 'https://readmanga.live' },
  'читать манга': { url: 'https://readmanga.live' },
  'mintmanga': { url: 'https://mintmanga.live' },
  'минтманга': { url: 'https://mintmanga.live' },
  'mangareader': { url: 'https://mangareader.to' },
  'мангаридер': { url: 'https://mangareader.to' },
  'mangafox': { url: 'https://mangafox.me' },
  'мангафокс': { url: 'https://mangafox.me' },
  'mangahere': { url: 'https://mangahere.cc' },
  'мангахир': { url: 'https://mangahere.cc' },
  'mangakakalot': { url: 'https://mangakakalot.com' },
  'мангакакалот': { url: 'https://mangakakalot.com' },
  'mangapark': { url: 'https://mangapark.net' },
  'мангапарк': { url: 'https://mangapark.net' },
  'mangaplus': { url: 'https://mangaplus.shueisha.co.jp' },
  'мангаплюс': { url: 'https://mangaplus.shueisha.co.jp' },
  'manganelo': { url: 'https://manganelo.com' },
  'манганело': { url: 'https://manganelo.com' },
  'mangasee': { url: 'https://mangasee123.com' },
  'мангаси': { url: 'https://mangasee123.com' },
  'mangabuddy': { url: 'https://mangabuddy.com' },
  'мангабадди': { url: 'https://mangabuddy.com' },
  'mangaclash': { url: 'https://mangaclash.com' },
  'мангаклеш': { url: 'https://mangaclash.com' },
  'mangafreak': { url: 'https://mangafreak.net' },
  'мангафрик': { url: 'https://mangafreak.net' },
  'mangairo': { url: 'https://mangairo.com' },
  'мангаиро': { url: 'https://mangairo.com' },
  'mangakomi': { url: 'https://mangakomi.io' },
  'мангакоми': { url: 'https://mangakomi.io' },
  'mangaowl': { url: 'https://mangaowl.net' },
  'мангаовл': { url: 'https://mangaowl.net' },
  'mangapill': { url: 'https://mangapill.com' },
  'мангапилл': { url: 'https://mangapill.com' },
  'mangastream': { url: 'https://mangastream.cc' },
  'мангастрим': { url: 'https://mangastream.cc' },
  'mangatown': { url: 'https://mangatown.com' },
  'мангатаун': { url: 'https://mangatown.com' },
  'remanga': { url: 'https://remanga.org' },
  'ременга': { url: 'https://remanga.org' },
  'comix': { url: 'https://comix-online.ru' },
  'комикс': { url: 'https://comix-online.ru' },
  
  // Ранобэ и новеллы
  'ranobelib': { url: 'https://ranobelib.me' },
  'ранобелиб': { url: 'https://ranobelib.me' },
  'ranobe': { url: 'https://ranobe.me' },
  'ранобе': { url: 'https://ranobe.me' },
  'novelupdates': { url: 'https://novelupdates.com' },
  'новелапдейтс': { url: 'https://novelupdates.com' },
  'lightnovel': { url: 'https://lightnovel.me' },
  'лайтновел': { url: 'https://lightnovel.me' },
  
  // Дорамы
  'doramatv': { url: 'https://dorama.live' },
  'дораматв': { url: 'https://dorama.live' },
  'дорама': { url: 'https://dorama.live' },
  'doramacool': { url: 'https://doramacool.co' },
  'дорамакул': { url: 'https://doramacool.co' },
  'viki': { url: 'https://viki.com' },
  'вики': { url: 'https://viki.com' },
  'rakuten viki': { url: 'https://viki.com' },
  'kissasian': { url: 'https://kissasian.li' },
  'киссазиан': { url: 'https://kissasian.li' },
  'dramacool': { url: 'https://dramacool.ch' },
  'драмакул': { url: 'https://dramacool.ch' },
  'asianwiki': { url: 'https://asianwiki.com' },
  'азианвики': { url: 'https://asianwiki.com' },
  'mydramalist': { url: 'https://mydramalist.com' },
  'майдрамалист': { url: 'https://mydramalist.com' },
  
  // Аниме базы данных и сообщества
  'anidb': { url: 'https://anidb.net' },
  'анидб': { url: 'https://anidb.net' },
  'kitsu': { url: 'https://kitsu.io' },
  'кицу': { url: 'https://kitsu.io' },
  'anime-news': { url: 'https://animenewsnetwork.com' },
  'аниме ньюс': { url: 'https://animenewsnetwork.com' },
  'otakumode': { url: 'https://otakumode.com' },
  'отакумод': { url: 'https://otakumode.com' },
  'zerochan': { url: 'https://zerochan.net' },
  'зерочан': { url: 'https://zerochan.net' },
  'danbooru': { url: 'https://danbooru.donmai.us' },
  'данбуру': { url: 'https://danbooru.donmai.us' },
  'pixiv': { url: 'https://pixiv.net' },
  'пиксив': { url: 'https://pixiv.net' },
  'deviantart': { url: 'https://deviantart.com' },
  'девиантарт': { url: 'https://deviantart.com' },
};

// Windows системные приложения (URI Schemes)
const WINDOWS_SYSTEM_APPS: { [key: string]: string } = {
  // Калькулятор
  'калькулятор': 'calculator:',
  'calculator': 'calculator:',
  'calc': 'calculator:',
  
  // Настройки
  'настройки': 'ms-settings:',
  'settings': 'ms-settings:',
  'параметры': 'ms-settings:',
  
  // Настройки экрана
  'яркость': 'ms-settings:display',
  'дисплей': 'ms-settings:display',
  'экран': 'ms-settings:display',
  
  // Bluetooth
  'bluetooth': 'ms-settings:bluetooth',
  'блютуз': 'ms-settings:bluetooth',
  
  // Wi-Fi
  'wifi': 'ms-settings:network-wifi',
  'вай-фай': 'ms-settings:network-wifi',
  'вайфай': 'ms-settings:network-wifi',
  'интернет': 'ms-settings:network-wifi',
  
  // Звук
  'звук': 'ms-settings:sound',
  'громкость': 'ms-settings:sound',
  'аудио': 'ms-settings:sound',
  
  // Батарея
  'батарея': 'ms-settings:batterysaver',
  'аккумулятор': 'ms-settings:batterysaver',
  'заряд': 'ms-settings:batterysaver',
  
  // Память
  'память': 'ms-settings:storagesense',
  'хранилище': 'ms-settings:storagesense',
  'диск': 'ms-settings:storagesense',
  
  // Часы и будильник
  'будильник': 'ms-clock:',
  'alarm': 'ms-clock:',
  'часы': 'ms-clock:',
  'clock': 'ms-clock:',
  'таймер': 'ms-clock:',
  
  // Камера
  'камера': 'microsoft.windows.camera:',
  'camera': 'microsoft.windows.camera:',
  
  // Фотографии
  'фотографии': 'ms-photos:',
  'photos': 'ms-photos:',
  'галерея': 'ms-photos:',
  'gallery': 'ms-photos:',
  
  // Карты
  'карты': 'bingmaps:',
  'maps': 'bingmaps:',
  
  // Погода
  'погода': 'msnweather:',
  'weather': 'msnweather:',
  
  // Почта
  'почта': 'mailto:',
  'mail': 'mailto:',
  'email': 'mailto:',
  
  // Microsoft Store
  'магазин': 'ms-windows-store:',
  'store': 'ms-windows-store:',
  'microsoft store': 'ms-windows-store:',
  'магазин приложений': 'ms-windows-store:',
  
  // Музыка
  'музыка': 'mswindowsmusic:',
  'groove': 'mswindowsmusic:',
  
  // Видео
  'видео': 'mswindowsvideo:',
  'фильмы': 'mswindowsvideo:',
  
  // Ножницы / Скриншот
  'ножницы': 'ms-screenclip:',
  'snipping': 'ms-screenclip:',
  
  // OneNote
  'onenote': 'onenote:',
  'заметки': 'onenote:',
  'notes': 'onenote:',
  
  // Paint
  'paint': 'ms-paint:',
  'рисование': 'ms-paint:',
  
  // Xbox
  'xbox': 'xbox:',
  'иксбокс': 'xbox:',
  
  // Skype
  'skype': 'skype:',
  'скайп': 'skype:',
  
  // Teams
  'teams': 'msteams:',
  'тимс': 'msteams:',
  'microsoft teams': 'msteams:',
  
  // Outlook
  'outlook': 'outlookmail:',
  'аутлук': 'outlookmail:',
  
  // VS Code
  'vscode': 'vscode:',
  'vs code': 'vscode:',
  'visual studio code': 'vscode:',
  
  // Spotify
  'spotify': 'spotify:',
  'спотифай': 'spotify:',
  
  // Discord
  'discord': 'discord:',
  'дискорд': 'discord:',
  
  // Telegram
  'telegram': 'tg:',
  'телеграм': 'tg:',
  'телега': 'tg:',
  
  // WhatsApp
  'whatsapp': 'whatsapp:',
  'ватсап': 'whatsapp:',
  
  // Zoom
  'zoom': 'zoommtg:',
  'зум': 'zoommtg:',
  
  // Steam
  'steam': 'steam:',
  'стим': 'steam:',
  
  // Slack
  'slack': 'slack:',
  'слак': 'slack:',
  
  // Notion
  'notion': 'notion:',
  'ноушен': 'notion:',
  
  // Figma
  'figma': 'figma:',
  'фигма': 'figma:',
  
  // Obsidian
  'obsidian': 'obsidian:',
  'обсидиан': 'obsidian:',
};

// База данных игр
const GAMES_DATABASE: { [key: string]: { 
  url: string; 
  androidPackage?: string;
  androidScheme?: string; 
  iosScheme?: string;
  searchQuery: string;
} } = {
  // Популярные мобильные игры
  'pubg': { url: 'https://www.pubgmobile.com', androidPackage: 'com.tencent.ig', iosScheme: 'pubgmobile://', searchQuery: 'pubg mobile' },
  'пабг': { url: 'https://www.pubgmobile.com', androidPackage: 'com.tencent.ig', iosScheme: 'pubgmobile://', searchQuery: 'pubg mobile' },
  'pubg mobile': { url: 'https://www.pubgmobile.com', androidPackage: 'com.tencent.ig', iosScheme: 'pubgmobile://', searchQuery: 'pubg mobile' },
  
  'free fire': { url: 'https://ff.garena.com', androidPackage: 'com.dts.freefireth', iosScheme: 'freefire://', searchQuery: 'free fire' },
  'фри фаер': { url: 'https://ff.garena.com', androidPackage: 'com.dts.freefireth', iosScheme: 'freefire://', searchQuery: 'free fire' },
  'фф': { url: 'https://ff.garena.com', androidPackage: 'com.dts.freefireth', iosScheme: 'freefire://', searchQuery: 'free fire' },
  
  'call of duty': { url: 'https://www.callofduty.com/mobile', androidPackage: 'com.activision.callofduty.shooter', iosScheme: 'callofdutymobile://', searchQuery: 'call of duty mobile' },
  'cod mobile': { url: 'https://www.callofduty.com/mobile', androidPackage: 'com.activision.callofduty.shooter', iosScheme: 'callofdutymobile://', searchQuery: 'call of duty mobile' },
  'кол оф дьюти': { url: 'https://www.callofduty.com/mobile', androidPackage: 'com.activision.callofduty.shooter', iosScheme: 'callofdutymobile://', searchQuery: 'call of duty mobile' },
  
  'fortnite': { url: 'https://www.fortnite.com', androidPackage: 'com.epicgames.fortnite', searchQuery: 'fortnite' },
  'фортнайт': { url: 'https://www.fortnite.com', androidPackage: 'com.epicgames.fortnite', searchQuery: 'fortnite' },
  
  'minecraft': { url: 'https://www.minecraft.net', androidPackage: 'com.mojang.minecraftpe', iosScheme: 'minecraft://', searchQuery: 'minecraft' },
  'майнкрафт': { url: 'https://www.minecraft.net', androidPackage: 'com.mojang.minecraftpe', iosScheme: 'minecraft://', searchQuery: 'minecraft' },
  
  'roblox': { url: 'https://www.roblox.com', androidPackage: 'com.roblox.client', iosScheme: 'roblox://', searchQuery: 'roblox' },
  'роблокс': { url: 'https://www.roblox.com', androidPackage: 'com.roblox.client', iosScheme: 'roblox://', searchQuery: 'roblox' },
  
  'among us': { url: 'https://www.innersloth.com/games/among-us/', androidPackage: 'com.innersloth.spacemafia', iosScheme: 'amongus://', searchQuery: 'among us' },
  'амонг ас': { url: 'https://www.innersloth.com/games/among-us/', androidPackage: 'com.innersloth.spacemafia', iosScheme: 'amongus://', searchQuery: 'among us' },
  
  'clash royale': { url: 'https://clashroyale.com', androidPackage: 'com.supercell.clashroyale', iosScheme: 'clashroyale://', searchQuery: 'clash royale' },
  'клеш рояль': { url: 'https://clashroyale.com', androidPackage: 'com.supercell.clashroyale', iosScheme: 'clashroyale://', searchQuery: 'clash royale' },
  
  'clash of clans': { url: 'https://clashofclans.com', androidPackage: 'com.supercell.clashofclans', iosScheme: 'clashofclans://', searchQuery: 'clash of clans' },
  'клеш оф кланс': { url: 'https://clashofclans.com', androidPackage: 'com.supercell.clashofclans', iosScheme: 'clashofclans://', searchQuery: 'clash of clans' },
  'кок': { url: 'https://clashofclans.com', androidPackage: 'com.supercell.clashofclans', iosScheme: 'clashofclans://', searchQuery: 'clash of clans' },
  
  'brawl stars': { url: 'https://brawlstars.com', androidPackage: 'com.supercell.brawlstars', iosScheme: 'brawlstars://', searchQuery: 'brawl stars' },
  'бравл старс': { url: 'https://brawlstars.com', androidPackage: 'com.supercell.brawlstars', iosScheme: 'brawlstars://', searchQuery: 'brawl stars' },
  
  'genshin impact': { url: 'https://genshin.hoyoverse.com', androidPackage: 'com.miHoYo.GenshinImpact', iosScheme: 'genshinimpact://', searchQuery: 'genshin impact' },
  'геншин': { url: 'https://genshin.hoyoverse.com', androidPackage: 'com.miHoYo.GenshinImpact', iosScheme: 'genshinimpact://', searchQuery: 'genshin impact' },
  'геншин импакт': { url: 'https://genshin.hoyoverse.com', androidPackage: 'com.miHoYo.GenshinImpact', iosScheme: 'genshinimpact://', searchQuery: 'genshin impact' },
  
  'mobile legends': { url: 'https://m.mobilelegends.com', androidPackage: 'com.mobile.legends', iosScheme: 'mobilelegends://', searchQuery: 'mobile legends' },
  'мобайл легендс': { url: 'https://m.mobilelegends.com', androidPackage: 'com.mobile.legends', iosScheme: 'mobilelegends://', searchQuery: 'mobile legends' },
  'млбб': { url: 'https://m.mobilelegends.com', androidPackage: 'com.mobile.legends', iosScheme: 'mobilelegends://', searchQuery: 'mobile legends' },
  
  'standoff 2': { url: 'https://standoff2.com', androidPackage: 'com.axlebolt.standoff2', iosScheme: 'standoff2://', searchQuery: 'standoff 2' },
  'стандофф': { url: 'https://standoff2.com', androidPackage: 'com.axlebolt.standoff2', iosScheme: 'standoff2://', searchQuery: 'standoff 2' },
  'стендофф': { url: 'https://standoff2.com', androidPackage: 'com.axlebolt.standoff2', iosScheme: 'standoff2://', searchQuery: 'standoff 2' },
  
  'asphalt 9': { url: 'https://asphalt9.com', androidPackage: 'com.gameloft.android.ANMP.GloftA9HM', iosScheme: 'asphalt9://', searchQuery: 'asphalt 9' },
  'асфальт 9': { url: 'https://asphalt9.com', androidPackage: 'com.gameloft.android.ANMP.GloftA9HM', iosScheme: 'asphalt9://', searchQuery: 'asphalt 9' },
  
  'subway surfers': { url: 'https://pfrankp.github.io/pfrankp-games/subway-surfers/index.html', androidPackage: 'com.kiloo.subwaysurf', iosScheme: 'subwaysurfers://', searchQuery: 'subway surfers' },
  'сабвей серф': { url: 'https://pfrankp.github.io/pfrankp-games/subway-surfers/index.html', androidPackage: 'com.kiloo.subwaysurf', iosScheme: 'subwaysurfers://', searchQuery: 'subway surfers' },
  
  'candy crush': { url: 'https://www.king.com/game/candycrush', androidPackage: 'com.king.candycrushsaga', iosScheme: 'candycrush://', searchQuery: 'candy crush' },
  'кенди краш': { url: 'https://www.king.com/game/candycrush', androidPackage: 'com.king.candycrushsaga', iosScheme: 'candycrush://', searchQuery: 'candy crush' },
  
  'temple run': { url: 'https://imangistudios.com/temple-run/', androidPackage: 'com.imangi.templerun2', iosScheme: 'templerun://', searchQuery: 'temple run' },
  'темпл ран': { url: 'https://imangistudios.com/temple-run/', androidPackage: 'com.imangi.templerun2', iosScheme: 'templerun://', searchQuery: 'temple run' },
  
  'angry birds': { url: 'https://www.angrybirds.com', androidPackage: 'com.rovio.angrybirds', iosScheme: 'angrybirds://', searchQuery: 'angry birds' },
  'энгри бердс': { url: 'https://www.angrybirds.com', androidPackage: 'com.rovio.angrybirds', iosScheme: 'angrybirds://', searchQuery: 'angry birds' },
  
  'plants vs zombies': { url: 'https://www.ea.com/games/plants-vs-zombies', androidPackage: 'com.ea.game.pvzfree_row', iosScheme: 'pvz://', searchQuery: 'plants vs zombies' },
  'растения против зомби': { url: 'https://www.ea.com/games/plants-vs-zombies', androidPackage: 'com.ea.game.pvzfree_row', iosScheme: 'pvz://', searchQuery: 'plants vs zombies' },
  
  'fruit ninja': { url: 'https://fruitninja.com', androidPackage: 'com.halfbrick.fruitninjafree', iosScheme: 'fruitninja://', searchQuery: 'fruit ninja' },
  'фрут ниндзя': { url: 'https://fruitninja.com', androidPackage: 'com.halfbrick.fruitninjafree', iosScheme: 'fruitninja://', searchQuery: 'fruit ninja' },
  
  'talking tom': { url: 'https://outfit7.com/apps/my-talking-tom/', androidPackage: 'com.outfit7.mytalkingtomfree', iosScheme: 'talkingtom://', searchQuery: 'my talking tom' },
  'говорящий том': { url: 'https://outfit7.com/apps/my-talking-tom/', androidPackage: 'com.outfit7.mytalkingtomfree', iosScheme: 'talkingtom://', searchQuery: 'my talking tom' },
  
  'hill climb racing': { url: 'https://fingersoft.com/games/hill-climb-racing/', androidPackage: 'com.fingersoft.hillclimb', iosScheme: 'hillclimbracing://', searchQuery: 'hill climb racing' },
  'хилл клайм': { url: 'https://fingersoft.com/games/hill-climb-racing/', androidPackage: 'com.fingersoft.hillclimb', iosScheme: 'hillclimbracing://', searchQuery: 'hill climb racing' },
  
  'shadow fight': { url: 'https://shadowfight.com', androidPackage: 'com.nekki.shadowfight', iosScheme: 'shadowfight://', searchQuery: 'shadow fight' },
  'шадоу файт': { url: 'https://shadowfight.com', androidPackage: 'com.nekki.shadowfight', iosScheme: 'shadowfight://', searchQuery: 'shadow fight' },
  
  'fifa mobile': { url: 'https://www.ea.com/games/fifa/fifa-mobile', androidPackage: 'com.ea.gp.fifamobile', iosScheme: 'fifamobile://', searchQuery: 'fifa mobile' },
  'фифа мобайл': { url: 'https://www.ea.com/games/fifa/fifa-mobile', androidPackage: 'com.ea.gp.fifamobile', iosScheme: 'fifamobile://', searchQuery: 'fifa mobile' },
  
  'world of tanks': { url: 'https://worldoftanks.com', androidPackage: 'net.wargaming.wot.blitz', iosScheme: 'wotblitz://', searchQuery: 'world of tanks blitz' },
  'ворлд оф танкс': { url: 'https://worldoftanks.com', androidPackage: 'net.wargaming.wot.blitz', iosScheme: 'wotblitz://', searchQuery: 'world of tanks blitz' },
  'вот блиц': { url: 'https://worldoftanks.com', androidPackage: 'net.wargaming.wot.blitz', iosScheme: 'wotblitz://', searchQuery: 'world of tanks blitz' },
  
  'ludo king': { url: 'https://www.ludoking.com', androidPackage: 'com.ludo.king', iosScheme: 'ludoking://', searchQuery: 'ludo king' },
  'лудо кинг': { url: 'https://www.ludoking.com', androidPackage: 'com.ludo.king', iosScheme: 'ludoking://', searchQuery: 'ludo king' },
  
  'pokemon go': { url: 'https://pokemongolive.com', androidPackage: 'com.nianticlabs.pokemongo', iosScheme: 'pokemongo://', searchQuery: 'pokemon go' },
  'покемон го': { url: 'https://pokemongolive.com', androidPackage: 'com.nianticlabs.pokemongo', iosScheme: 'pokemongo://', searchQuery: 'pokemon go' },
  
  'hearthstone': { url: 'https://hearthstone.blizzard.com', androidPackage: 'com.blizzard.wtcg.hearthstone', iosScheme: 'hearthstone://', searchQuery: 'hearthstone' },
  'хартстоун': { url: 'https://hearthstone.blizzard.com', androidPackage: 'com.blizzard.wtcg.hearthstone', iosScheme: 'hearthstone://', searchQuery: 'hearthstone' },
  
  'arena of valor': { url: 'https://www.arenaofvalor.com', androidPackage: 'com.garena.game.kgvn', iosScheme: 'aov://', searchQuery: 'arena of valor' },
  'арена оф валор': { url: 'https://www.arenaofvalor.com', androidPackage: 'com.garena.game.kgvn', iosScheme: 'aov://', searchQuery: 'arena of valor' },
  
  'mortal kombat': { url: 'https://www.mortalkombat.com', androidPackage: 'com.wb.goog.mkx', iosScheme: 'mortalkombat://', searchQuery: 'mortal kombat mobile' },
  'мортал комбат': { url: 'https://www.mortalkombat.com', androidPackage: 'com.wb.goog.mkx', iosScheme: 'mortalkombat://', searchQuery: 'mortal kombat mobile' },
  'мк': { url: 'https://www.mortalkombat.com', androidPackage: 'com.wb.goog.mkx', iosScheme: 'mortalkombat://', searchQuery: 'mortal kombat mobile' },
  
  'injustice': { url: 'https://www.injustice.com', androidPackage: 'com.wb.goog.injustice.brawler2017', iosScheme: 'injustice://', searchQuery: 'injustice 2 mobile' },
  'инджастис': { url: 'https://www.injustice.com', androidPackage: 'com.wb.goog.injustice.brawler2017', iosScheme: 'injustice://', searchQuery: 'injustice 2 mobile' },
  
  'league of legends': { url: 'https://wildrift.leagueoflegends.com', androidPackage: 'com.riotgames.league.wildrift', iosScheme: 'wildrift://', searchQuery: 'league of legends wild rift' },
  'лига легенд': { url: 'https://wildrift.leagueoflegends.com', androidPackage: 'com.riotgames.league.wildrift', iosScheme: 'wildrift://', searchQuery: 'league of legends wild rift' },
  'лол': { url: 'https://wildrift.leagueoflegends.com', androidPackage: 'com.riotgames.league.wildrift', iosScheme: 'wildrift://', searchQuery: 'league of legends wild rift' },
  'вайлд рифт': { url: 'https://wildrift.leagueoflegends.com', androidPackage: 'com.riotgames.league.wildrift', iosScheme: 'wildrift://', searchQuery: 'league of legends wild rift' },
  
  'valorant': { url: 'https://playvalorant.com', searchQuery: 'valorant' },
  'валорант': { url: 'https://playvalorant.com', searchQuery: 'valorant' },
  
  'dota 2': { url: 'https://www.dota2.com', searchQuery: 'dota 2' },
  'дота': { url: 'https://www.dota2.com', searchQuery: 'dota 2' },
  
  'cs go': { url: 'https://www.counter-strike.net', searchQuery: 'counter strike 2' },
  'кс го': { url: 'https://www.counter-strike.net', searchQuery: 'counter strike 2' },
  'counter strike': { url: 'https://www.counter-strike.net', searchQuery: 'counter strike 2' },
  'контра': { url: 'https://www.counter-strike.net', searchQuery: 'counter strike 2' },
  
  'gta': { url: 'https://www.rockstargames.com/gta-v', androidPackage: 'com.rockstargames.gtasa', searchQuery: 'gta san andreas' },
  'гта': { url: 'https://www.rockstargames.com/gta-v', androidPackage: 'com.rockstargames.gtasa', searchQuery: 'gta san andreas' },
  
  'need for speed': { url: 'https://www.ea.com/games/need-for-speed', androidPackage: 'com.ea.game.nfs14_row', searchQuery: 'need for speed no limits' },
  'нфс': { url: 'https://www.ea.com/games/need-for-speed', androidPackage: 'com.ea.game.nfs14_row', searchQuery: 'need for speed no limits' },
  'нид фор спид': { url: 'https://www.ea.com/games/need-for-speed', androidPackage: 'com.ea.game.nfs14_row', searchQuery: 'need for speed no limits' },
  
  '8 ball pool': { url: 'https://www.miniclip.com/games/8-ball-pool-multiplayer/en/', androidPackage: 'com.miniclip.eightballpool', iosScheme: '8ballpool://', searchQuery: '8 ball pool' },
  'бильярд': { url: 'https://www.miniclip.com/games/8-ball-pool-multiplayer/en/', androidPackage: 'com.miniclip.eightballpool', iosScheme: '8ballpool://', searchQuery: '8 ball pool' },
  
  'chess': { url: 'https://www.chess.com', androidPackage: 'com.chess', iosScheme: 'chess://', searchQuery: 'chess' },
  'шахматы': { url: 'https://www.chess.com', androidPackage: 'com.chess', iosScheme: 'chess://', searchQuery: 'chess' },
  
  'sudoku': { url: 'https://www.websudoku.com', androidPackage: 'com.easybrain.sudoku.android', searchQuery: 'sudoku' },
  'судоку': { url: 'https://www.websudoku.com', androidPackage: 'com.easybrain.sudoku.android', searchQuery: 'sudoku' },
  
  'crossword': { url: 'https://www.nytimes.com/crosswords', searchQuery: 'crossword puzzle' },
  'кроссворд': { url: 'https://www.nytimes.com/crosswords', searchQuery: 'crossword puzzle' },
  
  'solitaire': { url: 'https://www.solitr.com', androidPackage: 'com.mobilityware.solitaire', searchQuery: 'solitaire' },
  'солитер': { url: 'https://www.solitr.com', androidPackage: 'com.mobilityware.solitaire', searchQuery: 'solitaire' },
  'пасьянс': { url: 'https://www.solitr.com', androidPackage: 'com.mobilityware.solitaire', searchQuery: 'solitaire' },
  
  'tetris': { url: 'https://tetris.com/play-tetris', androidPackage: 'com.n3twork.tetris', searchQuery: 'tetris' },
  'тетрис': { url: 'https://tetris.com/play-tetris', androidPackage: 'com.n3twork.tetris', searchQuery: 'tetris' },
  
  'pac man': { url: 'https://www.pacman.com', androidPackage: 'com.bandainamcoent.pacman', searchQuery: 'pac man' },
  'пакман': { url: 'https://www.pacman.com', androidPackage: 'com.bandainamcoent.pacman', searchQuery: 'pac man' },
  
  'snake': { url: 'https://playsnake.org', searchQuery: 'snake game' },
  'змейка': { url: 'https://playsnake.org', searchQuery: 'snake game' },
  
  'flappy bird': { url: 'https://flappybird.io', searchQuery: 'flappy bird' },
  'флеппи берд': { url: 'https://flappybird.io', searchQuery: 'flappy bird' },
  
  '2048': { url: 'https://play2048.co', androidPackage: 'com.gabrielecirulli.app2048', searchQuery: '2048' },
  
  'clash mini': { url: 'https://clashmini.com', androidPackage: 'com.supercell.clashmini', searchQuery: 'clash mini' },
  'клеш мини': { url: 'https://clashmini.com', androidPackage: 'com.supercell.clashmini', searchQuery: 'clash mini' },
  
  'clash quest': { url: 'https://clashquest.com', androidPackage: 'com.supercell.clashquest', searchQuery: 'clash quest' },
  'клеш квест': { url: 'https://clashquest.com', androidPackage: 'com.supercell.clashquest', searchQuery: 'clash quest' },
  
  'hay day': { url: 'https://hayday.com', androidPackage: 'com.supercell.hayday', iosScheme: 'hayday://', searchQuery: 'hay day' },
  'хей дей': { url: 'https://hayday.com', androidPackage: 'com.supercell.hayday', iosScheme: 'hayday://', searchQuery: 'hay day' },
  
  'boom beach': { url: 'https://boombeach.com', androidPackage: 'com.supercell.boombeach', iosScheme: 'boombeach://', searchQuery: 'boom beach' },
  'бум бич': { url: 'https://boombeach.com', androidPackage: 'com.supercell.boombeach', iosScheme: 'boombeach://', searchQuery: 'boom beach' },
};

// macOS системные приложения (URI Schemes)
const MACOS_SYSTEM_APPS: { [key: string]: string } = {
  // Калькулятор
  'калькулятор': 'x-apple.systempreferences:com.apple.Calculator',
  'calculator': 'x-apple.systempreferences:com.apple.Calculator',
  
  // Настройки
  'настройки': 'x-apple.systempreferences:',
  'settings': 'x-apple.systempreferences:',
  'параметры': 'x-apple.systempreferences:',
  
  // FaceTime
  'facetime': 'facetime:',
  'фейстайм': 'facetime:',
  
  // iMessage
  'imessage': 'imessage:',
  'сообщения': 'imessage:',
  'messages': 'imessage:',
  
  // Apple Music
  'музыка': 'music:',
  'music': 'music:',
  'apple music': 'music:',
  
  // Почта
  'почта': 'mailto:',
  'mail': 'mailto:',
  
  // Заметки
  'заметки': 'mobilenotes:',
  'notes': 'mobilenotes:',
  
  // Напоминания
  'напоминания': 'x-apple-reminderkit:',
  'reminders': 'x-apple-reminderkit:',
  
  // Календарь
  'календарь': 'calshow:',
  'calendar': 'calshow:',
  
  // App Store
  'app store': 'macappstore:',
  'магазин': 'macappstore:',
  'магазин приложений': 'macappstore:',
  
  // Фото
  'фотографии': 'photos-redirect:',
  'photos': 'photos-redirect:',
  'галерея': 'photos-redirect:',
  
  // Карты
  'карты': 'maps:',
  'maps': 'maps:',
  
  // Spotify
  'spotify': 'spotify:',
  'спотифай': 'spotify:',
  
  // Discord
  'discord': 'discord:',
  'дискорд': 'discord:',
  
  // Telegram
  'telegram': 'tg:',
  'телеграм': 'tg:',
  
  // Slack
  'slack': 'slack:',
  
  // Zoom
  'zoom': 'zoommtg:',
  'зум': 'zoommtg:',
  
  // VS Code
  'vscode': 'vscode:',
  'vs code': 'vscode:',
  
  // Figma
  'figma': 'figma:',
  'фигма': 'figma:',
  
  // Notion
  'notion': 'notion:',
  'ноушен': 'notion:',
  
  // Obsidian
  'obsidian': 'obsidian:',
  
  // Steam
  'steam': 'steam:',
  'стим': 'steam:',
};

// Android системные приложения (Intent Actions)
const ANDROID_SYSTEM_APPS: { [key: string]: string } = {
  // Камера
  'камера': 'intent:#Intent;action=android.media.action.STILL_IMAGE_CAMERA;end',
  'camera': 'intent:#Intent;action=android.media.action.STILL_IMAGE_CAMERA;end',
  'фото': 'intent:#Intent;action=android.media.action.STILL_IMAGE_CAMERA;end',
  'фотоаппарат': 'intent:#Intent;action=android.media.action.STILL_IMAGE_CAMERA;end',
  
  // Настройки
  'настройки': 'intent:#Intent;action=android.settings.SETTINGS;end',
  'settings': 'intent:#Intent;action=android.settings.SETTINGS;end',
  'параметры': 'intent:#Intent;action=android.settings.SETTINGS;end',
  
  // Калькулятор - разные варианты для разных производителей
  'калькулятор': 'intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;component=com.android.calculator2/.Calculator;end',
  'calculator': 'intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;component=com.android.calculator2/.Calculator;end',
  'калькулятор samsung': 'intent:#Intent;package=com.sec.android.app.popupcalculator;end',
  'калькулятор xiaomi': 'intent:#Intent;package=com.miui.calculator;end',
  'калькулятор huawei': 'intent:#Intent;package=com.huawei.calculator;end',
  
  // Часы и будильник
  'будильник': 'intent:#Intent;action=android.intent.action.SET_ALARM;end',
  'alarm': 'intent:#Intent;action=android.intent.action.SET_ALARM;end',
  'часы': 'intent:#Intent;action=android.intent.action.SHOW_ALARMS;end',
  'clock': 'intent:#Intent;action=android.intent.action.SHOW_ALARMS;end',
  'таймер': 'intent:#Intent;action=android.intent.action.SET_TIMER;end',
  
  // Галерея
  'галерея': 'intent:#Intent;action=android.intent.action.VIEW;type=image/*;end',
  'gallery': 'intent:#Intent;action=android.intent.action.VIEW;type=image/*;end',
  'фотографии': 'intent:#Intent;action=android.intent.action.VIEW;type=image/*;end',
  'photos': 'intent:#Intent;package=com.google.android.apps.photos;end',
  'google фото': 'intent:#Intent;package=com.google.android.apps.photos;end',
  
  // Телефон
  'телефон': 'intent:#Intent;action=android.intent.action.DIAL;end',
  'phone': 'intent:#Intent;action=android.intent.action.DIAL;end',
  'звонки': 'intent:#Intent;action=android.intent.action.DIAL;end',
  'позвонить': 'intent:#Intent;action=android.intent.action.DIAL;end',
  'набор номера': 'intent:#Intent;action=android.intent.action.DIAL;end',
  
  // SMS
  'сообщения': 'intent:#Intent;action=android.intent.action.VIEW;package=com.google.android.apps.messaging;end',
  'смс': 'intent:#Intent;action=android.intent.action.SENDTO;scheme=smsto;end',
  'sms': 'intent:#Intent;action=android.intent.action.SENDTO;scheme=smsto;end',
  'messages': 'intent:#Intent;action=android.intent.action.VIEW;package=com.google.android.apps.messaging;end',
  
  // Контакты
  'контакты': 'intent:#Intent;action=android.intent.action.VIEW;type=vnd.android.cursor.dir/contact;end',
  'contacts': 'intent:#Intent;action=android.intent.action.VIEW;type=vnd.android.cursor.dir/contact;end',
  
  // Файловый менеджер
  'файлы': 'intent:#Intent;action=android.intent.action.VIEW;package=com.google.android.documentsui;end',
  'files': 'intent:#Intent;action=android.intent.action.VIEW;package=com.google.android.documentsui;end',
  'файловый менеджер': 'intent:#Intent;action=android.intent.action.VIEW;package=com.google.android.documentsui;end',
  
  // Системные настройки
  'bluetooth': 'intent:#Intent;action=android.settings.BLUETOOTH_SETTINGS;end',
  'блютуз': 'intent:#Intent;action=android.settings.BLUETOOTH_SETTINGS;end',
  'wifi': 'intent:#Intent;action=android.settings.WIFI_SETTINGS;end',
  'вай-фай': 'intent:#Intent;action=android.settings.WIFI_SETTINGS;end',
  'вайфай': 'intent:#Intent;action=android.settings.WIFI_SETTINGS;end',
  'интернет': 'intent:#Intent;action=android.settings.WIFI_SETTINGS;end',
  'яркость': 'intent:#Intent;action=android.settings.DISPLAY_SETTINGS;end',
  'дисплей': 'intent:#Intent;action=android.settings.DISPLAY_SETTINGS;end',
  'экран': 'intent:#Intent;action=android.settings.DISPLAY_SETTINGS;end',
  'звук': 'intent:#Intent;action=android.settings.SOUND_SETTINGS;end',
  'громкость': 'intent:#Intent;action=android.settings.SOUND_SETTINGS;end',
  'батарея': 'intent:#Intent;action=android.settings.BATTERY_SAVER_SETTINGS;end',
  'аккумулятор': 'intent:#Intent;action=android.settings.BATTERY_SAVER_SETTINGS;end',
  'память': 'intent:#Intent;action=android.settings.INTERNAL_STORAGE_SETTINGS;end',
  'хранилище': 'intent:#Intent;action=android.settings.INTERNAL_STORAGE_SETTINGS;end',
  'местоположение': 'intent:#Intent;action=android.settings.LOCATION_SOURCE_SETTINGS;end',
  'геолокация': 'intent:#Intent;action=android.settings.LOCATION_SOURCE_SETTINGS;end',
  'gps': 'intent:#Intent;action=android.settings.LOCATION_SOURCE_SETTINGS;end',
  
  // Заметки
  'заметки': 'intent:#Intent;package=com.google.android.keep;end',
  'notes': 'intent:#Intent;package=com.google.android.keep;end',
  'google keep': 'intent:#Intent;package=com.google.android.keep;end',
  
  // Календарь
  'календарь': 'intent:#Intent;package=com.google.android.calendar;end',
  'calendar': 'intent:#Intent;package=com.google.android.calendar;end',
  
  // Play Store
  'play store': 'intent:#Intent;package=com.android.vending;end',
  'плей маркет': 'intent:#Intent;package=com.android.vending;end',
  'магазин приложений': 'intent:#Intent;package=com.android.vending;end',
  'google play': 'intent:#Intent;package=com.android.vending;end',
};

interface ChatInterfaceProps {
  userName?: string;
}

export default function ChatInterface({ userName }: ChatInterfaceProps) {
  const [isListening, setIsListening] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [status, setStatus] = useState('Нажмите на микрофон');
  const [transcript, setTranscript] = useState('');
  const [volume, setVolume] = useState(0);
  const [device, setDevice] = useState(detectDevice());
  const [jiroVolume, setJiroVolume] = useState(70); // Громкость JIRO 0-100
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  
  // Режим переводчика
  const [isTranslatorMode, setIsTranslatorMode] = useState(false);
  const [translatorSourceLang, setTranslatorSourceLang] = useState('ru');
  const [translatorTargetLang, setTranslatorTargetLang] = useState('en');
  const [showTranslatorSettings, setShowTranslatorSettings] = useState(false);
  const [showAdvancedTranslator, setShowAdvancedTranslator] = useState(false);
  
  // Музыкальная библиотека
  const [showMusicLibrary, setShowMusicLibrary] = useState(false);
  const [musicTracks, setMusicTracks] = useState<TrackMeta[]>([]);
  const [currentTrack, setCurrentTrack] = useState<TrackMeta | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioPlayerRef = useRef<HTMLAudioElement>(null);
  
  // Напоминания и будильники
  const [showRemindersAlarms, setShowRemindersAlarms] = useState(false);
  
  // Активные таймеры для отображения
  const [activeTimers, setActiveTimers] = useState<Array<{id: string; label: string; remaining: number}>>([]);
  
  // Цвет сферы: 'idle' | 'listening' | 'thinking' | 'safe' | 'danger' | 'speaking'
  const [sphereColor, setSphereColor] = useState<string>('idle');
  
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);
  const useWhisperRef = useRef(false);

  // Определение устройства при загрузке
  useEffect(() => {
    setDevice(detectDevice());
  }, []);

  // Загрузка сохранённой музыки из IndexedDB
  useEffect(() => {
    const loadTracks = async () => {
      try {
        const dbTracks = await getAllTracksFromDB();
        const metas: TrackMeta[] = dbTracks.map(t => ({
          id: t.id,
          name: t.name,
          artist: t.artist,
          genre: t.genre,
          duration: t.duration
        }));
        setMusicTracks(metas);
      } catch (e) {
        console.error('Failed to load tracks:', e);
      }
    };
    loadTracks();
  }, []);

  // Отслеживание активных таймеров
  useEffect(() => {
    const updateTimers = () => {
      try {
        const timers = JSON.parse(localStorage.getItem('jiro_timers') || '[]');
        const running = timers.filter((t: { isRunning: boolean; remaining: number }) => t.isRunning && t.remaining > 0);
        setActiveTimers(running.map((t: { id: string; label: string; remaining: number }) => ({
          id: t.id,
          label: t.label,
          remaining: t.remaining
        })));
      } catch {
        setActiveTimers([]);
      }
    };
    
    updateTimers();
    const interval = setInterval(updateTimers, 1000);
    return () => clearInterval(interval);
  }, []);

  // Воспроизведение/пауза
  useEffect(() => {
    if (audioPlayerRef.current) {
      if (isPlaying) {
        audioPlayerRef.current.play().catch(console.error);
      } else {
        audioPlayerRef.current.pause();
      }
    }
  }, [isPlaying]);

  // Флаг для отслеживания когда JIRO говорит
  const isSpeakingRef = useRef(false);
  
  // Синтез речи с учётом громкости
  // НЕ останавливает микрофон - просто говорит поверх
  // Микрофон игнорирует записи когда isSpeakingRef.current = true
  const speak = useCallback((text: string) => {
    if (!text || jiroVolume === 0) return;
    
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      isSpeakingRef.current = true;
      setSphereColor('speaking');
      
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'ru-RU';
      utterance.rate = 1;
      utterance.volume = jiroVolume / 100;
      
      utterance.onend = () => {
        isSpeakingRef.current = false;
        setSphereColor('idle');
      };
      
      utterance.onerror = () => {
        isSpeakingRef.current = false;
        setSphereColor('idle');
      };
      
      window.speechSynthesis.speak(utterance);
    }
  }, [jiroVolume]);

  // Функция изменения громкости
  const changeVolume = useCallback((delta: number) => {
    setJiroVolume(prev => {
      const newVol = Math.max(0, Math.min(100, prev + delta));
      // Применяем к аудио плееру
      if (audioPlayerRef.current) {
        audioPlayerRef.current.volume = newVol / 100;
      }
      return newVol;
    });
  }, []);

  // Установка конкретной громкости
  const setVolumeLevel = useCallback((level: number) => {
    const newVol = Math.max(0, Math.min(100, level));
    setJiroVolume(newVol);
    if (audioPlayerRef.current) {
      audioPlayerRef.current.volume = newVol / 100;
    }
  }, []);

  // Открытие настроек звука системы
  const openSystemSoundSettings = useCallback(() => {
    if (device.isAndroid) {
      window.location.href = 'intent:#Intent;action=android.settings.SOUND_SETTINGS;end';
    } else if (device.isWindows) {
      window.location.href = 'ms-settings:sound';
    } else if (device.isMac) {
      window.location.href = 'x-apple.systempreferences:com.apple.preference.sound';
    } else if (device.isIOS) {
      // iOS не позволяет открывать настройки напрямую
      return false;
    }
    return true;
  }, [device]);

  // Функция создания скриншота
  const takeScreenshot = useCallback(async (): Promise<boolean> => {
    try {
      // Запрашиваем доступ к экрану
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: 'monitor' } as MediaTrackConstraints,
        audio: false
      });
      
      // Создаём video элемент для захвата кадра
      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();
      
      // Ждём загрузки видео
      await new Promise(resolve => setTimeout(resolve, 200));
      
      // Создаём canvas и рисуем кадр
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
      }
      
      // Останавливаем захват
      stream.getTracks().forEach(track => track.stop());
      
      // Конвертируем в изображение и скачиваем
      const timestamp = new Date().toISOString().slice(0,19).replace(/:/g, '-');
      const link = document.createElement('a');
      link.download = `JIRO_screenshot_${timestamp}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      
      return true;
    } catch (error) {
      console.error('Screenshot error:', error);
      return false;
    }
  }, []);

  // Воспроизведение трека из IndexedDB
  const playTrackFromLibrary = useCallback(async (trackMeta: TrackMeta) => {
    try {
      const track = await getTrackFromDB(trackMeta.id);
      if (track && audioPlayerRef.current) {
        const url = URL.createObjectURL(track.file);
        audioPlayerRef.current.src = url;
        audioPlayerRef.current.play();
        setCurrentTrack(trackMeta);
        setIsPlaying(true);
        setStatus(`Играет: ${trackMeta.name}`);
        speak(`Играет ${trackMeta.name} от ${trackMeta.artist}`);
      }
    } catch (e) {
      console.error('Play error:', e);
      setStatus('Ошибка воспроизведения');
    }
  }, [speak]);

  // Поиск трека в библиотеке по названию (приоритет точного совпадения)
  const findTrackByName = useCallback((query: string): TrackMeta | null => {
    const lowerQuery = query.toLowerCase().trim();
    
    // 1. Точное совпадение названия
    const exactMatch = musicTracks.find(track => 
      track.name.toLowerCase() === lowerQuery
    );
    if (exactMatch) return exactMatch;
    
    // 2. Название начинается с запроса
    const startsWithMatch = musicTracks.find(track => 
      track.name.toLowerCase().startsWith(lowerQuery)
    );
    if (startsWithMatch) return startsWithMatch;
    
    // 3. Частичное совпадение названия
    const partialNameMatch = musicTracks.find(track => 
      track.name.toLowerCase().includes(lowerQuery)
    );
    if (partialNameMatch) return partialNameMatch;
    
    // 4. Поиск по исполнителю
    const artistMatch = musicTracks.find(track => 
      track.artist.toLowerCase().includes(lowerQuery)
    );
    if (artistMatch) return artistMatch;
    
    return null;
  }, [musicTracks]);

  // Поиск треков по жанру
  const findTracksByGenre = useCallback((genre: string): TrackMeta[] => {
    const lowerGenre = genre.toLowerCase().trim();
    return musicTracks.filter(track => 
      track.genre.toLowerCase().includes(lowerGenre) ||
      lowerGenre.includes(track.genre.toLowerCase())
    );
  }, [musicTracks]);

  // Функция запроса к AI с fallback моделями
  const askAI = async (question: string): Promise<string> => {
    for (const model of API_MODELS) {
      try {
        console.log(`[JIRO] Trying model: ${model}`);
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);
        
        const response = await fetch(API_URL, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: model,
            messages: [
              {
                role: 'system',
                content: generateSecureSystemPrompt('user')
              },
              { role: 'user', content: question }
            ],
            max_tokens: 4096,
            stream: false
          }),
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json();
          const rawResponse = data.choices?.[0]?.message?.content;
          if (rawResponse) {
            console.log(`[JIRO] Success with model: ${model}`);
            return filterAIResponse(rawResponse);
          }
        }
        
        console.log(`[JIRO] Model ${model} failed, status: ${response.status}`);
        const errorText = await response.text();
        console.log(`[JIRO] Error:`, errorText);
      } catch (error) {
        console.log(`[JIRO] Model ${model} error:`, error);
      }
    }
    
    logSecurityEvent('error', 'All API models failed', '');
    return 'Не удалось получить ответ. Проверьте интернет и попробуйте ещё раз.';
  };

  // Функция перевода текста через AI
  const translateText = async (text: string, fromLang: string, toLang: string): Promise<string> => {
    const langNames: { [key: string]: string } = {
      'ru': 'русский',
      'en': 'английский',
      'uz': 'узбекский',
      'es': 'испанский',
      'fr': 'французский',
      'de': 'немецкий',
      'zh': 'китайский',
      'ja': 'японский',
      'ko': 'корейский',
      'ar': 'арабский',
      'tr': 'турецкий',
    };
    
    const systemPrompt = `Ты переводчик. Переведи текст с ${langNames[fromLang] || fromLang} на ${langNames[toLang] || toLang}. Отвечай ТОЛЬКО переводом, без пояснений.`;
    
    for (const model of API_MODELS) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000);
        
        const response = await fetch(API_URL, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${API_KEY}`,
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
          const result = data.choices?.[0]?.message?.content;
          if (result) return result;
        }
      } catch (error) {
        console.log(`[JIRO] Translate model ${model} error:`, error);
      }
    }
    return 'Ошибка перевода';
  };

  // Отправка сообщения в WhatsApp
  const sendWhatsAppMessage = useCallback((phone: string, message: string) => {
    // Очищаем номер от лишних символов
    const cleanPhone = phone.replace(/[\s\-\(\)\+]/g, '');
    const encodedMessage = encodeURIComponent(message);
    
    if (device.isAndroid) {
      // Для Android используем intent
      window.location.href = `intent://send?phone=${cleanPhone}&text=${encodedMessage}#Intent;scheme=whatsapp;package=com.whatsapp;end`;
    } else if (device.isIOS) {
      // Для iOS
      window.location.href = `whatsapp://send?phone=${cleanPhone}&text=${encodedMessage}`;
    } else {
      // Для десктопа открываем веб-версию
      window.open(`https://wa.me/${cleanPhone}?text=${encodedMessage}`, '_blank');
    }
  }, [device]);

  // Совершение звонка
  const makePhoneCall = useCallback((phone: string) => {
    // Очищаем номер от лишних символов
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
    window.location.href = `tel:${cleanPhone}`;
  }, []);

  // Отправка SMS
  const sendSMS = useCallback((phone: string, message: string) => {
    const cleanPhone = phone.replace(/[\s\-\(\)]/g, '');
    const encodedMessage = encodeURIComponent(message);
    
    if (device.isIOS) {
      window.location.href = `sms:${cleanPhone}&body=${encodedMessage}`;
    } else {
      window.location.href = `sms:${cleanPhone}?body=${encodedMessage}`;
    }
  }, [device]);

  // Извлечение номера телефона из текста
  const extractPhoneNumber = (text: string): string | null => {
    // Ищем различные форматы номеров
    const patterns = [
      /\+?\d{1,3}[\s\-]?\(?\d{2,3}\)?[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}/,  // +7 (999) 123-45-67
      /\+?\d{10,15}/,  // +79991234567
      /\d{3}[\s\-]?\d{3}[\s\-]?\d{2}[\s\-]?\d{2}/,  // 999 123 45 67
      /\d{3}[\s\-]?\d{2}[\s\-]?\d{2}/,  // короткие номера
    ];
    
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match) {
        return match[0];
      }
    }
    return null;
  };

  // Открытие приложения на Android/iOS с fallback на веб
  const openApp = useCallback(async (appKey: string): Promise<boolean> => {
    const app = APPS_DATABASE[appKey.toLowerCase()];
    if (!app) return false;

    console.log('openApp called for:', appKey, 'device:', device.name);

    // На Android пробуем разные методы
    if (device.isAndroid) {
      // Метод 1: Intent с package name (самый надёжный)
      if (app.androidPackage) {
        try {
          const intentUrl = `intent://#Intent;package=${app.androidPackage};S.browser_fallback_url=${encodeURIComponent(app.url)};end`;
          console.log('Trying Android Intent:', intentUrl);
          window.location.href = intentUrl;
          return true;
        } catch (e) {
          console.log('Intent failed:', e);
        }
      }
      
      // Метод 2: Deep link схема
      if (app.androidScheme) {
        try {
          console.log('Trying Android scheme:', app.androidScheme);
          window.location.href = app.androidScheme;
          // Fallback на веб через 1.5 секунды
          setTimeout(() => {
            window.open(app.url, '_blank');
          }, 1500);
          return true;
        } catch (e) {
          console.log('Scheme failed:', e);
        }
      }
    }

    // На iOS пробуем deep link
    if (device.isIOS && app.iosScheme) {
      try {
        console.log('Trying iOS scheme:', app.iosScheme);
        window.location.href = app.iosScheme;
        setTimeout(() => {
          window.open(app.url, '_blank');
        }, 1500);
        return true;
      } catch (e) {
        console.log('iOS scheme failed:', e);
      }
    }
    
    // Fallback: открываем веб-версию
    console.log('Opening web version:', app.url);
    window.open(app.url, '_blank');
    return true;
  }, [device]);

  // Открытие Android системного приложения
  const openAndroidSystemApp = useCallback((appKey: string): boolean => {
    if (!device.isAndroid) return false;
    
    const intent = ANDROID_SYSTEM_APPS[appKey.toLowerCase()];
    if (!intent) return false;

    try {
      window.location.href = intent;
      return true;
    } catch {
      return false;
    }
  }, [device]);

  // Поиск в Google
  const searchGoogle = useCallback((query: string) => {
    const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    window.open(searchUrl, '_blank');
  }, []);

  // Открытие музыки
  const openMusic = useCallback((genre: { name: string; query: string }) => {
    const url = `https://www.youtube.com/results?search_query=${genre.query}`;
    
    if (device.isAndroid) {
      try {
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        iframe.src = `vnd.youtube://results?search_query=${genre.query}`;
        document.body.appendChild(iframe);
        
        setTimeout(() => {
          document.body.removeChild(iframe);
          window.open(url, '_blank');
        }, 1500);
      } catch {
        window.open(url, '_blank');
      }
    } else {
      window.open(url, '_blank');
    }
  }, [device]);

  // Обработка команды
  const processCommand = useCallback(async (text: string) => {
    // === ПРОВЕРКА БЕЗОПАСНОСТИ ===
    const securityCheck = SecurityManager.validateRequest(text);
    if (!securityCheck.isValid) {
      setSphereColor('danger');
      setStatus(securityCheck.error || 'Запрос заблокирован');
      speak('Этот запрос не может быть выполнен');
      setTimeout(() => setSphereColor('idle'), 3000);
      if (securityCheck.shouldBlock) {
        setIsPaused(true);
        logSecurityEvent('attack', 'User blocked due to suspicious activity', text.substring(0, 100));
      }
      setIsThinking(false);
      return;
    }
    
    const intentCheck = analyzeIntent(text);
    if (intentCheck.intent === 'dangerous') {
      setSphereColor('danger');
      logSecurityEvent('warning', `Dangerous intent: ${intentCheck.category}`, intentCheck.reasons.join(', '));
      setStatus('Этот запрос не поддерживается');
      speak('Извините, я не могу выполнить этот запрос');
      setTimeout(() => setSphereColor('idle'), 3000);
      setIsThinking(false);
      return;
    }
    
    // Санитизация ввода
    const sanitizedText = sanitizeForDisplay(text);
    const lowerText = sanitizedText.toLowerCase().trim();
    setIsThinking(true);
    setSphereColor('thinking');
    
    // Обработка команды

    // === 0. СКРИНШОТ ===
    if (lowerText.includes('скриншот') || lowerText.includes('screenshot') || lowerText.includes('снимок экрана')) {
      setStatus('Делаю скриншот...');
      speak('Делаю скриншот');
      const success = await takeScreenshot();
      if (success) {
        setStatus('Скриншот сохранён');
        speak('Скриншот сохранён');
      } else {
        setStatus('Не удалось сделать скриншот');
        speak('Не удалось сделать скриншот');
      }
      setIsThinking(false);
      return;
    }

    // === РЕЖИМ ПЕРЕВОДЧИКА ===
    // Продвинутый переводчик
    if (lowerText.includes('открой переводчик') || lowerText.includes('запусти переводчик') ||
        lowerText.includes('полный переводчик') || lowerText.includes('диалоговый переводчик') ||
        lowerText.includes('переводчик для диалога') || lowerText.includes('translator')) {
      setShowAdvancedTranslator(true);
      setStatus('Открываю переводчик');
      speak('Открываю продвинутый переводчик');
      setIsThinking(false);
      return;
    }
    
    if (lowerText.includes('будь моим переводчиком') || lowerText.includes('режим переводчика') || 
        lowerText.includes('включи переводчик') || lowerText.includes('стань переводчиком')) {
      setIsTranslatorMode(true);
      setShowTranslatorSettings(true);
      setStatus('Режим переводчика активирован');
      speak('Режим переводчика активирован. Выберите языки для перевода.');
      setIsThinking(false);
      return;
    }

    // Примечание: выключение переводчика обрабатывается выше в блоке isTranslatorMode

    // Если включён режим переводчика - переводим текст
    if (isTranslatorMode) {
      // Проверяем, не является ли это командой выхода
      if (lowerText.includes('выключи переводчик') || lowerText.includes('отключи переводчик') || 
          lowerText.includes('выйди из переводчика') || lowerText.includes('хватит переводить') ||
          lowerText.includes('стоп переводчик') || lowerText.includes('закрой переводчик')) {
        setIsTranslatorMode(false);
        setShowTranslatorSettings(false);
        setStatus('Режим переводчика выключен');
        speak('Режим переводчика выключен');
        setIsThinking(false);
        return;
      }
      
      // Переводим текст
      if (text.length > 1) {
        setStatus('Перевожу...');
        const translation = await translateText(text, translatorSourceLang, translatorTargetLang);
        setStatus(`${translation}`);
        speak(translation);
        setIsThinking(false);
        return;
      }
    }

    // === ОТПРАВКА СООБЩЕНИЯ В WHATSAPP ===
    const whatsappPatterns = [
      /(?:напиши|отправь|пошли)[\s]+(?:в[\s]+)?(?:whatsapp|ватсап|вотсап|вацап)[\s]+(.+)/i,
      /(?:whatsapp|ватсап|вотсап)[\s]+(?:напиши|отправь)[\s]+(.+)/i,
      /(?:напиши|отправь)[\s]+сообщение[\s]+(?:в[\s]+)?(?:whatsapp|ватсап|вотсап)[\s]+(.+)/i,
    ];
    
    for (const pattern of whatsappPatterns) {
      const match = lowerText.match(pattern);
      if (match && match[1]) {
        const content = match[1].trim();
        // Пробуем найти номер телефона
        const phone = extractPhoneNumber(content);
        
        if (phone) {
          // Убираем номер из текста сообщения
          const message = content.replace(phone, '').replace(/номер|телефон/gi, '').trim();
          setStatus(`Открываю WhatsApp...`);
          speak(`Открываю WhatsApp для отправки сообщения`);
          sendWhatsAppMessage(phone, message || 'Привет!');
          setStatus('Готово');
          setIsThinking(false);
        } else {
          // Если номер не найден, открываем WhatsApp с текстом
          setStatus('Открываю WhatsApp...');
          speak('Открываю WhatsApp. Выберите контакт для отправки сообщения.');
          if (device.isAndroid) {
            window.location.href = `intent://send?text=${encodeURIComponent(content)}#Intent;scheme=whatsapp;package=com.whatsapp;end`;
          } else if (device.isIOS) {
            window.location.href = `whatsapp://send?text=${encodeURIComponent(content)}`;
          } else {
            window.open(`https://wa.me/?text=${encodeURIComponent(content)}`, '_blank');
          }
          setStatus('Готово');
          setIsThinking(false);
        }
        return;
      }
    }

    // === ЗВОНОК ===
    const callPatterns = [
      /(?:позвони|набери|звони|вызови|call)[\s]+(?:на[\s]+)?(?:номер[\s]+)?(.+)/i,
      /(?:сделай|соверши)[\s]+звонок[\s]+(?:на[\s]+)?(.+)/i,
    ];
    
    for (const pattern of callPatterns) {
      const match = lowerText.match(pattern);
      if (match && match[1]) {
        const content = match[1].trim();
        const phone = extractPhoneNumber(content);
        
        if (phone) {
          setStatus(`Звоню на ${phone}...`);
          speak(`Звоню на номер ${phone.split('').join(' ')}`);
          makePhoneCall(phone);
          setStatus('Звонок');
          setIsThinking(false);
          return;
        } else {
          // Возможно это имя контакта - открываем телефон
          setStatus('Открываю телефон...');
          speak('Открываю телефон. Назовите или введите номер.');
          if (device.isAndroid) {
            window.location.href = 'intent:#Intent;action=android.intent.action.DIAL;end';
          } else {
            window.location.href = 'tel:';
          }
          setStatus('Готово');
          setIsThinking(false);
          return;
        }
      }
    }

    // === ОТПРАВКА SMS ===
    const smsPatterns = [
      /(?:напиши|отправь|пошли)[\s]+(?:смс|sms)[\s]+(.+)/i,
      /(?:смс|sms)[\s]+(?:напиши|отправь)[\s]+(.+)/i,
    ];
    
    for (const pattern of smsPatterns) {
      const match = lowerText.match(pattern);
      if (match && match[1]) {
        const content = match[1].trim();
        const phone = extractPhoneNumber(content);
        
        if (phone) {
          const message = content.replace(phone, '').replace(/номер|телефон|на/gi, '').trim();
          setStatus(`Открываю SMS...`);
          speak(`Открываю сообщения`);
          sendSMS(phone, message || '');
          setStatus('Готово');
          setIsThinking(false);
        } else {
          setStatus('Открываю сообщения...');
          speak('Открываю сообщения');
          if (device.isAndroid) {
            window.location.href = 'intent:#Intent;action=android.intent.action.SENDTO;scheme=smsto;end';
          } else {
            window.location.href = 'sms:';
          }
          setStatus('Готово');
          setIsThinking(false);
        }
        return;
      }
    }

    // === ПЕРЕВОД (без режима переводчика) ===
    const translatePatterns = [
      /(?:переведи|translate)[\s]+(.+)[\s]+(?:на|to)[\s]+(русский|английский|узбекский|испанский|французский|немецкий|китайский|японский|корейский|арабский|турецкий|russian|english|uzbek|spanish|french|german|chinese|japanese|korean|arabic|turkish)/i,
      /(?:переведи|translate)[\s]+(?:на[\s]+)?(русский|английский|узбекский|испанский|французский|немецкий|китайский|японский|корейский|арабский|турецкий|russian|english|uzbek|spanish|french|german|chinese|japanese|korean|arabic|turkish)[\s]+(.+)/i,
    ];
    
    const langCodes: { [key: string]: string } = {
      'русский': 'ru', 'russian': 'ru',
      'английский': 'en', 'english': 'en',
      'узбекский': 'uz', 'uzbek': 'uz',
      'испанский': 'es', 'spanish': 'es',
      'французский': 'fr', 'french': 'fr',
      'немецкий': 'de', 'german': 'de',
      'китайский': 'zh', 'chinese': 'zh',
      'японский': 'ja', 'japanese': 'ja',
      'корейский': 'ko', 'korean': 'ko',
      'арабский': 'ar', 'arabic': 'ar',
      'турецкий': 'tr', 'turkish': 'tr',
    };
    
    for (const pattern of translatePatterns) {
      const match = lowerText.match(pattern);
      if (match) {
        let textToTranslate = '';
        let targetLang = 'en';
        
        if (match[2] && langCodes[match[2].toLowerCase()]) {
          textToTranslate = match[1];
          targetLang = langCodes[match[2].toLowerCase()];
        } else if (match[1] && langCodes[match[1].toLowerCase()]) {
          targetLang = langCodes[match[1].toLowerCase()];
          textToTranslate = match[2] || '';
        }
        
        if (textToTranslate) {
          setStatus('Перевожу...');
          const translation = await translateText(textToTranslate, 'auto', targetLang);
          setStatus(translation);
          speak(translation);
          setIsThinking(false);
          return;
        }
      }
    }

    // === 1. ПОИСК В GOOGLE ===
    const searchPatterns = [
      /(?:найди|поищи|загугли|ищи|search)[\s]+(?:в[\s]+(?:гугле|google|интернете)[\s]+)?(.+)/i,
      /(?:погугли|загугли)[\s]+(.+)/i,
    ];
    
    for (const pattern of searchPatterns) {
      const match = lowerText.match(pattern);
      if (match && match[1]) {
        const query = match[1].replace(/в[\s]+(?:гугле|google|интернете)/gi, '').trim();
        if (query) {
          setStatus(`Ищу: ${query}`);
          speak(`Ищу ${query}`);
          searchGoogle(query);
          setStatus('Готово');
          setIsThinking(false);
          return;
        }
      }
    }

    // === 2. МУЗЫКА ===
    const musicPatterns = [
      /(?:включи|поставь|запусти|воспроизведи)[\s]+(?:музыку[\s]+)?(.+)/i,
      /(?:включи|поставь)[\s]+(.+)[\s]+(?:музыку|музыка)/i,
    ];
    
    for (const pattern of musicPatterns) {
      const match = lowerText.match(pattern);
      if (match && match[1]) {
        const genreQuery = match[1].trim().toLowerCase();
        
        // Исключаем команды открытия приложений
        if (genreQuery.includes('youtube') || genreQuery.includes('ютуб') || 
            genreQuery.includes('telegram') || genreQuery.includes('телеграм') ||
            Object.keys(APPS_DATABASE).some(key => genreQuery.includes(key))) {
          break; // Это команда открытия приложения, не музыка
        }
        
        // 1. Сначала ищем по точному названию в локальной библиотеке
        const trackByName = findTrackByName(genreQuery);
        if (trackByName) {
          setStatus(`Включаю: ${trackByName.name}`);
          speak(`Включаю ${trackByName.name} от ${trackByName.artist}`);
          await playTrackFromLibrary(trackByName);
          setIsThinking(false);
          return;
        }
        
        // 2. Проверяем жанры
        for (const [key, genre] of Object.entries(MUSIC_GENRES)) {
          if (genreQuery.includes(key) || key.includes(genreQuery)) {
            // Ищем треки этого жанра в библиотеке
            const genreTracks = findTracksByGenre(key);
            
            if (genreTracks.length > 0) {
              // Выбираем случайный трек из жанра
              const randomTrack = genreTracks[Math.floor(Math.random() * genreTracks.length)];
              setStatus(`Включаю: ${randomTrack.name}`);
              speak(`Включаю ${randomTrack.name} от ${randomTrack.artist}`);
              await playTrackFromLibrary(randomTrack);
              setIsThinking(false);
              return;
            }
            
            // Если не найдено - открываем YouTube
            setStatus(`В библиотеке нет ${genre.name}. Ищу на YouTube...`);
            speak(`В библиотеке нет ${genre.name}. Открываю YouTube`);
            openMusic(genre);
            setStatus('Готово');
            setIsThinking(false);
            return;
          }
        }
        
        // 3. Если ничего не найдено, ищем на YouTube
        setStatus(`"${genreQuery}" нет в библиотеке. Ищу на YouTube...`);
        speak(`${genreQuery} нет в библиотеке. Открываю YouTube`);
        window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(genreQuery + ' music')}`, '_blank');
        setStatus('Готово');
        setIsThinking(false);
        return;
      }
    }
    
    // Команды управления музыкой
    if (lowerText.includes('стоп музык') || lowerText.includes('останови музык') || lowerText.includes('выключи музык')) {
      if (currentTrack) {
        setIsPlaying(false);
        setStatus('Музыка остановлена');
        speak('Музыка остановлена');
      } else {
        setStatus('Музыка не играет');
        speak('Музыка не играет');
      }
      setIsThinking(false);
      return;
    }
    
    if (lowerText.includes('продолжи музык') || lowerText.includes('возобнови музык')) {
      if (currentTrack) {
        setIsPlaying(true);
        setStatus(`Играет: ${currentTrack.name}`);
        speak(`Продолжаю ${currentTrack.name}`);
      } else {
        setStatus('Нет трека для воспроизведения');
        speak('Нет трека для воспроизведения');
      }
      setIsThinking(false);
      return;
    }
    
    if (lowerText.includes('открой библиотек') || lowerText.includes('моя музык') || lowerText.includes('мои треки') ||
        lowerText.includes('музыкальная библиотека') || lowerText.includes('покажи библиотеку') || lowerText.includes('загрузить музыку')) {
      setShowMusicLibrary(true);
      setStatus('Открываю библиотеку');
      speak('Открываю музыкальную библиотеку');
      setIsThinking(false);
      return;
    }

    // === УПРАВЛЕНИЕ ГРОМКОСТЬЮ ===
    
    // Громче
    if (lowerText.includes('громче') || lowerText.includes('погромче') || lowerText.includes('прибавь звук') || 
        lowerText.includes('увеличь звук') || lowerText.includes('звук побольше') || lowerText.includes('добавь звук') ||
        lowerText.includes('volume up') || lowerText.includes('louder')) {
      changeVolume(15);
      const newVol = Math.min(100, jiroVolume + 15);
      setStatus(`Громкость: ${newVol}%`);
      speak(`Громкость ${newVol} процентов`);
      setShowVolumeSlider(true);
      setTimeout(() => setShowVolumeSlider(false), 3000);
      setIsThinking(false);
      return;
    }
    
    // Тише
    if (lowerText.includes('тише') || lowerText.includes('потише') || lowerText.includes('убавь звук') || 
        lowerText.includes('уменьши звук') || lowerText.includes('звук поменьше') || lowerText.includes('меньше звук') ||
        lowerText.includes('volume down') || lowerText.includes('quieter')) {
      changeVolume(-15);
      const newVol = Math.max(0, jiroVolume - 15);
      setStatus(`Громкость: ${newVol}%`);
      speak(`Громкость ${newVol} процентов`);
      setShowVolumeSlider(true);
      setTimeout(() => setShowVolumeSlider(false), 3000);
      setIsThinking(false);
      return;
    }
    
    // Без звука / Mute
    if (lowerText.includes('без звука') || lowerText.includes('выключи звук') || lowerText.includes('mute') || 
        lowerText.includes('замолчи') || lowerText.includes('тихо') || lowerText.includes('заглуши')) {
      setVolumeLevel(0);
      setStatus('Звук выключен');
      // Не говорим, так как звук выключен
      setShowVolumeSlider(true);
      setTimeout(() => setShowVolumeSlider(false), 3000);
      setIsThinking(false);
      return;
    }
    
    // Максимальная громкость
    if (lowerText.includes('максимальн') && (lowerText.includes('звук') || lowerText.includes('громкость')) ||
        lowerText.includes('на полную') || lowerText.includes('полная громкость') || lowerText.includes('max volume')) {
      setVolumeLevel(100);
      setStatus('Громкость: 100%');
      speak('Максимальная громкость');
      setShowVolumeSlider(true);
      setTimeout(() => setShowVolumeSlider(false), 3000);
      setIsThinking(false);
      return;
    }
    
    // Средняя громкость / Половина
    if ((lowerText.includes('средн') || lowerText.includes('половин') || lowerText.includes('наполовину')) && 
        (lowerText.includes('звук') || lowerText.includes('громкость'))) {
      setVolumeLevel(50);
      setStatus('Громкость: 50%');
      speak('Громкость 50 процентов');
      setShowVolumeSlider(true);
      setTimeout(() => setShowVolumeSlider(false), 3000);
      setIsThinking(false);
      return;
    }
    
    // Включи звук (после mute)
    if ((lowerText.includes('включи звук') || lowerText.includes('верни звук') || lowerText.includes('unmute')) && jiroVolume === 0) {
      setVolumeLevel(70);
      setStatus('Громкость: 70%');
      speak('Звук включён');
      setShowVolumeSlider(true);
      setTimeout(() => setShowVolumeSlider(false), 3000);
      setIsThinking(false);
      return;
    }
    
    // Какая громкость?
    if (lowerText.includes('какая громкость') || lowerText.includes('уровень звука') || lowerText.includes('уровень громкости')) {
      setStatus(`Громкость: ${jiroVolume}%`);
      speak(`Текущая громкость ${jiroVolume} процентов`);
      setShowVolumeSlider(true);
      setTimeout(() => setShowVolumeSlider(false), 3000);
      setIsThinking(false);
      return;
    }
    
    // Открой настройки звука
    if ((lowerText.includes('настройки звука') || lowerText.includes('настройки громкости') || lowerText.includes('sound settings'))) {
      setStatus('Открываю настройки звука');
      speak('Открываю настройки звука');
      openSystemSoundSettings();
      setStatus('Готово');
      setIsThinking(false);
      return;
    }

    // === НАПОМИНАНИЯ И БУДИЛЬНИКИ ===
    
    // Открыть список напоминаний/будильников
    if (lowerText.includes('напоминания') || lowerText.includes('будильник') || 
        lowerText.includes('мои напоминания') || lowerText.includes('покажи будильник') ||
        lowerText.includes('открой напоминания') || lowerText.includes('открой будильник') ||
        lowerText.includes('мои будильники') || lowerText.includes('таймер') ||
        lowerText.includes('установи будильник') || lowerText.includes('поставь будильник')) {
      setShowRemindersAlarms(true);
      setStatus('Открываю будильник');
      speak('Открываю будильник и напоминания');
      setIsThinking(false);
      return;
    }
    
    // Создание напоминания голосом
    const reminderCommand = parseReminderCommand(text);
    if (reminderCommand) {
      const reminderTime = new Date();
      reminderTime.setMinutes(reminderTime.getMinutes() + reminderCommand.minutes);
      
      // Сохраняем напоминание в localStorage
      const reminders = JSON.parse(localStorage.getItem('jiro_reminders') || '[]');
      const newReminder = {
        id: `reminder_${Date.now()}`,
        text: reminderCommand.text,
        time: reminderTime.toISOString(),
        isCompleted: false,
        createdAt: new Date().toISOString()
      };
      reminders.push(newReminder);
      localStorage.setItem('jiro_reminders', JSON.stringify(reminders));
      
      const timeStr = reminderCommand.minutes >= 60 
        ? `${Math.floor(reminderCommand.minutes / 60)} часов ${reminderCommand.minutes % 60} минут`
        : `${reminderCommand.minutes} минут`;
      
      setStatus(`Напоминание через ${timeStr}: ${reminderCommand.text}`);
      speak(`Хорошо, напомню через ${timeStr}: ${reminderCommand.text}`);
      setIsThinking(false);
      return;
    }
    
    // Создание будильника голосом
    const alarmCommand = parseAlarmCommand(text);
    if (alarmCommand) {
      const timeStr = `${alarmCommand.hours.toString().padStart(2, '0')}:${alarmCommand.minutes.toString().padStart(2, '0')}`;
      
      // Сохраняем будильник в localStorage
      const alarms = JSON.parse(localStorage.getItem('jiro_alarms') || '[]');
      const newAlarm = {
        id: `alarm_${Date.now()}`,
        time: timeStr,
        label: 'Будильник',
        isEnabled: true,
        days: [],
        sound: 'default',
        createdAt: new Date().toISOString()
      };
      alarms.push(newAlarm);
      localStorage.setItem('jiro_alarms', JSON.stringify(alarms));
      
      setStatus(`Будильник на ${timeStr}`);
      speak(`Будильник установлен на ${timeStr}`);
      setIsThinking(false);
      return;
    }
    
    // Создание таймера голосом - простая команда "таймер на X"
    const timerMatch = lowerText.match(/таймер\s+(?:на\s+)?(\d+)/i) ||
                       lowerText.match(/засеки\s+(\d+)/i) ||
                       lowerText.match(/запусти\s+таймер\s+(?:на\s+)?(\d+)/i) ||
                       lowerText.match(/поставь\s+таймер\s+(?:на\s+)?(\d+)/i);
    
    if (timerMatch && timerMatch[1]) {
      const num = parseInt(timerMatch[1]);
      const isSeconds = lowerText.includes('секунд') || lowerText.includes('сек');
      const totalSeconds = isSeconds ? num : num * 60;
      
      if (totalSeconds > 0 && num > 0) {
        const timers = JSON.parse(localStorage.getItem('jiro_timers') || '[]');
        const formatTime = (secs: number) => {
          const mins = Math.floor(secs / 60);
          const s = secs % 60;
          if (mins > 0 && s > 0) return `${mins} мин ${s} сек`;
          if (mins > 0) return `${mins} минут`;
          return `${s} секунд`;
        };
        
        const newTimer = {
          id: `timer_${Date.now()}`,
          duration: totalSeconds,
          remaining: totalSeconds,
          label: `Таймер на ${formatTime(totalSeconds)}`,
          isRunning: true,
          createdAt: new Date().toISOString()
        };
        timers.push(newTimer);
        localStorage.setItem('jiro_timers', JSON.stringify(timers));
        
        setStatus(`Таймер на ${formatTime(totalSeconds)}`);
        speak(`Таймер запущен на ${formatTime(totalSeconds)}`);
        
        setIsThinking(false);
        return;
      }
    }

    // === МАРШРУТЫ И НАВИГАЦИЯ ===
    const routePatterns = [
      /(?:построй|покажи|проложи)\s+(?:маршрут|путь|дорогу)\s+(?:до|в|к|на)\s+(.+)/i,
      /(?:как|как мне)\s+(?:добраться|доехать|дойти|проехать)\s+(?:до|в|к|на)\s+(.+)/i,
      /(?:навигация|маршрут)\s+(?:до|в|к|на)\s+(.+)/i,
      /(?:отведи|доведи|направь)\s+(?:меня\s+)?(?:до|в|к|на)\s+(.+)/i,
    ];
    
    for (const pattern of routePatterns) {
      const match = lowerText.match(pattern);
      if (match && match[1]) {
        const destination = match[1].trim();
        setStatus(`Строю маршрут до: ${destination}`);
        speak(`Строю маршрут до ${destination}`);
        
        // Открываем карты с маршрутом
        const encodedDest = encodeURIComponent(destination);
        
        if (device.isAndroid) {
          // Для Android - открываем Google Maps с маршрутом
          try {
            window.location.href = `google.navigation:q=${encodedDest}&mode=d`;
          } catch {
            window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodedDest}`, '_blank');
          }
        } else if (device.isIOS) {
          // Для iOS - открываем Apple Maps
          window.location.href = `maps://?daddr=${encodedDest}`;
        } else {
          // Для десктопа - открываем Google Maps в браузере
          window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodedDest}`, '_blank');
        }
        
        setStatus('Маршрут открыт');
        setIsThinking(false);
        return;
      }
    }

    // === ПОИСК МЕСТ ===
    const placesPatterns = [
      /(?:найди|покажи|где)\s+(?:ближайш(?:ий|ую|ие|ая)|рядом)?\s*(.+?)\s+(?:рядом|поблизости|около|возле|недалеко)/i,
      /(?:найди|покажи|где)\s+(?:ближайш(?:ий|ую|ие|ая))\s+(.+)/i,
      /(?:где|покажи)\s+(?:находится|есть|расположен)\s+(.+)/i,
      /(?:ближайш(?:ий|ую|ие|ая))\s+(.+)/i,
      /(?:найди|покажи)\s+(.+?)\s+(?:в городе|в\s+)\s*(.+)/i,
    ];
    
    // Типичные места для поиска
    const placeKeywords = [
      'аптека', 'аптеки', 'магазин', 'магазины', 'супермаркет', 'кафе', 'ресторан', 'рестораны',
      'больница', 'больницы', 'поликлиника', 'банк', 'банки', 'банкомат', 'банкоматы',
      'заправка', 'заправки', 'азс', 'такси', 'метро', 'автобус', 'остановка',
      'отель', 'гостиница', 'гостиницы', 'парковка', 'стоянка', 'парк', 'парки',
      'школа', 'школы', 'университет', 'вуз', 'детский сад', 'кинотеатр', 'театр',
      'спортзал', 'фитнес', 'бассейн', 'стадион', 'торговый центр', 'тц', 'молл',
      'почта', 'полиция', 'мечеть', 'церковь', 'храм', 'мойка', 'автомойка',
      'пиццерия', 'бургерная', 'суши', 'пекарня', 'кондитерская', 'бар', 'клуб',
      'салон красоты', 'парикмахерская', 'барбершоп', 'стоматология', 'аптека'
    ];
    
    // Проверяем наличие ключевых слов мест
    const hasPlaceKeyword = placeKeywords.some(kw => lowerText.includes(kw));
    
    if (hasPlaceKeyword || lowerText.includes('рядом') || lowerText.includes('ближайш')) {
      for (const pattern of placesPatterns) {
        const match = lowerText.match(pattern);
        if (match && match[1]) {
          const place = match[1].trim();
          const city = match[2] ? match[2].trim() : '';
          
          const searchQuery = city ? `${place} в ${city}` : place;
          setStatus(`Ищу: ${searchQuery}`);
          speak(`Ищу ${searchQuery}`);
          
          const encodedQuery = encodeURIComponent(searchQuery);
          
          if (device.isAndroid) {
            try {
              // Открываем Google Maps с поиском
              window.location.href = `geo:0,0?q=${encodedQuery}`;
            } catch {
              window.open(`https://www.google.com/maps/search/${encodedQuery}`, '_blank');
            }
          } else if (device.isIOS) {
            window.location.href = `maps://?q=${encodedQuery}`;
          } else {
            window.open(`https://www.google.com/maps/search/${encodedQuery}`, '_blank');
          }
          
          setStatus('Места найдены');
          setIsThinking(false);
          return;
        }
      }
      
      // Если паттерн не сработал, но есть ключевые слова мест
      const foundPlace = placeKeywords.find(kw => lowerText.includes(kw));
      if (foundPlace) {
        setStatus(`Ищу: ${foundPlace} рядом`);
        speak(`Ищу ${foundPlace} рядом`);
        
        const encodedQuery = encodeURIComponent(foundPlace + ' рядом');
        
        if (device.isAndroid) {
          try {
            window.location.href = `geo:0,0?q=${encodeURIComponent(foundPlace)}`;
          } catch {
            window.open(`https://www.google.com/maps/search/${encodedQuery}`, '_blank');
          }
        } else if (device.isIOS) {
          window.location.href = `maps://?q=${encodeURIComponent(foundPlace)}`;
        } else {
          window.open(`https://www.google.com/maps/search/${encodedQuery}`, '_blank');
        }
        
        setStatus('Места найдены');
        setIsThinking(false);
        return;
      }
    }

    // === 3. ОТКРЫТИЕ ИГР ===
    const gamePatterns = /(?:запусти|открой|включи|играть|поиграть|play)[\s]+(?:игру[\s]+)?(.+)/i;
    const gameMatch = lowerText.match(gamePatterns);
    
    if (gameMatch && gameMatch[1]) {
      let gameName = gameMatch[1].trim().toLowerCase();
      gameName = gameName.replace(/пожалуйста|плиз|please|игру|игра|game/gi, '').trim();
      
      console.log('JIRO ищет игру:', gameName);
      
      // Ищем игру в базе данных
      let foundGame: { key: string; game: typeof GAMES_DATABASE[string] } | null = null;
      
      for (const key of Object.keys(GAMES_DATABASE)) {
        if (gameName === key || gameName.includes(key) || key.includes(gameName)) {
          foundGame = { key, game: GAMES_DATABASE[key] };
          break;
        }
        // Проверяем без пробелов
        const gameNameNoSpaces = gameName.replace(/\s+/g, '');
        const keyNoSpaces = key.replace(/\s+/g, '');
        if (gameNameNoSpaces === keyNoSpaces || gameNameNoSpaces.includes(keyNoSpaces) || keyNoSpaces.includes(gameNameNoSpaces)) {
          foundGame = { key, game: GAMES_DATABASE[key] };
          break;
        }
      }
      
      if (foundGame) {
        const { key, game } = foundGame;
        console.log('Найдена игра:', key);
        setStatus(`Запускаю ${key}...`);
        speak(`Запускаю ${key}`);
        
        let opened = false;
        
        // На Android пробуем открыть установленную игру
        if (device.isAndroid && game.androidPackage) {
          try {
            const intentUrl = `intent://#Intent;package=${game.androidPackage};S.browser_fallback_url=${encodeURIComponent(game.url)};end`;
            console.log('Trying Android Intent for game:', intentUrl);
            window.location.href = intentUrl;
            opened = true;
          } catch (e) {
            console.log('Android game intent failed:', e);
          }
        }
        
        // На iOS пробуем deep link
        if (device.isIOS && game.iosScheme) {
          try {
            console.log('Trying iOS scheme for game:', game.iosScheme);
            window.location.href = game.iosScheme;
            // Fallback через 1.5 сек
            setTimeout(() => {
              window.open(game.url, '_blank');
            }, 1500);
            opened = true;
          } catch (e) {
            console.log('iOS game scheme failed:', e);
          }
        }
        
        // Если не открылось - открываем веб-версию или поиск
        if (!opened) {
          // Если есть прямой URL сайта игры - открываем его
          if (game.url && !game.url.includes('google.com')) {
            window.open(game.url, '_blank');
          } else {
            // Иначе ищем в браузере
            const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(game.searchQuery + ' играть онлайн')}`;
            window.open(searchUrl, '_blank');
          }
        }
        
        setStatus('Игра запущена');
        setIsThinking(false);
        return;
      }
    }
    
    // === 4. ОТКРЫТИЕ ПРИЛОЖЕНИЙ ===
    const openPatterns = /(?:открой|запусти|включи|открыть|запустить|покажи|open|launch|start)[\s]+(.+)/i;
    const openMatch = lowerText.match(openPatterns);
    
    if (openMatch && openMatch[1]) {
      let appName = openMatch[1].trim().toLowerCase();
      // Убираем лишние слова
      appName = appName.replace(/пожалуйста|плиз|please|сайт|приложение|программу|программа/gi, '').trim();
      
      console.log('JIRO ищет:', appName);
      
      // Сначала проверяем системные приложения Android
      if (device.isAndroid) {
        for (const key of Object.keys(ANDROID_SYSTEM_APPS)) {
          if (appName === key || appName.includes(key) || key.includes(appName)) {
            console.log('Найдено системное приложение Android:', key);
            setStatus(`Открываю ${key}`);
            speak(`Открываю ${key}`);
            const intent = ANDROID_SYSTEM_APPS[key];
            console.log('Executing intent:', intent);
            try {
              window.location.href = intent;
            } catch (e) {
              console.error('Intent error:', e);
            }
            setStatus('Готово');
            setIsThinking(false);
            return;
          }
        }
      }
      
      // Проверяем системные приложения Windows
      if (device.isWindows) {
        for (const key of Object.keys(WINDOWS_SYSTEM_APPS)) {
          if (appName === key || appName.includes(key) || key.includes(appName)) {
            console.log('Найдено системное приложение Windows:', key);
            setStatus(`Открываю ${key}`);
            speak(`Открываю ${key}`);
            const uri = WINDOWS_SYSTEM_APPS[key];
            console.log('Opening Windows app:', uri);
            try {
              window.location.href = uri;
            } catch (e) {
              console.error('Windows URI error:', e);
              // Fallback - пробуем через iframe
              const iframe = document.createElement('iframe');
              iframe.style.display = 'none';
              iframe.src = uri;
              document.body.appendChild(iframe);
              setTimeout(() => document.body.removeChild(iframe), 2000);
            }
            setStatus('Готово');
            setIsThinking(false);
            return;
          }
        }
      }
      
      // Проверяем системные приложения macOS
      if (device.isMac) {
        for (const key of Object.keys(MACOS_SYSTEM_APPS)) {
          if (appName === key || appName.includes(key) || key.includes(appName)) {
            console.log('Найдено системное приложение macOS:', key);
            setStatus(`Открываю ${key}`);
            speak(`Открываю ${key}`);
            const uri = MACOS_SYSTEM_APPS[key];
            console.log('Opening macOS app:', uri);
            try {
              window.location.href = uri;
            } catch (e) {
              console.error('macOS URI error:', e);
            }
            setStatus('Готово');
            setIsThinking(false);
            return;
          }
        }
      }
      
      // Проверяем базу приложений - точное совпадение
      if (APPS_DATABASE[appName]) {
        console.log('Точное совпадение:', appName);
        setStatus(`Открываю ${appName}`);
        speak(`Открываю ${appName}`);
        openApp(appName);
        setStatus('Готово');
        setIsThinking(false);
        return;
      }
      
      // Ищем частичное совпадение
      let foundKey: string | null = null;
      
      for (const key of Object.keys(APPS_DATABASE)) {
        // Проверяем совпадение
        if (appName === key) {
          foundKey = key;
          break;
        }
        if (appName.includes(key) && key.length >= 3) {
          foundKey = key;
          break;
        }
        if (key.includes(appName) && appName.length >= 3) {
          foundKey = key;
          break;
        }
        // Проверяем без пробелов
        const appNameNoSpaces = appName.replace(/\s+/g, '');
        const keyNoSpaces = key.replace(/\s+/g, '');
        if (appNameNoSpaces === keyNoSpaces) {
          foundKey = key;
          break;
        }
        if (appNameNoSpaces.includes(keyNoSpaces) && keyNoSpaces.length >= 3) {
          foundKey = key;
          break;
        }
        if (keyNoSpaces.includes(appNameNoSpaces) && appNameNoSpaces.length >= 3) {
          foundKey = key;
          break;
        }
      }
      
      if (foundKey) {
        console.log('Найдено приложение:', foundKey);
        setStatus(`Открываю ${foundKey}`);
        speak(`Открываю ${foundKey}`);
        openApp(foundKey);
        setStatus('Готово');
        setIsThinking(false);
        return;
      }
      
      console.log('Приложение не найдено:', appName);
    }

    // === 4. ВРЕМЯ И ДАТА ===
    if (lowerText.includes('время') || lowerText.includes('который час') || lowerText.includes('сколько времени')) {
      const now = new Date();
      const timeStr = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
      setStatus(`Сейчас ${timeStr}`);
      speak(`Сейчас ${timeStr}`);
      setIsThinking(false);
      return;
    }

    if (lowerText.includes('дата') || lowerText.includes('какой сегодня день') || lowerText.includes('какое число')) {
      const now = new Date();
      const dateStr = now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
      setStatus(`Сегодня ${dateStr}`);
      speak(`Сегодня ${dateStr}`);
      setIsThinking(false);
      return;
    }

    // === 5. ИНФОРМАЦИЯ ОБ УСТРОЙСТВЕ ===
    if (lowerText.includes('какое устройство') || lowerText.includes('мое устройство') || lowerText.includes('определи устройство')) {
      setStatus(`Ваше устройство: ${device.name}`);
      speak(`Вы используете ${device.name}`);
      setIsThinking(false);
      return;
    }

    // === 6. AI ОТВЕТ ===
    setStatus('Думаю...');
    try {
      const aiResponse = await askAI(text);
      setSphereColor('safe');
      setStatus(aiResponse);
      speak(aiResponse);
      setTimeout(() => setSphereColor('idle'), 3000);
    } catch {
      setSphereColor('danger');
      setStatus('Ошибка при обработке');
      speak('Произошла ошибка');
      setTimeout(() => setSphereColor('idle'), 3000);
    }
    setIsThinking(false);
  }, [speak, searchGoogle, openMusic, openApp, openAndroidSystemApp, device, findTrackByName, findTracksByGenre, playTrackFromLibrary, musicTracks, currentTrack, takeScreenshot]);

  // Анализ громкости
  const analyzeVolume = useCallback(() => {
    if (!analyserRef.current) return;

    const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
    analyserRef.current.getByteFrequencyData(dataArray);
    const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
    setVolume(avg / 255);

    animationRef.current = requestAnimationFrame(analyzeVolume);
  }, []);

  // Флаг для отслеживания активного слушания (для перезапуска в Electron)
  const isListeningRef = useRef(false);
  const shouldRestartRef = useRef(false);

  // Инициализация распознавания речи
  useEffect(() => {
    const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (SpeechRecognitionAPI) {
      const initRecognition = () => {
        const recognition = new SpeechRecognitionAPI();
        recognition.continuous = true; // Пробуем continuous
        recognition.interimResults = true;
        recognition.lang = 'ru-RU';
        (recognition as any).maxAlternatives = 1;

        (recognition as any).onstart = () => {
          console.log('[JIRO] Recognition started');
          isListeningRef.current = true;
          setIsListening(true);
        };

        recognition.onresult = (event: SpeechRecognitionEvent) => {
          console.log('[JIRO] Got result, results count:', event.results.length);
          
          // Игнорируем результаты когда JIRO говорит (чтобы не записывал сам себя)
          if (isSpeakingRef.current) {
            console.log('[JIRO] Ignoring result - JIRO is speaking');
            return;
          }
          
          const result = event.results[event.results.length - 1];
          const text = result[0].transcript;
          setTranscript(text);

          if (result.isFinal) {
            console.log('[JIRO] Final result:', text);
            
            // Останавливаем микрофон после получения команды
            shouldRestartRef.current = false;
            
            // Проверяем, содержит ли текст активационное слово "Hey Jiro"
            if (detectWakeWord(text)) {
              // Извлекаем команду после активационного слова
              const command = extractCommandAfterWakeWord(text);
              console.log('[JIRO] Wake word detected! Command:', command);
              
              if (command && command.length > 0) {
                // Есть команда после "Hey Jiro"
                processCommand(command);
              } else {
                // Только активационное слово - приветствуем пользователя
                setStatus('Да, я слушаю!');
                // Используем speechSynthesis напрямую, так как speak в другом скоупе
                if ('speechSynthesis' in window) {
                  const utterance = new SpeechSynthesisUtterance('Да, я слушаю!');
                  utterance.lang = 'ru-RU';
                  window.speechSynthesis.speak(utterance);
                }
              }
            } else {
              // Если нет активационного слова, всё равно обрабатываем команду
              // (для совместимости, когда пользователь уже активировал микрофон)
              processCommand(text);
            }
            
            // Останавливаем микрофон сразу после обработки команды
            if (recognitionRef.current) {
              try {
                recognitionRef.current.stop();
              } catch (e) {
                console.log('[JIRO] Recognition stop error:', e);
              }
            }
            setIsListening(false);
            isListeningRef.current = false;
          }
        };

        recognition.onend = () => {
          console.log('[JIRO] Recognition ended, shouldRestart:', shouldRestartRef.current, 'isListening:', isListeningRef.current);
          
          // Перезапускаем recognition если нужно
          if (shouldRestartRef.current && isListeningRef.current) {
            console.log('[JIRO] Restarting recognition...');
            setTimeout(() => {
              try {
                recognition.start();
              } catch (e) {
                console.log('[JIRO] Restart failed:', e);
                setIsListening(false);
                isListeningRef.current = false;
              }
            }, 100);
            return;
          }
          
          setIsListening(false);
          isListeningRef.current = false;
          setVolume(0);
          
          // Останавливаем анимацию
          if (animationRef.current) {
            cancelAnimationFrame(animationRef.current);
            animationRef.current = null;
          }
          
          // Освобождаем ресурсы микрофона
          if (streamRef.current) {
            streamRef.current.getTracks().forEach(track => {
              track.stop();
              track.enabled = false;
            });
            streamRef.current = null;
          }
        };

        recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
          console.error('[JIRO] Speech error:', event.error);
          
          // Ошибка 'aborted' часто происходит при перезапуске
          if (event.error === 'aborted' && shouldRestartRef.current) {
            console.log('[JIRO] Aborted, will restart...');
            return;
          }
          
          // Ошибка 'no-speech' означает что просто ничего не сказали - перезапускаем
          if (event.error === 'no-speech' && shouldRestartRef.current) {
            console.log('[JIRO] No speech detected, restarting...');
            return;
          }
          
          setIsListening(false);
          isListeningRef.current = false;
          
          if (event.error === 'not-allowed') {
            setStatus('Разрешите доступ к микрофону');
          } else if (event.error !== 'aborted') {
            setStatus('Ошибка. Попробуйте снова');
          }
        };

        return recognition;
      };

      recognitionRef.current = initRecognition();
    } else {
      setStatus('Браузер не поддерживает распознавание речи');
    }

    return () => {
      shouldRestartRef.current = false;
      if (recognitionRef.current) {
        recognitionRef.current.abort();
      }
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [processCommand]);

  // Начать прослушивание
  const startListening = async () => {
    if (isPaused) return;
    
    console.log('[JIRO] startListening called');
    
    try {
      // Получаем доступ к микрофону
      console.log('[JIRO] Requesting getUserMedia...');
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      });
      console.log('[JIRO] Got media stream');
      streamRef.current = stream;
      
      // Создаём AudioContext для визуализации
      audioContextRef.current = new AudioContext();
      analyserRef.current = audioContextRef.current.createAnalyser();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);
      analyserRef.current.fftSize = 256;
      
      analyzeVolume();
      setIsListening(true);
      setSphereColor('listening');
      setStatus('Слушаю...');
      setTranscript('');
      
      // Используем Web Speech API
      console.log('[JIRO] Using Web Speech API');
      useWhisperRef.current = false;
      shouldRestartRef.current = true;
      isListeningRef.current = true;
      
      if (!recognitionRef.current) {
        setStatus('Распознавание речи недоступно');
        return;
      }
      
      try {
        recognitionRef.current.start();
      } catch (e) {
        console.log('[JIRO] Recognition might be running, restarting...');
        recognitionRef.current.stop();
        setTimeout(() => {
          if (recognitionRef.current) {
            recognitionRef.current.start();
          }
        }, 100);
      }
      
    } catch (error) {
      console.error('[JIRO] Microphone error:', error);
      setStatus('Нет доступа к микрофону');
      shouldRestartRef.current = false;
      isListeningRef.current = false;
      useWhisperRef.current = false;
    }
  };

  // Остановить прослушивание
  const stopListening = useCallback(() => {
    console.log('[JIRO] stopListening called');
    
    // Отключаем перезапуск
    shouldRestartRef.current = false;
    isListeningRef.current = false;
    
    // Останавливаем распознавание речи Web Speech API
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch (e) {
        console.log('[JIRO] Recognition already stopped');
      }
    }
    
    // Останавливаем все аудио треки
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        track.stop();
        track.enabled = false;
      });
      streamRef.current = null;
    }
    
    // Останавливаем анализ громкости
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    
    // Закрываем аудио контекст
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(console.error);
      audioContextRef.current = null;
    }
    
    analyserRef.current = null;
    useWhisperRef.current = false;
    setIsListening(false);
    setVolume(0);
    setTranscript('');
  }, []);

  // Переключение паузы
  const togglePause = useCallback(() => {
    if (isPaused) {
      // Снимаем с паузы
      setIsPaused(false);
      setStatus('Нажмите на микрофон');
      speak('JIRO активирован');
    } else {
      // Ставим на паузу
      setIsPaused(true);
      stopListening();
      setStatus('На паузе');
      speak('JIRO на паузе');
      
      // Останавливаем синтез речи
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
  }, [isPaused, stopListening, speak]);

  // Определяем цвета сферы
  const getSphereColors = () => {
    switch (sphereColor) {
      case 'listening': return { main: '#06b6d4', glow: 'rgba(6,182,212,0.4)', particle: '#22d3ee' };
      case 'thinking': return { main: '#a855f7', glow: 'rgba(168,85,247,0.4)', particle: '#c084fc' };
      case 'safe': return { main: '#22c55e', glow: 'rgba(34,197,94,0.4)', particle: '#4ade80' };
      case 'danger': return { main: '#ef4444', glow: 'rgba(239,68,68,0.5)', particle: '#f87171' };
      case 'speaking': return { main: '#3b82f6', glow: 'rgba(59,130,246,0.4)', particle: '#60a5fa' };
      default: return { main: '#06b6d4', glow: 'rgba(6,182,212,0.2)', particle: '#67e8f9' };
    }
  };
  const colors = getSphereColors();

  // Генерация точек на сфере (Fibonacci sphere)
  const spherePoints = (() => {
    const points: Array<{x: number; y: number; z: number; size: number}> = [];
    const n = 200;
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const radius = Math.sqrt(1 - y * y);
      const theta = goldenAngle * i;
      const x = Math.cos(theta) * radius;
      const z = Math.sin(theta) * radius;
      const size = 1.5 + (z + 1) * 1;
      points.push({ x, y, z, size });
    }
    return points;
  })();

  // Анимация вращения сферы
  const [rotation, setRotation] = useState(0);
  useEffect(() => {
    let frame: number;
    const animate = () => {
      setRotation(prev => prev + (isListening ? 1.5 : isThinking ? 2.5 : 0.3));
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [isListening, isThinking]);

  return (
    <div className="min-h-screen bg-black flex flex-col relative overflow-hidden">
      {/* Глобальные стили */}
      <style>{`
        @keyframes floatBg0 { 0%,100% { transform: translateY(0) translateX(0); } 50% { transform: translateY(-40px) translateX(20px); } }
        @keyframes floatBg1 { 0%,100% { transform: translateY(0) translateX(0); } 50% { transform: translateY(30px) translateX(-25px); } }
        @keyframes floatBg2 { 0%,100% { transform: translateY(0) translateX(0); } 50% { transform: translateY(-20px) translateX(-15px); } }
        @keyframes pulseRing { 0% { transform: scale(1); opacity: 0.4; } 100% { transform: scale(2.5); opacity: 0; } }
        @keyframes breathe { 0%,100% { transform: scale(1); } 50% { transform: scale(1.03); } }
      `}</style>

      {/* Фоновые частицы (статичные, без мерцания) */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {[...Array(40)].map((_, i) => (
          <div key={i} className="absolute rounded-full"
            style={{
              width: `${1 + Math.random() * 2}px`,
              height: `${1 + Math.random() * 2}px`,
              background: colors.particle,
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              opacity: 0.2,
              animation: `floatBg${i % 3} ${4 + Math.random() * 6}s ease-in-out infinite`,
              animationDelay: `${Math.random() * 4}s`,
            }}
          />
        ))}
      </div>

      {/* Активные таймеры */}
      {activeTimers.length > 0 && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-30 flex flex-col gap-2">
          {activeTimers.map(timer => {
            const mins = Math.floor(timer.remaining / 60);
            const secs = timer.remaining % 60;
            const ts = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
            return (
              <div key={timer.id} onClick={() => setShowRemindersAlarms(true)}
                className="flex items-center gap-2 px-3 py-1.5 bg-orange-600/80 backdrop-blur rounded-full text-white cursor-pointer text-sm">
                <svg className="w-4 h-4 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="font-mono font-bold">{ts}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Индикатор переводчика */}
      {isTranslatorMode && !showTranslatorSettings && (
        <div className="fixed top-4 right-4 z-30">
          <button onClick={() => setShowTranslatorSettings(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600/80 backdrop-blur rounded-full text-white text-xs">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
            </svg>
            {translatorSourceLang.toUpperCase()} → {translatorTargetLang.toUpperCase()}
          </button>
        </div>
      )}

      {/* === ВЕРХНЯЯ ЧАСТЬ: Логотип === */}
      <div className="text-center pt-6 pb-2 z-10">
        <h1 className="text-3xl md:text-4xl font-bold tracking-[0.3em]">
          <span className="bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">JIRO</span>
        </h1>
        {userName && <p className="text-cyan-400/60 text-[10px] mt-0.5">{userName}</p>}
      </div>

      {/* === ЦЕНТР: Сфера из частиц === */}
      <div className="flex-1 flex flex-col items-center justify-center z-10 px-4">
        <div className="relative" style={{ width: '280px', height: '280px' }}>
          
          {/* Пульсирующие кольца при активности */}
          {(isListening || isThinking || sphereColor === 'speaking') && [...Array(3)].map((_, i) => (
            <div key={`ring-${i}`} className="absolute rounded-full pointer-events-none"
              style={{
                inset: `-${20 + i * 20}px`,
                border: `1px solid ${colors.main}`,
                animation: `pulseRing ${2 + i * 0.5}s ease-out infinite`,
                animationDelay: `${i * 0.4}s`,
              }} />
          ))}

          {/* Контейнер сферы */}
          <div className="absolute inset-0 flex items-center justify-center"
            style={{ animation: 'breathe 4s ease-in-out infinite', perspective: '800px' }}>
            
            {/* Частицы сферы */}
            <div className="relative" style={{ width: '240px', height: '240px' }}>
              {spherePoints.map((point, i) => {
                const rad = rotation * Math.PI / 180;
                const cosR = Math.cos(rad);
                const sinR = Math.sin(rad);
                const rx = point.x * cosR - point.z * sinR;
                const rz = point.x * sinR + point.z * cosR;
                const scale = (rz + 1.5) / 2.5;
                const px = rx * 110 + 120;
                const py = point.y * 110 + 120;
                const opacity = 0.15 + scale * 0.75;
                const sz = point.size * scale * (1 + volume * 0.6);
                
                return (
                  <div key={i} className="absolute rounded-full"
                    style={{
                      width: `${sz}px`,
                      height: `${sz}px`,
                      left: `${px}px`,
                      top: `${py}px`,
                      transform: 'translate(-50%, -50%)',
                      background: colors.particle,
                      opacity: opacity,
                      boxShadow: scale > 0.7 ? `0 0 ${4 * scale}px ${colors.particle}` : 'none',
                      transition: 'background 0.5s ease, box-shadow 0.5s ease',
                    }}
                  />
                );
              })}
              
              {/* Внутреннее свечение сферы */}
              <div className="absolute rounded-full pointer-events-none"
                style={{
                  inset: '40px',
                  background: `radial-gradient(circle at 40% 35%, ${colors.main}18, transparent 70%)`,
                  boxShadow: `inset 0 0 60px ${colors.glow}`,
                  transition: 'box-shadow 0.5s ease',
                }} />
              
              {/* Центральная иконка состояния */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                {isThinking ? (
                  <div className="flex gap-1.5">
                    {[0, 1, 2].map(i => (
                      <div key={i} className="w-2.5 h-2.5 rounded-full"
                        style={{
                          background: colors.main,
                          boxShadow: `0 0 8px ${colors.main}`,
                          animation: `floatBg0 0.6s ease-in-out infinite`,
                          animationDelay: `${i * 0.15}s`
                        }} />
                    ))}
                  </div>
                ) : isListening ? (
                  <div className="flex items-end gap-1 h-10">
                    {[0,1,2,3,4,5,6].map(i => (
                      <div key={i} className="w-1 rounded-full transition-all duration-75"
                        style={{
                          background: `linear-gradient(to top, ${colors.main}, ${colors.particle})`,
                          height: `${6 + volume * 60 + Math.sin(Date.now()/150 + i * 0.8) * 10}px`,
                          boxShadow: `0 0 4px ${colors.main}`,
                        }} />
                    ))}
                  </div>
                ) : sphereColor === 'danger' ? (
                  <svg className="w-10 h-10 drop-shadow-lg" fill="none" stroke={colors.main} viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                ) : sphereColor === 'safe' ? (
                  <svg className="w-10 h-10 drop-shadow-lg" fill="none" stroke={colors.main} viewBox="0 0 24 24" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Статус-текст под сферой */}
        <div className="mt-6 text-center max-w-md">
          {status !== 'Нажмите на микрофон' && status !== 'Готово' && (
            <p className={`text-sm leading-relaxed transition-all duration-300 ${
              sphereColor === 'danger' ? 'text-red-400' : 
              sphereColor === 'safe' ? 'text-green-400' : 
              isListening ? 'text-cyan-400' : 'text-gray-300'
            }`}>
              {status}
            </p>
          )}
          {transcript && isListening && (
            <p className="text-cyan-400/50 text-xs mt-1 italic">"{transcript}"</p>
          )}
        </div>
      </div>

      {/* === НИЖНЯЯ ЧАСТЬ: Микрофон + Управление === */}
      <div className="flex-shrink-0 z-10 pb-8 pt-4 flex flex-col items-center gap-3">
        {/* Громкость */}
        {showVolumeSlider && (
          <div className="w-full max-w-xs px-4 mb-2">
            <div className="bg-gray-900/90 backdrop-blur border border-gray-800 rounded-xl p-3">
              <div className="flex items-center gap-2">
                <svg className={`w-4 h-4 ${jiroVolume === 0 ? 'text-red-400' : 'text-cyan-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M12 6v12m0-12l-4 4H4v4h4l4 4" />
                </svg>
                <input type="range" min="0" max="100" value={jiroVolume}
                  onChange={(e) => setVolumeLevel(Number(e.target.value))}
                  className="flex-1 h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-cyan-500" />
                <span className="text-cyan-400 text-xs w-8 text-right">{jiroVolume}%</span>
              </div>
            </div>
          </div>
        )}

        {/* Кнопки управления */}
        <div className="flex items-center gap-5">
          {/* Кнопка громкости */}
          <button onClick={() => setShowVolumeSlider(!showVolumeSlider)}
            className="w-10 h-10 rounded-full bg-gray-900/80 border border-gray-800 flex items-center justify-center text-gray-500 hover:text-cyan-400 hover:border-cyan-500/30 transition-all">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M12 6v12m0-12l-4 4H4v4h4l4 4" />
            </svg>
          </button>

          {/* Кнопка микрофона (маленькая) */}
          <button
            onClick={isListening ? stopListening : startListening}
            disabled={isPaused}
            className={`relative w-14 h-14 rounded-full transition-all duration-300 flex items-center justify-center ${
              isPaused
                ? 'bg-gray-800 border-2 border-gray-700 cursor-not-allowed opacity-40'
                : isListening
                  ? 'bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/40 scale-105'
                  : 'bg-gray-900 border-2 border-gray-700 hover:border-cyan-500/50 hover:shadow-lg hover:shadow-cyan-500/20 active:scale-95'
            }`}
          >
            {isPaused ? (
              <svg className="w-5 h-5 text-gray-500" fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            ) : (
              <svg className={`w-5 h-5 transition-colors ${isListening ? 'text-white' : 'text-gray-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            )}
            {isListening && <div className="absolute inset-0 rounded-full border-2 border-cyan-400/40 animate-ping" />}
          </button>

          {/* Кнопка паузы */}
          <button onClick={togglePause}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
              isPaused
                ? 'bg-green-500/15 border border-green-500/30 text-green-400 hover:bg-green-500/25'
                : 'bg-gray-900/80 border border-gray-800 text-gray-500 hover:text-yellow-400 hover:border-yellow-500/30'
            }`}>
            {isPaused ? (
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
            ) : (
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="4" width="4" height="16" rx="1" />
                <rect x="14" y="4" width="4" height="16" rx="1" />
              </svg>
            )}
          </button>
        </div>

        {/* Подпись */}
        <p className="text-gray-600 text-[10px] tracking-widest uppercase">
          {isPaused ? 'На паузе' : isListening ? 'Слушаю...' : device.name}
        </p>
      </div>

      {/* Мини-плеер */}
      {currentTrack && (
        <div className="fixed bottom-24 left-4 bg-gray-900/95 backdrop-blur border border-cyan-500/20 rounded-xl p-2.5 flex items-center gap-2 z-20 max-w-[220px]">
          <button onClick={() => setIsPlaying(!isPlaying)}
            className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-full bg-cyan-500/20 text-cyan-400">
            {isPlaying ? (
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
            ) : (
              <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
            )}
          </button>
          <div className="flex-1 min-w-0">
            <p className="text-white text-xs font-medium truncate">{currentTrack.name}</p>
            <p className="text-gray-500 text-[10px] truncate">{currentTrack.artist}</p>
          </div>
          <button onClick={() => { setCurrentTrack(null); setIsPlaying(false); if(audioPlayerRef.current){audioPlayerRef.current.pause();audioPlayerRef.current.src='';} }}
            className="p-1 text-gray-500 hover:text-white">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
      )}

      {/* Аудио плеер */}
      <audio ref={audioPlayerRef} onEnded={() => setIsPlaying(false)} className="hidden" />

      {/* Модальные окна */}
      <MusicLibrary isOpen={showMusicLibrary} onClose={() => setShowMusicLibrary(false)} tracks={musicTracks} setTracks={setMusicTracks} currentTrack={currentTrack} setCurrentTrack={setCurrentTrack} isPlaying={isPlaying} setIsPlaying={setIsPlaying} audioRef={audioPlayerRef} />

      {showTranslatorSettings && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-gray-900 border border-cyan-500/30 rounded-2xl p-6 max-w-md w-full">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold text-cyan-400">Переводчик</h2>
              <button onClick={() => setShowTranslatorSettings(false)} className="p-2 hover:bg-gray-800 rounded-lg text-gray-400 hover:text-white">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="space-y-3">
              <select value={translatorSourceLang} onChange={(e) => setTranslatorSourceLang(e.target.value)} className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:border-cyan-500 focus:outline-none">
                <option value="ru">Русский</option><option value="en">Английский</option><option value="uz">Узбекский</option><option value="es">Испанский</option><option value="fr">Французский</option><option value="de">Немецкий</option><option value="zh">Китайский</option><option value="ja">Японский</option><option value="ko">Корейский</option><option value="ar">Арабский</option><option value="tr">Турецкий</option>
              </select>
              <div className="flex justify-center">
                <button onClick={() => { const t=translatorSourceLang; setTranslatorSourceLang(translatorTargetLang); setTranslatorTargetLang(t); }} className="p-2 bg-gray-800 hover:bg-gray-700 rounded-full text-cyan-400">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" /></svg>
                </button>
              </div>
              <select value={translatorTargetLang} onChange={(e) => setTranslatorTargetLang(e.target.value)} className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:border-cyan-500 focus:outline-none">
                <option value="en">Английский</option><option value="ru">Русский</option><option value="uz">Узбекский</option><option value="es">Испанский</option><option value="fr">Французский</option><option value="de">Немецкий</option><option value="zh">Китайский</option><option value="ja">Японский</option><option value="ko">Корейский</option><option value="ar">Арабский</option><option value="tr">Турецкий</option>
              </select>
            </div>
            <div className="mt-4 flex gap-3">
              <button onClick={() => { setIsTranslatorMode(false); setShowTranslatorSettings(false); speak('Переводчик выключен'); }} className="flex-1 py-3 rounded-lg bg-gray-800 text-gray-400 hover:bg-gray-700">Выключить</button>
              <button onClick={() => setShowTranslatorSettings(false)} className="flex-1 py-3 rounded-lg bg-cyan-600 text-white hover:bg-cyan-500">Начать</button>
            </div>
          </div>
        </div>
      )}

      <TranslatorMode isOpen={showAdvancedTranslator} onClose={() => setShowAdvancedTranslator(false)} groqApiKey={API_KEY} />
      <RemindersAlarms isOpen={showRemindersAlarms} onClose={() => setShowRemindersAlarms(false)} onSpeak={speak} />
    </div>
  );
}
