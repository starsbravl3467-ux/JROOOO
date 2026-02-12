import { useState, useRef, useEffect, useCallback } from 'react';

interface Track {
  id: string;
  name: string;
  artist: string;
  genre: string;
  file: Blob;
  duration: number;
}

interface TrackMeta {
  id: string;
  name: string;
  artist: string;
  genre: string;
  duration: number;
}

interface MusicLibraryProps {
  isOpen: boolean;
  onClose: () => void;
  tracks: TrackMeta[];
  setTracks: (tracks: TrackMeta[]) => void;
  currentTrack: TrackMeta | null;
  setCurrentTrack: (track: TrackMeta | null) => void;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  audioRef: React.RefObject<HTMLAudioElement | null>;
}

const DB_NAME = 'JiroMusicDB';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
  });
}

async function saveTrackToDB(track: Track): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(track);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

async function getTrackFromDB(id: string): Promise<Track | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(id);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result || null);
  });
}

async function deleteTrackFromDB(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(id);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
}

async function getAllTracksFromDB(): Promise<Track[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result || []);
  });
}

export default function MusicLibrary({
  isOpen,
  onClose,
  tracks,
  setTracks,
  currentTrack,
  setCurrentTrack,
  isPlaying,
  setIsPlaying,
  audioRef
}: MusicLibraryProps) {
  const [dragOver, setDragOver] = useState(false);
  const [editingTrack, setEditingTrack] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', artist: '', genre: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Загрузка треков из IndexedDB при монтировании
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
        setTracks(metas);
      } catch (e) {
        console.error('Failed to load tracks:', e);
      }
    };
    loadTracks();
  }, [setTracks]);

  // Состояние для нового трека (форма добавления)
  const [pendingFile, setPendingFile] = useState<{ file: File; duration: number } | null>(null);
  const [newTrackForm, setNewTrackForm] = useState({ name: '', artist: '', genre: 'Другое' });
  const [showAddForm, setShowAddForm] = useState(false);

  const handleFileUpload = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    
    setLoading(true);
    setError(null);

    try {
      const file = files[0]; // Берём только первый файл для формы
      
      if (!file.type.startsWith('audio/')) {
        setError('Пожалуйста, выберите аудиофайл');
        setLoading(false);
        return;
      }

      // Создаём URL для аудио чтобы получить длительность
      const audioUrl = URL.createObjectURL(file);
      const audio = new Audio(audioUrl);

      const duration = await new Promise<number>((resolve) => {
        audio.onloadedmetadata = () => {
          resolve(audio.duration);
          URL.revokeObjectURL(audioUrl);
        };
        audio.onerror = () => {
          resolve(0);
          URL.revokeObjectURL(audioUrl);
        };
      });

      // Предзаполняем форму на основе имени файла
      const fileName = file.name.replace(/\.[^/.]+$/, '');
      const parts = fileName.split(' - ');
      
      setNewTrackForm({
        name: parts.length > 1 ? parts[1].trim() : fileName,
        artist: parts.length > 1 ? parts[0].trim() : '',
        genre: 'Другое'
      });
      
      setPendingFile({ file, duration });
      setShowAddForm(true);
      setLoading(false);
    } catch (e) {
      console.error('Upload error:', e);
      setError('Ошибка при загрузке файла');
      setLoading(false);
    }
  }, []);

  // Сохранение нового трека
  const saveNewTrack = async () => {
    if (!pendingFile) return;
    if (!newTrackForm.name.trim()) {
      setError('Введите название трека');
      return;
    }
    
    setLoading(true);
    setError(null);

    try {
      const trackId = Date.now().toString() + '_' + Math.random().toString(36).substr(2, 9);

      const track: Track = {
        id: trackId,
        name: newTrackForm.name.trim(),
        artist: newTrackForm.artist.trim() || 'Неизвестный',
        genre: newTrackForm.genre,
        file: pendingFile.file,
        duration: pendingFile.duration
      };

      // Сохраняем в IndexedDB
      await saveTrackToDB(track);

      const newTrackMeta: TrackMeta = {
        id: track.id,
        name: track.name,
        artist: track.artist,
        genre: track.genre,
        duration: track.duration
      };

      setTracks([...tracks, newTrackMeta]);
      
      // Сбрасываем форму
      setPendingFile(null);
      setNewTrackForm({ name: '', artist: '', genre: 'Другое' });
      setShowAddForm(false);
    } catch (e) {
      console.error('Save error:', e);
      setError('Ошибка при сохранении трека');
    } finally {
      setLoading(false);
    }
  };

  // Отмена добавления
  const cancelAddTrack = () => {
    setPendingFile(null);
    setNewTrackForm({ name: '', artist: '', genre: 'Другое' });
    setShowAddForm(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFileUpload(e.dataTransfer.files);
  };

  const deleteTrack = async (id: string) => {
    try {
      if (currentTrack?.id === id) {
        setCurrentTrack(null);
        setIsPlaying(false);
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.src = '';
        }
      }
      await deleteTrackFromDB(id);
      setTracks(tracks.filter(t => t.id !== id));
    } catch (e) {
      console.error('Delete error:', e);
    }
  };

  const playTrack = async (trackMeta: TrackMeta) => {
    try {
      const track = await getTrackFromDB(trackMeta.id);
      if (track && audioRef.current) {
        const url = URL.createObjectURL(track.file);
        audioRef.current.src = url;
        audioRef.current.play();
        setCurrentTrack(trackMeta);
        setIsPlaying(true);
      }
    } catch (e) {
      console.error('Play error:', e);
    }
  };

  const startEdit = (track: TrackMeta) => {
    setEditingTrack(track.id);
    setEditForm({ name: track.name, artist: track.artist, genre: track.genre });
  };

  const saveEdit = async (id: string) => {
    try {
      const track = await getTrackFromDB(id);
      if (track) {
        const updatedTrack = { ...track, ...editForm };
        await saveTrackToDB(updatedTrack);
        setTracks(tracks.map(t => 
          t.id === id ? { ...t, ...editForm } : t
        ));
      }
      setEditingTrack(null);
    } catch (e) {
      console.error('Save error:', e);
    }
  };

  const formatDuration = (seconds: number) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const genres = ['Phonk', 'Rock', 'Hip-Hop', 'Pop', 'Jazz', 'Electronic', 'Lo-Fi', 'Classical', 'Metal', 'R&B', 'Anime', 'K-Pop', 'Rap', 'Другое'];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm\" onClick={onClose} />
      
      <div className="relative w-full max-w-2xl max-h-[80vh] bg-gray-900 border border-cyan-500/30 rounded-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-cyan-500/20 flex items-center justify-between flex-shrink-0">
          <h2 className="text-xl font-bold text-white">Музыкальная библиотека</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto flex-1">
          {/* Форма добавления нового трека */}
          {showAddForm && pendingFile && (
            <div className="mb-4 p-4 bg-gray-800/80 border border-cyan-500/30 rounded-xl">
              <h3 className="text-lg font-medium text-cyan-400 mb-4">Добавить трек</h3>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-gray-400 text-sm mb-1">
                    Название трека <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={newTrackForm.name}
                    onChange={(e) => setNewTrackForm({ ...newTrackForm, name: e.target.value })}
                    placeholder="Например: Night Drive"
                    className="w-full px-4 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:border-cyan-500 focus:outline-none"
                    autoFocus
                  />
                  <p className="text-gray-500 text-xs mt-1">Это имя будет использоваться для голосовых команд</p>
                </div>
                
                <div>
                  <label className="block text-gray-400 text-sm mb-1">Исполнитель</label>
                  <input
                    type="text"
                    value={newTrackForm.artist}
                    onChange={(e) => setNewTrackForm({ ...newTrackForm, artist: e.target.value })}
                    placeholder="Например: DVRST"
                    className="w-full px-4 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                
                <div>
                  <label className="block text-gray-400 text-sm mb-1">Жанр</label>
                  <select
                    value={newTrackForm.genre}
                    onChange={(e) => setNewTrackForm({ ...newTrackForm, genre: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white focus:border-cyan-500 focus:outline-none"
                  >
                    {genres.map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                </div>
              </div>
              
              <div className="flex gap-3 mt-4">
                <button
                  onClick={cancelAddTrack}
                  className="flex-1 py-2.5 bg-gray-700 hover:bg-gray-600 rounded-lg text-gray-300 transition-colors"
                >
                  Отмена
                </button>
                <button
                  onClick={saveNewTrack}
                  disabled={!newTrackForm.name.trim() || loading}
                  className="flex-1 py-2.5 bg-cyan-600 hover:bg-cyan-500 disabled:bg-gray-700 disabled:text-gray-500 rounded-lg text-white transition-colors"
                >
                  {loading ? 'Сохранение...' : 'Сохранить'}
                </button>
              </div>
            </div>
          )}

          {/* Upload Area */}
          {!showAddForm && (
            <div
              className={`border-2 border-dashed rounded-xl p-8 text-center mb-4 transition-colors cursor-pointer ${
                dragOver ? 'border-cyan-400 bg-cyan-500/10' : 'border-gray-600 hover:border-gray-500'
              } ${loading ? 'opacity-50 pointer-events-none' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              {loading ? (
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 border-4 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin mb-3" />
                  <p className="text-gray-400">Загрузка...</p>
                </div>
              ) : (
                <>
                  <svg className="w-12 h-12 mx-auto mb-3 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                  </svg>
                  <p className="text-gray-400 mb-1">Перетащите аудиофайл сюда</p>
                  <p className="text-gray-500 text-sm">или нажмите для выбора</p>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => handleFileUpload(e.target.files)}
              />
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 bg-red-500/20 border border-red-500/50 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Track List */}
          {tracks.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>Библиотека пуста</p>
              <p className="text-sm mt-1">Загрузите музыку, чтобы JIRO мог её воспроизводить</p>
            </div>
          ) : (
            <div className="space-y-2">
              {tracks.map((track) => (
                <div
                  key={track.id}
                  className={`p-3 rounded-xl border transition-all ${
                    currentTrack?.id === track.id
                      ? 'bg-cyan-500/20 border-cyan-500/50'
                      : 'bg-gray-800/50 border-gray-700 hover:border-gray-600'
                  }`}
                >
                  {editingTrack === track.id ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        placeholder="Название"
                        className="w-full px-3 py-1.5 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm"
                      />
                      <input
                        type="text"
                        value={editForm.artist}
                        onChange={(e) => setEditForm({ ...editForm, artist: e.target.value })}
                        placeholder="Исполнитель"
                        className="w-full px-3 py-1.5 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm"
                      />
                      <select
                        value={editForm.genre}
                        onChange={(e) => setEditForm({ ...editForm, genre: e.target.value })}
                        className="w-full px-3 py-1.5 bg-gray-700 border border-gray-600 rounded-lg text-white text-sm"
                      >
                        {genres.map(g => <option key={g} value={g}>{g}</option>)}
                      </select>
                      <div className="flex gap-2">
                        <button
                          onClick={() => saveEdit(track.id)}
                          className="flex-1 py-1.5 bg-cyan-600 hover:bg-cyan-500 rounded-lg text-white text-sm"
                        >
                          Сохранить
                        </button>
                        <button
                          onClick={() => setEditingTrack(null)}
                          className="flex-1 py-1.5 bg-gray-600 hover:bg-gray-500 rounded-lg text-white text-sm"
                        >
                          Отмена
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => currentTrack?.id === track.id ? setIsPlaying(!isPlaying) : playTrack(track)}
                        className="w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-full bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400"
                      >
                        {currentTrack?.id === track.id && isPlaying ? (
                          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                            <rect x="6" y="4" width="4" height="16" />
                            <rect x="14" y="4" width="4" height="16" />
                          </svg>
                        ) : (
                          <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        )}
                      </button>
                      
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-medium truncate">{track.name}</p>
                        <p className="text-gray-400 text-sm truncate">{track.artist}</p>
                      </div>
                      
                      <span className="px-2 py-0.5 bg-gray-700 rounded text-xs text-gray-300">
                        {track.genre}
                      </span>
                      
                      <span className="text-gray-500 text-sm">
                        {formatDuration(track.duration)}
                      </span>
                      
                      <button
                        onClick={() => startEdit(track)}
                        className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                        </svg>
                      </button>
                      
                      <button
                        onClick={() => deleteTrack(track.id)}
                        className="p-2 hover:bg-red-500/20 rounded-lg text-gray-400 hover:text-red-400"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Now Playing */}
        {currentTrack && (
          <div className="p-4 border-t border-cyan-500/20 bg-gray-800/50 flex-shrink-0">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="w-12 h-12 flex items-center justify-center rounded-full bg-cyan-500 hover:bg-cyan-400 text-white"
              >
                {isPlaying ? (
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                    <rect x="6" y="4" width="4" height="16" />
                    <rect x="14" y="4" width="4" height="16" />
                  </svg>
                ) : (
                  <svg className="w-6 h-6 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>
              <div className="flex-1 min-w-0">
                <p className="text-white font-medium truncate">{currentTrack.name}</p>
                <p className="text-gray-400 text-sm truncate">{currentTrack.artist}</p>
              </div>
              <button
                onClick={() => { 
                  setCurrentTrack(null); 
                  setIsPlaying(false);
                  if (audioRef.current) {
                    audioRef.current.pause();
                    audioRef.current.src = '';
                  }
                }}
                className="p-2 hover:bg-gray-700 rounded-lg text-gray-400 hover:text-white"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Экспорт функции для воспроизведения трека из ChatInterface
export async function playTrackById(id: string, audioRef: React.RefObject<HTMLAudioElement | null>): Promise<boolean> {
  try {
    const track = await getTrackFromDB(id);
    if (track && audioRef.current) {
      const url = URL.createObjectURL(track.file);
      audioRef.current.src = url;
      await audioRef.current.play();
      return true;
    }
    return false;
  } catch (e) {
    console.error('Play error:', e);
    return false;
  }
}

export { getTrackFromDB, getAllTracksFromDB };
export type { Track, TrackMeta };
