import React, {useState} from 'react';
import {
  Clock,
  Heart,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import type {RepeatMode, TrackMeta} from '../types/audio';
import {formatBytes, formatTime} from '../utils/audioMetadata';
import {CoverArt} from './CoverArt';

interface PlayerDeckProps {
  track: TrackMeta | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeatMode: RepeatMode;
  playbackRate: number;
  sleepSecondsLeft: number | null;
  sleepEndOfTrack: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleFavorite: (id: string) => void;
  onCycleRate: () => void;
  onSetSleepTimer: (minutes: number | 'end' | null) => void;
  onOpenImport?: () => void;
}

export const PlayerDeck: React.FC<PlayerDeckProps> = ({
  track,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeatMode,
  playbackRate,
  sleepSecondsLeft,
  sleepEndOfTrack,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onToggleShuffle,
  onCycleRepeat,
  onToggleFavorite,
  onCycleRate,
  onSetSleepTimer,
  onOpenImport,
}) => {
  const [showSleepMenu, setShowSleepMenu] = useState(false);

  if (!track) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-white/8 bg-[#15171D] p-8 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] text-[#9CA3AF]">
          <Music2 className="h-9 w-9" />
        </div>
        <h2 className="font-display mt-5 text-xl font-semibold text-white">
          Оберіть трек для відтворення
        </h2>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-[#9CA3AF]">
          Додайте власні MP3, M4A, WAV або FLAC файли з iPhone чи комп’ютера — вони збережуться
          офлайн.
        </p>
        {onOpenImport && (
          <button
            type="button"
            onClick={onOpenImport}
            className="mt-6 inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#FF5A1F] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#e84f17] whitespace-nowrap"
          >
            Додати треки
          </button>
        )}
      </div>
    );
  }

  const effectiveDuration = duration > 0 ? duration : track.duration || 0;
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, Math.max(0, (currentTime / effectiveDuration) * 100)) : 0;

  return (
    <div className="rounded-2xl border border-white/8 bg-[#15171D] p-5 sm:p-6">
      {/* Album Artwork */}
      <div className="mx-auto max-w-[320px] lg:max-w-none">
        <CoverArt
          coverUrl={track.coverUrl}
          title={track.title}
          artist={track.artist}
          size="lg"
          isPlaying={isPlaying}
        />
      </div>

      {/* Track Info */}
      <div className="mt-5 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display truncate text-xl font-semibold tracking-tight text-white">
            {track.title}
          </h2>
          <p className="mt-0.5 truncate text-sm text-[#9CA3AF]">{track.artist}</p>
          <div className="font-mono-tabular mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-[#6B7280]">
            <span>{track.format}</span>
            <span aria-hidden="true">·</span>
            <span>{formatBytes(track.size)}</span>
            {track.album && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate font-sans">{track.album}</span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleFavorite(track.id)}
          aria-label={track.favorite ? 'Прибрати з улюблених' : 'Додати до улюблених'}
          className={`flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl transition-colors ${
            track.favorite
              ? 'text-[#FF5A1F] hover:bg-[#FF5A1F]/10'
              : 'text-[#9CA3AF] hover:bg-white/5 hover:text-white'
          }`}
        >
          <Heart className={`h-5 w-5 ${track.favorite ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Progress Scrubber */}
      <div className="mt-6">
        <input
          type="range"
          min={0}
          max={effectiveDuration || 1}
          step={0.25}
          value={Math.min(currentTime, effectiveDuration || 1)}
          onChange={(e) => onSeek(Number(e.target.value))}
          aria-label="Позиція відтворення"
          className="audio-scrubber w-full"
          style={{
            background: `linear-gradient(to right, #FF5A1F ${progressPct}%, rgba(255,255,255,0.12) ${progressPct}%)`,
            height: '6px',
            borderRadius: '9999px',
          }}
        />
        <div className="font-mono-tabular mt-2 flex items-center justify-between text-xs text-[#9CA3AF]">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(effectiveDuration)}</span>
        </div>
      </div>

      {/* Primary Transport Controls */}
      <div className="mt-5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleShuffle}
          aria-label="Перемішати"
          aria-pressed={shuffle}
          className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors ${
            shuffle
              ? 'bg-[#FF5A1F]/15 text-[#FF5A1F]'
              : 'text-[#9CA3AF] hover:bg-white/5 hover:text-white'
          }`}
        >
          <Shuffle className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onPrev}
          aria-label="Попередній трек"
          className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-white transition-colors hover:bg-white/5 active:scale-95"
        >
          <SkipBack className="h-6 w-6 fill-current" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Пауза' : 'Відтворити'}
          className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FF5A1F] text-white shadow-lg shadow-[#FF5A1F]/20 transition-transform hover:bg-[#e84f17] active:scale-95"
        >
          {isPlaying ? (
            <Pause className="h-7 w-7 fill-current" />
          ) : (
            <Play className="ml-0.5 h-7 w-7 fill-current" />
          )}
        </button>

        <button
          type="button"
          onClick={onNext}
          aria-label="Наступний трек"
          className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl text-white transition-colors hover:bg-white/5 active:scale-95"
        >
          <SkipForward className="h-6 w-6 fill-current" />
        </button>

        <button
          type="button"
          onClick={onCycleRepeat}
          aria-label="Режим повтору"
          className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors ${
            repeatMode !== 'off'
              ? 'bg-[#FF5A1F]/15 text-[#FF5A1F]'
              : 'text-[#9CA3AF] hover:bg-white/5 hover:text-white'
          }`}
        >
          {repeatMode === 'one' ? (
            <Repeat1 className="h-5 w-5" />
          ) : (
            <Repeat className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Secondary Audio Utilities: Speed + Sleep Timer */}
      <div className="relative mt-6 flex items-center justify-between border-t border-white/8 pt-4">
        <button
          type="button"
          onClick={onCycleRate}
          className="font-mono-tabular inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-[#D1D5DB] transition-colors hover:bg-white/5 hover:text-white whitespace-nowrap"
        >
          <span>Швидкість</span>
          <span className="text-[#FF5A1F]">{playbackRate.toFixed(playbackRate % 1 === 0 ? 1 : 2)}×</span>
        </button>

        <button
          type="button"
          onClick={() => setShowSleepMenu((v) => !v)}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            sleepSecondsLeft !== null || sleepEndOfTrack
              ? 'bg-[#FF5A1F]/15 text-[#FF5A1F]'
              : 'text-[#D1D5DB] hover:bg-white/5 hover:text-white'
          }`}
        >
          <Clock className="h-4 w-4 shrink-0" />
          <span className="font-mono-tabular">
            {sleepEndOfTrack
              ? 'Після треку'
              : sleepSecondsLeft !== null
                ? formatTime(sleepSecondsLeft)
                : 'Таймер сну'}
          </span>
        </button>

        {showSleepMenu && (
          <div className="absolute right-0 bottom-14 z-30 w-48 rounded-xl border border-white/10 bg-[#1B1E26] p-1.5 shadow-2xl">
            {[
              {label: 'Вимкнути таймер', value: null as number | 'end' | null},
              {label: '15 хвилин', value: 15},
              {label: '30 хвилин', value: 30},
              {label: '45 хвилин', value: 45},
              {label: '60 хвилин', value: 60},
              {label: 'В кінці треку', value: 'end' as const},
            ].map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => {
                  onSetSleepTimer(opt.value);
                  setShowSleepMenu(false);
                }}
                className="flex min-h-[40px] w-full items-center rounded-lg px-3 py-1.5 text-left text-xs font-medium text-[#E5E7EB] transition-colors hover:bg-white/8"
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
