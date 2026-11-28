import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Disc3,
  Edit3,
  FolderPlus,
  HardDrive,
  Heart,
  ListMusic,
  Music,
  Pause,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {ImportDropzone} from './components/ImportDropzone';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PlayerDeck} from './components/PlayerDeck';
import {PlaylistsView} from './components/PlaylistsView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {TrackRow} from './components/TrackRow';
import {usePWAInstall} from './hooks/usePWAInstall';
import type {Playlist, RepeatMode, TrackMeta} from './types/audio';
import {
  createSampleWavTracks,
  extractAudioMetadata,
  formatBytes,
  formatTime,
} from './utils/audioMetadata';
import {
  addTrackRecord,
  deletePlaylistById,
  deleteTrackRecord,
  getAllPlaylists,
  getAllTracksMeta,
  getStorageEstimate,
  getTrackAudioBlob,
  requestPersistentStorage,
  savePlaylist,
  updateTrackRecord,
} from './utils/db';

type DesktopSection = 'library' | 'playlists' | 'favorites' | 'storage';
type MobileTab = 'library' | 'player' | 'playlists';

export default function App() {
  const {isInstalled} = usePWAInstall();

  const [tracks, setTracks] = useState<TrackMeta[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [isLoadingLibrary, setIsLoadingLibrary] = useState(true);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{done: number; total: number} | null>(null);
  const [storageInfo, setStorageInfo] = useState<{usage: number; quota: number} | null>(null);
  const [isPersisted, setIsPersisted] = useState(false);

  // Navigation & Filters
  const [desktopSection, setDesktopSection] = useState<DesktopSection>('library');
  const [mobileTab, setMobileTab] = useState<MobileTab>('library');
  const [libraryFilter, setLibraryFilter] = useState<'all' | 'favorites'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Playback State
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeBlobUrlRef = useRef<string | null>(null);
  const quickFileInputRef = useRef<HTMLInputElement | null>(null);

  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  // Sleep Timer
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);
  const [sleepEndOfTrack, setSleepEndOfTrack] = useState(false);

  // Track Menu / Edit Modal
  const [menuTrack, setMenuTrack] = useState<TrackMeta | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [editingArtist, setEditingArtist] = useState('');
  const [isEditingMeta, setIsEditingMeta] = useState(false);

  const refreshStorageInfo = useCallback(async () => {
    const est = await getStorageEstimate();
    setStorageInfo(est);
  }, []);

  const hydrateLibrary = useCallback(async () => {
    try {
      const [loadedTracks, loadedPlaylists] = await Promise.all([
        getAllTracksMeta(),
        getAllPlaylists(),
      ]);
      setTracks((prev) => {
        prev.forEach((t) => {
          if (t.coverUrl) URL.revokeObjectURL(t.coverUrl);
        });
        return loadedTracks;
      });
      setPlaylists(loadedPlaylists);
      setQueueIds((prev) => {
        if (prev.length > 0) {
          const valid = prev.filter((id) => loadedTracks.some((t) => t.id === id));
          if (valid.length > 0) return valid;
        }
        return loadedTracks.map((t) => t.id);
      });
      await refreshStorageInfo();
    } finally {
      setIsLoadingLibrary(false);
    }
  }, [refreshStorageInfo]);

  useEffect(() => {
    hydrateLibrary();
    requestPersistentStorage().then(setIsPersisted);

    return () => {
      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
      }
    };
  }, [hydrateLibrary]);

  const currentTrack = useMemo(
    () => tracks.find((t) => t.id === currentTrackId) || null,
    [tracks, currentTrackId]
  );

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tracks.filter((t) => {
      if (libraryFilter === 'favorites' || desktopSection === 'favorites') {
        if (!t.favorite) return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
      );
    });
  }, [tracks, libraryFilter, desktopSection, searchQuery]);

  const playTrackById = useCallback(
    async (trackId: string, customQueue?: string[]) => {
      const audio = audioRef.current;
      if (!audio) return;
      setPlaybackError(null);

      if (customQueue && customQueue.length > 0) {
        setQueueIds(customQueue);
      } else if (queueIds.length === 0) {
        setQueueIds(tracks.map((t) => t.id));
      }

      if (trackId === currentTrackId && activeBlobUrlRef.current) {
        if (audio.paused) {
          try {
            await audio.play();
            setIsPlaying(true);
          } catch {
            setPlaybackError('Не вдалося відтворити цей аудіофайл у поточному браузері.');
          }
        } else {
          audio.pause();
          setIsPlaying(false);
        }
        return;
      }

      const blob = await getTrackAudioBlob(trackId);
      if (!blob) {
        setPlaybackError('Аудіофайл не знайдено в локальній пам’яті.');
        return;
      }

      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(blob);
      activeBlobUrlRef.current = nextUrl;

      setCurrentTrackId(trackId);
      setCurrentTime(0);
      audio.src = nextUrl;
      audio.playbackRate = playbackRate;

      try {
        await audio.play();
        setIsPlaying(true);
        const meta = tracks.find((t) => t.id === trackId);
        if (meta) {
          await updateTrackRecord(trackId, {playCount: (meta.playCount || 0) + 1});
        }
      } catch {
        setIsPlaying(false);
        setPlaybackError(
          'Формат цього файлу не підтримується iOS Safari (спробуйте MP3, M4A, AAC або WAV).'
        );
      }
    },
    [currentTrackId, playbackRate, queueIds.length, tracks]
  );

  const handleTogglePlay = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!currentTrackId) {
      if (filteredTracks.length > 0) {
        await playTrackById(
          filteredTracks[0].id,
          filteredTracks.map((t) => t.id)
        );
      }
      return;
    }
    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setPlaybackError('Натисніть ще раз для початку відтворення.');
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrackId, filteredTracks, playTrackById]);

  const handleNext = useCallback(
    async (isAutoEnded = false) => {
      if (isAutoEnded && sleepEndOfTrack) {
        setSleepEndOfTrack(false);
        setIsPlaying(false);
        return;
      }
      const activeQueue = queueIds.filter((id) => tracks.some((t) => t.id === id));
      if (activeQueue.length === 0) return;

      if (isAutoEnded && repeatMode === 'one' && currentTrackId) {
        const audio = audioRef.current;
        if (audio) {
          audio.currentTime = 0;
          await audio.play().catch(() => {});
          setIsPlaying(true);
        }
        return;
      }

      if (shuffle && activeQueue.length > 1) {
        const candidates = activeQueue.filter((id) => id !== currentTrackId);
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        await playTrackById(pick);
        return;
      }

      const idx = currentTrackId ? activeQueue.indexOf(currentTrackId) : -1;
      const nextIdx = idx + 1;
      if (nextIdx < activeQueue.length) {
        await playTrackById(activeQueue[nextIdx]);
      } else if (repeatMode === 'all' || !isAutoEnded) {
        await playTrackById(activeQueue[0]);
      } else {
        setIsPlaying(false);
      }
    },
    [currentTrackId, playTrackById, queueIds, repeatMode, shuffle, sleepEndOfTrack, tracks]
  );

  const handlePrev = useCallback(async () => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    const activeQueue = queueIds.filter((id) => tracks.some((t) => t.id === id));
    if (activeQueue.length === 0) return;
    const idx = currentTrackId ? activeQueue.indexOf(currentTrackId) : 0;
    const prevIdx = (idx - 1 + activeQueue.length) % activeQueue.length;
    await playTrackById(activeQueue[prevIdx]);
  }, [currentTrackId, playTrackById, queueIds, tracks]);

  const handleSeek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = seconds;
    setCurrentTime(seconds);
  }, []);

  const handleCycleRate = useCallback(() => {
    const rates = [1.0, 1.25, 1.5, 0.75];
    const next = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  }, [playbackRate]);

  const handleSetSleepTimer = useCallback((value: number | 'end' | null) => {
    if (value === null) {
      setSleepSecondsLeft(null);
      setSleepEndOfTrack(false);
    } else if (value === 'end') {
      setSleepSecondsLeft(null);
      setSleepEndOfTrack(true);
    } else {
      setSleepEndOfTrack(false);
      setSleepSecondsLeft(value * 60);
    }
  }, []);

  // Sleep Timer Tick
  useEffect(() => {
    if (sleepSecondsLeft === null) return;
    const interval = window.setInterval(() => {
      setSleepSecondsLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          if (audioRef.current && !audioRef.current.paused) {
            audioRef.current.pause();
            setIsPlaying(false);
          }
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [sleepSecondsLeft]);

  // iOS Lock Screen & Control Center Media Session API
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;

    const artworkUrl = currentTrack.coverUrl || `${window.location.origin}/pwa-512x512.png`;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album || 'Хвиля',
      artwork: [
        {src: artworkUrl, sizes: '512x512', type: 'image/png'},
        {src: artworkUrl, sizes: '192x192', type: 'image/png'},
      ],
    });
  }, [currentTrack]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
  }, [isPlaying]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    ms.setActionHandler('play', () => handleTogglePlay());
    ms.setActionHandler('pause', () => handleTogglePlay());
    ms.setActionHandler('previoustrack', () => handlePrev());
    ms.setActionHandler('nexttrack', () => handleNext(false));
    ms.setActionHandler('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        handleSeek(details.seekTime);
      }
    });
    ms.setActionHandler('seekbackward', (details) => {
      const offset = details.seekOffset || 15;
      if (audioRef.current) {
        handleSeek(Math.max(0, audioRef.current.currentTime - offset));
      }
    });
    ms.setActionHandler('seekforward', (details) => {
      const offset = details.seekOffset || 15;
      if (audioRef.current) {
        handleSeek(Math.min(duration || 0, audioRef.current.currentTime + offset));
      }
    });
    return () => {
      try {
        ms.setActionHandler('play', null);
        ms.setActionHandler('pause', null);
        ms.setActionHandler('previoustrack', null);
        ms.setActionHandler('nexttrack', null);
        ms.setActionHandler('seekto', null);
        ms.setActionHandler('seekbackward', null);
        ms.setActionHandler('seekforward', null);
      } catch {
        // Ignore on browsers that throw for null handlers
      }
    };
  }, [duration, handleNext, handlePrev, handleSeek, handleTogglePlay]);

  // Import user audio files into IndexedDB
  const handleImportFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter(
        (f) =>
          f.type.startsWith('audio/') ||
          /\.(mp3|m4a|aac|wav|flac|ogg|opus|mp4)$/i.test(f.name)
      );
      if (files.length === 0) return;

      setIsImporting(true);
      setImportProgress({done: 0, total: files.length});

      try {
        await requestPersistentStorage().then(setIsPersisted);
        let firstImportedId: string | null = null;

        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const meta = await extractAudioMetadata(file);
          const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
          if (!firstImportedId) firstImportedId = id;

          await addTrackRecord({
            id,
            title: meta.title,
            artist: meta.artist,
            album: meta.album,
            duration: meta.duration,
            size: file.size,
            format: meta.format,
            mimeType: file.type || 'audio/mpeg',
            audioBlob: file,
            coverBlob: meta.coverBlob,
            addedAt: Date.now() + i,
            playCount: 0,
            favorite: false,
          });
          setImportProgress({done: i + 1, total: files.length});
        }

        await hydrateLibrary();
        if (!currentTrackId && firstImportedId) {
          setCurrentTrackId(firstImportedId);
          const blob = await getTrackAudioBlob(firstImportedId);
          if (blob && audioRef.current) {
            if (activeBlobUrlRef.current) URL.revokeObjectURL(activeBlobUrlRef.current);
            const url = URL.createObjectURL(blob);
            activeBlobUrlRef.current = url;
            audioRef.current.src = url;
          }
        }
      } finally {
        setIsImporting(false);
        setImportProgress(null);
      }
    },
    [currentTrackId, hydrateLibrary]
  );

  const handleLoadDemoTracks = useCallback(async () => {
    setIsImporting(true);
    try {
      const samples = createSampleWavTracks();
      for (const sample of samples) {
        await addTrackRecord(sample);
      }
      await hydrateLibrary();
      if (!currentTrackId && samples[0]) {
        await playTrackById(
          samples[0].id,
          samples.map((s) => s.id)
        );
      }
    } finally {
      setIsImporting(false);
    }
  }, [currentTrackId, hydrateLibrary, playTrackById]);

  const handleToggleFavorite = useCallback(
    async (id: string) => {
      const target = tracks.find((t) => t.id === id);
      if (!target) return;
      const nextFav = !target.favorite;
      setTracks((prev) => prev.map((t) => (t.id === id ? {...t, favorite: nextFav} : t)));
      await updateTrackRecord(id, {favorite: nextFav});
    },
    [tracks]
  );

  const handleDeleteTrack = useCallback(
    async (id: string) => {
      if (currentTrackId === id && audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        setIsPlaying(false);
        setCurrentTrackId(null);
      }
      await deleteTrackRecord(id);
      for (const pl of playlists) {
        if (pl.trackIds.includes(id)) {
          await savePlaylist({
            ...pl,
            trackIds: pl.trackIds.filter((tid) => tid !== id),
          });
        }
      }
      setMenuTrack(null);
      await hydrateLibrary();
    },
    [currentTrackId, hydrateLibrary, playlists]
  );

  const handleCreatePlaylist = useCallback(
    async (name: string) => {
      const pl: Playlist = {
        id: `pl-${Date.now()}`,
        name,
        trackIds: [],
        createdAt: Date.now(),
      };
      await savePlaylist(pl);
      await hydrateLibrary();
    },
    [hydrateLibrary]
  );

  const handleDeletePlaylist = useCallback(
    async (id: string) => {
      await deletePlaylistById(id);
      await hydrateLibrary();
    },
    [hydrateLibrary]
  );

  const handleAddTrackToPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl || pl.trackIds.includes(trackId)) return;
      await savePlaylist({...pl, trackIds: [...pl.trackIds, trackId]});
      await hydrateLibrary();
    },
    [hydrateLibrary, playlists]
  );

  const handleRemoveTrackFromPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      await savePlaylist({
        ...pl,
        trackIds: pl.trackIds.filter((id) => id !== trackId),
      });
      await hydrateLibrary();
    },
    [hydrateLibrary, playlists]
  );

  const handlePlayPlaylist = useCallback(
    async (pl: Playlist, startTrack?: TrackMeta) => {
      const validIds = pl.trackIds.filter((id) => tracks.some((t) => t.id === id));
      if (validIds.length === 0) return;
      const targetId = startTrack ? startTrack.id : validIds[0];
      await playTrackById(targetId, validIds);
    },
    [playTrackById, tracks]
  );

  const handleSaveEditedMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuTrack) return;
    const title = editingTitle.trim() || menuTrack.title;
    const artist = editingArtist.trim() || menuTrack.artist;
    await updateTrackRecord(menuTrack.id, {title, artist});
    setIsEditingMeta(false);
    setMenuTrack(null);
    await hydrateLibrary();
  };

  const totalLibrarySize = useMemo(
    () => tracks.reduce((acc, t) => acc + t.size, 0),
    [tracks]
  );

  const totalLibraryDuration = useMemo(
    () => tracks.reduce((acc, t) => acc + (t.duration || 0), 0),
    [tracks]
  );

  const upNextTracks = useMemo(() => {
    if (!currentTrackId) return [];
    const activeQueue = queueIds.filter((id) => tracks.some((t) => t.id === id));
    const idx = activeQueue.indexOf(currentTrackId);
    if (idx === -1) return [];
    const nextIds = activeQueue.slice(idx + 1, idx + 4);
    return nextIds
      .map((id) => tracks.find((t) => t.id === id))
      .filter((t): t is TrackMeta => Boolean(t));
  }, [currentTrackId, queueIds, tracks]);

  return (
    <div className="min-h-screen bg-[#0C0D10] text-[#F4F4F6] pb-20 lg:pb-8">
      {/* Persistent Native Audio Element for iOS Lock Screen & Background Playback */}
      <audio
        ref={audioRef}
        playsInline
        preload="auto"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          setCurrentTime(el.currentTime);
          if ('mediaSession' in navigator && Number.isFinite(el.duration) && el.duration > 0) {
            try {
              navigator.mediaSession.setPositionState({
                duration: el.duration,
                playbackRate: el.playbackRate,
                position: Math.min(el.currentTime, el.duration),
              });
            } catch {
              // Ignore invalid state errors during track switches
            }
          }
        }}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) {
            setDuration(dur);
            if (currentTrackId && currentTrack && Math.abs(currentTrack.duration - dur) > 1) {
              updateTrackRecord(currentTrackId, {duration: dur});
            }
          }
        }}
        onEnded={() => handleNext(true)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />

      {/* Hidden quick input for standalone header "+" action */}
      <input
        ref={quickFileInputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.opus,.mp4"
        className="hidden"
        onChange={async (e) => {
          if (e.target.files && e.target.files.length > 0) {
            await handleImportFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* 3-Zone Top Bar Contract */}
      <header className="pt-safe sticky top-0 z-30 border-b border-white/[0.08] bg-[#0C0D10]/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setDesktopSection('library');
              setMobileTab('library');
            }}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none"
          >
            Хвиля
          </button>

          {/* Zone 2: Clean Desktop Navigation Links */}
          <nav className="hidden items-center gap-7 text-sm font-medium lg:flex">
            {[
              {id: 'library' as const, label: 'Медіатека'},
              {id: 'playlists' as const, label: 'Плейлисти'},
              {id: 'favorites' as const, label: 'Улюблені'},
              {id: 'storage' as const, label: 'Пам’ять'},
            ].map((item) => {
              const active = desktopSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDesktopSection(item.id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-white' : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-[#FF5A1F]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center shrink-0">
            {!isInstalled ? (
              <PWAInstallButton />
            ) : (
              <button
                type="button"
                onClick={() => quickFileInputRef.current?.click()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF5A1F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#e84f17] whitespace-nowrap shrink-0"
              >
                <FolderPlus className="h-4 w-4" />
                <span>Додати треки</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Responsive Workspace */}
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:py-8">
        {playbackError && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <span>{playbackError}</span>
            <button
              type="button"
              onClick={() => setPlaybackError(null)}
              aria-label="Закрити сповіщення"
              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left / Primary Content Column */}
          <div
            className={`space-y-6 lg:col-span-7 xl:col-span-8 ${
              mobileTab === 'player' ? 'hidden lg:block' : 'block'
            }`}
          >
            {/* Mobile Inline Now Playing Card (only when playing & browsing library, non-fixed to obey 15% sticky cap) */}
            {currentTrack && mobileTab !== 'player' && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#15171D] p-3 lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileTab('player')}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF5A1F]/15 text-[#FF5A1F]">
                    <Disc3 className={`h-5 w-5 ${isPlaying ? 'animate-[spin_6s_linear_infinite]' : ''}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-white">
                      {currentTrack.title}
                    </div>
                    <div className="truncate text-xs text-[#9CA3AF]">
                      {currentTrack.artist} · {formatTime(currentTime)}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  aria-label={isPlaying ? 'Пауза' : 'Відтворити'}
                  className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[#FF5A1F] text-white"
                >
                  {isPlaying ? (
                    <Pause className="h-5 w-5 fill-current" />
                  ) : (
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  )}
                </button>
              </div>
            )}

            {/* Mobile Playlists View */}
            {mobileTab === 'playlists' && (
              <div className="lg:hidden">
                <PlaylistsView
                  playlists={playlists}
                  tracks={tracks}
                  currentTrackId={currentTrackId}
                  isPlaying={isPlaying}
                  onCreatePlaylist={handleCreatePlaylist}
                  onDeletePlaylist={handleDeletePlaylist}
                  onRemoveTrackFromPlaylist={handleRemoveTrackFromPlaylist}
                  onPlayPlaylist={handlePlayPlaylist}
                  onToggleFavorite={handleToggleFavorite}
                  onOpenTrackMenu={(t) => {
                    setMenuTrack(t);
                    setIsEditingMeta(false);
                  }}
                />
              </div>
            )}

            {/* Desktop Playlists View */}
            {desktopSection === 'playlists' && (
              <div className="hidden lg:block">
                <PlaylistsView
                  playlists={playlists}
                  tracks={tracks}
                  currentTrackId={currentTrackId}
                  isPlaying={isPlaying}
                  onCreatePlaylist={handleCreatePlaylist}
                  onDeletePlaylist={handleDeletePlaylist}
                  onRemoveTrackFromPlaylist={handleRemoveTrackFromPlaylist}
                  onPlayPlaylist={handlePlayPlaylist}
                  onToggleFavorite={handleToggleFavorite}
                  onOpenTrackMenu={(t) => {
                    setMenuTrack(t);
                    setIsEditingMeta(false);
                  }}
                />
              </div>
            )}

            {/* Desktop Storage & Offline Details View */}
            {desktopSection === 'storage' && (
              <div className="hidden space-y-5 lg:block">
                <div className="rounded-2xl border border-white/8 bg-[#15171D] p-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/[0.05] text-[#FF5A1F]">
                      <HardDrive className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-xl font-semibold text-white">
                        Офлайн-сховище пристрою
                      </h2>
                      <p className="text-xs text-[#9CA3AF]">
                        Локальна база IndexedDB · Дані не покидають ваш пристрій
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-3 gap-4 border-t border-white/8 pt-5">
                    <div>
                      <div className="text-xs text-[#9CA3AF]">Треків у пам’яті</div>
                      <div className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
                        {tracks.length}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#9CA3AF]">Розмір аудіо</div>
                      <div className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
                        {formatBytes(totalLibrarySize)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-[#9CA3AF]">Загальна тривалість</div>
                      <div className="font-mono-tabular mt-1 text-2xl font-semibold text-white">
                        {formatTime(totalLibraryDuration)}
                      </div>
                    </div>
                  </div>

                  {storageInfo && (
                    <div className="mt-5 border-t border-white/8 pt-4 text-xs text-[#9CA3AF]">
                      <span>
                        Використано браузером: {formatBytes(storageInfo.usage)} з{' '}
                        {formatBytes(storageInfo.quota)}
                      </span>
                      <span className="mx-2" aria-hidden="true">
                        ·
                      </span>
                      <span>
                        Постійне зберігання: {isPersisted ? 'Захищено' : 'Стандартний режим'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Library / Favorites View (Desktop: library or favorites, Mobile: library tab) */}
            {(mobileTab === 'library' ||
              desktopSection === 'library' ||
              desktopSection === 'favorites') && (
              <div
                className={`space-y-5 ${
                  mobileTab !== 'library' ? 'hidden lg:block' : ''
                } ${
                  desktopSection !== 'library' && desktopSection !== 'favorites'
                    ? 'lg:hidden'
                    : ''
                }`}
              >
                {/* Hero Header + Unboxed Metrics */}
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl [text-wrap:balance]">
                      {desktopSection === 'favorites' ? 'Улюблені треки' : 'Моя офлайн-медіатека'}
                    </h1>
                    <p className="font-mono-tabular mt-1 text-xs text-[#9CA3AF]">
                      {tracks.length} трек(ів) · {formatBytes(totalLibrarySize)} ·{' '}
                      {formatTime(totalLibraryDuration)}
                    </p>
                  </div>

                  {/* Interactive Segmented Filter Control */}
                  <div className="flex items-center gap-1 rounded-xl border border-white/8 bg-[#15171D] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setLibraryFilter('all');
                        if (desktopSection === 'favorites') setDesktopSection('library');
                      }}
                      className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        libraryFilter === 'all' && desktopSection !== 'favorites'
                          ? 'bg-white/12 text-white'
                          : 'text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      Усі
                    </button>
                    <button
                      type="button"
                      onClick={() => setLibraryFilter('favorites')}
                      className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        libraryFilter === 'favorites' || desktopSection === 'favorites'
                          ? 'bg-white/12 text-white'
                          : 'text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      Улюблені
                    </button>
                  </div>
                </div>

                {/* Import Dropzone */}
                <ImportDropzone
                  isImporting={isImporting}
                  importCount={importProgress}
                  hasTracks={tracks.length > 0}
                  onImportFiles={handleImportFiles}
                  onLoadDemoTracks={handleLoadDemoTracks}
                  compact={tracks.length > 0}
                />

                {/* Search Input (when tracks exist) */}
                {tracks.length > 0 && (
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Пошук за назвою, виконавцем або альбомом..."
                      className="min-h-[46px] w-full rounded-xl border border-white/8 bg-[#15171D] pr-4 pl-10 text-sm text-white placeholder-[#6B7280] focus:border-[#FF5A1F] focus:outline-none"
                    />
                  </div>
                )}

                {/* Track List */}
                {isLoadingLibrary ? (
                  <div className="rounded-2xl border border-white/8 bg-[#15171D] p-8 text-center text-sm text-[#9CA3AF]">
                    Завантаження локальної медіатеки...
                  </div>
                ) : filteredTracks.length === 0 ? (
                  tracks.length > 0 && (
                    <div className="rounded-2xl border border-white/8 bg-[#15171D] p-8 text-center text-sm text-[#9CA3AF]">
                      {libraryFilter === 'favorites' || desktopSection === 'favorites'
                        ? 'Позначте треки серцем, щоб швидко знаходити їх тут.'
                        : 'За вашим запитом треків не знайдено.'}
                    </div>
                  )
                ) : (
                  <div className="divide-y divide-white/[0.05] rounded-2xl border border-white/8 bg-[#15171D] p-1.5 sm:p-2">
                    {filteredTracks.map((track) => (
                      <TrackRow
                        key={track.id}
                        track={track}
                        isCurrent={currentTrackId === track.id}
                        isPlaying={isPlaying}
                        onSelect={(t) =>
                          playTrackById(
                            t.id,
                            filteredTracks.map((item) => item.id)
                          )
                        }
                        onToggleFavorite={handleToggleFavorite}
                        onOpenMenu={(t) => {
                          setMenuTrack(t);
                          setIsEditingMeta(false);
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Sticky Column (Desktop) / Full Player Tab (Mobile) */}
          <aside
            className={`space-y-4 lg:sticky lg:top-20 lg:col-span-5 xl:col-span-4 ${
              mobileTab === 'player' ? 'block' : 'hidden lg:block'
            }`}
          >
            <PlayerDeck
              track={currentTrack}
              isPlaying={isPlaying}
              currentTime={currentTime}
              duration={duration}
              shuffle={shuffle}
              repeatMode={repeatMode}
              playbackRate={playbackRate}
              sleepSecondsLeft={sleepSecondsLeft}
              sleepEndOfTrack={sleepEndOfTrack}
              onTogglePlay={handleTogglePlay}
              onPrev={handlePrev}
              onNext={() => handleNext(false)}
              onSeek={handleSeek}
              onToggleShuffle={() => setShuffle((s) => !s)}
              onCycleRepeat={() =>
                setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
              }
              onToggleFavorite={handleToggleFavorite}
              onCycleRate={handleCycleRate}
              onSetSleepTimer={handleSetSleepTimer}
              onOpenImport={() => quickFileInputRef.current?.click()}
            />

            {/* Up Next Queue Preview */}
            {upNextTracks.length > 0 && (
              <div className="rounded-2xl border border-white/8 bg-[#15171D] p-4">
                <div className="mb-2.5 text-xs font-medium text-[#9CA3AF]">Далі в черзі</div>
                <div className="space-y-1">
                  {upNextTracks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => playTrackById(t.id)}
                      className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-white/[0.04]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-[#E5E7EB]">
                          {t.title}
                        </div>
                        <div className="truncate text-xs text-[#6B7280]">{t.artist}</div>
                      </div>
                      <span className="font-mono-tabular shrink-0 text-xs text-[#6B7280]">
                        {formatTime(t.duration)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (<= 15% sticky height cap) */}
      <nav
        aria-label="Основна навігація"
        className="pb-safe fixed right-0 bottom-0 left-0 z-40 border-t border-white/[0.08] bg-[#0C0D10]/95 backdrop-blur-md lg:hidden"
      >
        <div className="grid h-14 grid-cols-3 items-center">
          <button
            type="button"
            onClick={() => setMobileTab('library')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
              mobileTab === 'library' ? 'text-[#FF5A1F]' : 'text-[#9CA3AF]'
            }`}
          >
            <Music className="h-5 w-5" />
            <span className="text-[10px] font-medium tracking-tight">Медіатека</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('player')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
              mobileTab === 'player' ? 'text-[#FF5A1F]' : 'text-[#9CA3AF]'
            }`}
          >
            <Disc3
              className={`h-5 w-5 ${isPlaying ? 'animate-[spin_6s_linear_infinite]' : ''}`}
            />
            <span className="text-[10px] font-medium tracking-tight">Плеєр</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('playlists')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition-colors ${
              mobileTab === 'playlists' ? 'text-[#FF5A1F]' : 'text-[#9CA3AF]'
            }`}
          >
            <ListMusic className="h-5 w-5" />
            <span className="text-[10px] font-medium tracking-tight">Списки</span>
          </button>
        </div>
      </nav>

      {/* Offline Status Toast */}
      <OfflineIndicator />

      {/* Track Context Menu / Edit Sheet */}
      {menuTrack && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setMenuTrack(null)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl border border-white/10 bg-[#15171D] p-5 pb-8 text-[#F4F4F6] shadow-2xl sm:rounded-2xl sm:pb-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />

            <div className="flex items-start justify-between gap-3 border-b border-white/8 pb-4">
              <div className="min-w-0">
                <h3 className="font-display truncate text-lg font-semibold text-white">
                  {menuTrack.title}
                </h3>
                <p className="truncate text-xs text-[#9CA3AF]">
                  {menuTrack.artist} · {menuTrack.format} · {formatBytes(menuTrack.size)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMenuTrack(null)}
                aria-label="Закрити"
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#9CA3AF] hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isEditingMeta ? (
              <form onSubmit={handleSaveEditedMeta} className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-[#9CA3AF]">Назва треку</label>
                  <input
                    type="text"
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0D10] px-3.5 text-sm text-white focus:border-[#FF5A1F] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#9CA3AF]">Виконавець</label>
                  <input
                    type="text"
                    value={editingArtist}
                    onChange={(e) => setEditingArtist(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0C0D10] px-3.5 text-sm text-white focus:border-[#FF5A1F] focus:outline-none"
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="min-h-[44px] flex-1 rounded-xl bg-[#FF5A1F] px-4 text-sm font-medium text-white hover:bg-[#e84f17]"
                  >
                    Зберегти
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingMeta(false)}
                    className="min-h-[44px] rounded-xl bg-white/8 px-4 text-sm font-medium text-[#D1D5DB] hover:bg-white/12"
                  >
                    Назад
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    handleToggleFavorite(menuTrack.id);
                    setMenuTrack((prev) => (prev ? {...prev, favorite: !prev.favorite} : null));
                  }}
                  className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-[#E5E7EB] transition-colors hover:bg-white/5"
                >
                  <Heart
                    className={`h-4 w-4 ${menuTrack.favorite ? 'fill-[#FF5A1F] text-[#FF5A1F]' : ''}`}
                  />
                  <span>
                    {menuTrack.favorite ? 'Прибрати з улюблених' : 'Додати до улюблених'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditingTitle(menuTrack.title);
                    setEditingArtist(menuTrack.artist);
                    setIsEditingMeta(true);
                  }}
                  className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-[#E5E7EB] transition-colors hover:bg-white/5"
                >
                  <Edit3 className="h-4 w-4" />
                  <span>Змінити назву та виконавця</span>
                </button>

                {/* Add to Playlist Section */}
                <div className="border-t border-white/8 pt-3">
                  <div className="px-3 pb-1.5 text-xs font-medium text-[#9CA3AF]">
                    Додати до плейлисту
                  </div>
                  {playlists.length === 0 ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const newPl: Playlist = {
                          id: `pl-${Date.now()}`,
                          name: 'Улюблена добірка',
                          trackIds: [menuTrack.id],
                          createdAt: Date.now(),
                        };
                        await savePlaylist(newPl);
                        await hydrateLibrary();
                        setMenuTrack(null);
                      }}
                      className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-[#FF5A1F] hover:bg-white/5"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Створити плейлист «Улюблена добірка»</span>
                    </button>
                  ) : (
                    <div className="max-h-36 space-y-1 overflow-y-auto">
                      {playlists.map((pl) => {
                        const alreadyIn = pl.trackIds.includes(menuTrack.id);
                        return (
                          <button
                            key={pl.id}
                            type="button"
                            disabled={alreadyIn}
                            onClick={async () => {
                              await handleAddTrackToPlaylist(pl.id, menuTrack.id);
                              setMenuTrack(null);
                            }}
                            className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-left text-sm text-[#E5E7EB] transition-colors hover:bg-white/5 disabled:opacity-50"
                          >
                            <span className="truncate">{pl.name}</span>
                            <span className="text-xs text-[#9CA3AF]">
                              {alreadyIn ? 'Додано' : 'Додати'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="border-t border-white/8 pt-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteTrack(menuTrack.id)}
                    className="flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-rose-400 transition-colors hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Видалити з пристрою</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
