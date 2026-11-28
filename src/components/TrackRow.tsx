import React from 'react';
import {AudioLines, Heart, MoreVertical, Pause, Play} from 'lucide-react';
import type {TrackMeta} from '../types/audio';
import {formatTime} from '../utils/audioMetadata';
import {CoverArt} from './CoverArt';

interface TrackRowProps {
  track: TrackMeta;
  isCurrent: boolean;
  isPlaying: boolean;
  onSelect: (track: TrackMeta) => void;
  onToggleFavorite: (id: string) => void;
  onOpenMenu: (track: TrackMeta) => void;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  isCurrent,
  isPlaying,
  onSelect,
  onToggleFavorite,
  onOpenMenu,
}) => {
  return (
    <div
      className={`group flex min-h-[64px] items-center gap-3 rounded-xl px-3 py-2 transition-colors ${
        isCurrent
          ? 'bg-white/[0.07]'
          : 'hover:bg-white/[0.04]'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(track)}
        className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none"
      >
        <div className="relative shrink-0">
          <CoverArt
            coverUrl={track.coverUrl}
            title={track.title}
            artist={track.artist}
            size="sm"
          />
          {isCurrent && (
            <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-black/55 text-[#FF5A1F]">
              {isPlaying ? (
                <AudioLines className="h-5 w-5" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div
            className={`truncate text-sm font-medium ${
              isCurrent ? 'text-[#FF5A1F]' : 'text-[#F4F4F6]'
            }`}
          >
            {track.title}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#9CA3AF]">
            <span className="truncate">{track.artist}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular shrink-0 text-[#6B7280]">{track.format}</span>
            {track.duration > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular shrink-0 text-[#6B7280]">
                  {formatTime(track.duration)}
                </span>
              </>
            )}
          </div>
        </div>
      </button>

      <div className="flex shrink-0 items-center">
        {isCurrent && (
          <button
            type="button"
            onClick={() => onSelect(track)}
            aria-label={isPlaying ? 'Пауза' : 'Відтворити'}
            className="hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#FF5A1F] hover:bg-white/5 sm:flex"
          >
            {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          </button>
        )}

        <button
          type="button"
          onClick={() => onToggleFavorite(track.id)}
          aria-label={track.favorite ? 'Прибрати з улюблених' : 'Додати до улюблених'}
          className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl transition-colors ${
            track.favorite
              ? 'text-[#FF5A1F]'
              : 'text-[#6B7280] hover:bg-white/5 hover:text-[#D1D5DB]'
          }`}
        >
          <Heart className={`h-4 w-4 ${track.favorite ? 'fill-current' : ''}`} />
        </button>

        <button
          type="button"
          onClick={() => onOpenMenu(track)}
          aria-label="Дії з треком"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#6B7280] transition-colors hover:bg-white/5 hover:text-white"
        >
          <MoreVertical className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
