import React, {useState} from 'react';
import {ChevronLeft, ListMusic, Play, Plus, Trash2} from 'lucide-react';
import type {Playlist, TrackMeta} from '../types/audio';
import {formatTime} from '../utils/audioMetadata';
import {TrackRow} from './TrackRow';

interface PlaylistsViewProps {
  playlists: Playlist[];
  tracks: TrackMeta[];
  currentTrackId: string | null;
  isPlaying: boolean;
  onCreatePlaylist: (name: string) => Promise<void>;
  onDeletePlaylist: (id: string) => Promise<void>;
  onRemoveTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  onPlayPlaylist: (playlist: Playlist, startTrack?: TrackMeta) => void;
  onToggleFavorite: (id: string) => void;
  onOpenTrackMenu: (track: TrackMeta) => void;
}

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({
  playlists,
  tracks,
  currentTrackId,
  isPlaying,
  onCreatePlaylist,
  onDeletePlaylist,
  onRemoveTrackFromPlaylist,
  onPlayPlaylist,
  onToggleFavorite,
  onOpenTrackMenu,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const trackMap = new Map(tracks.map((t) => [t.id, t]));
  const selectedPlaylist = playlists.find((p) => p.id === selectedId) || null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    await onCreatePlaylist(trimmed);
    setNewName('');
    setIsCreating(false);
  };

  if (selectedPlaylist) {
    const playlistTracks = selectedPlaylist.trackIds
      .map((id) => trackMap.get(id))
      .filter((t): t is TrackMeta => Boolean(t));

    const totalSec = playlistTracks.reduce((acc, t) => acc + (t.duration || 0), 0);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedId(null)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-[#D1D5DB] transition-colors hover:bg-white/5 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>Усі списки</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              await onDeletePlaylist(selectedPlaylist.id);
              setSelectedId(null);
            }}
            aria-label="Видалити плейлист"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-rose-400 transition-colors hover:bg-rose-500/10"
          >
            <Trash2 className="h-4 w-4" />
            <span>Видалити</span>
          </button>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-white/8 bg-[#15171D] p-5">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              {selectedPlaylist.name}
            </h2>
            <p className="font-mono-tabular mt-1 text-xs text-[#9CA3AF]">
              {playlistTracks.length} трек(ів) · {formatTime(totalSec)}
            </p>
          </div>
          {playlistTracks.length > 0 && (
            <button
              type="button"
              onClick={() => onPlayPlaylist(selectedPlaylist)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF5A1F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#e84f17]"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Слухати все</span>
            </button>
          )}
        </div>

        {playlistTracks.length === 0 ? (
          <div className="rounded-2xl border border-white/8 bg-[#15171D] p-8 text-center text-sm text-[#9CA3AF]">
            Плейлист порожній. Додайте треки через меню дій (⋮) біля будь-якого треку в медіатеці.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/8 bg-[#15171D] p-2">
            {playlistTracks.map((track) => (
              <div key={track.id} className="flex items-center gap-1">
                <div className="min-w-0 flex-1">
                  <TrackRow
                    track={track}
                    isCurrent={currentTrackId === track.id}
                    isPlaying={isPlaying}
                    onSelect={(t) => onPlayPlaylist(selectedPlaylist, t)}
                    onToggleFavorite={onToggleFavorite}
                    onOpenMenu={onOpenTrackMenu}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveTrackFromPlaylist(selectedPlaylist.id, track.id)}
                  aria-label="Прибрати зі списку"
                  className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#6B7280] hover:bg-white/5 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-white">Плейлисти</h2>
        <button
          type="button"
          onClick={() => setIsCreating((v) => !v)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white/10 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/15 whitespace-nowrap"
        >
          <Plus className="h-4 w-4 text-[#FF5A1F]" />
          <span>Новий список</span>
        </button>
      </div>

      {isCreating && (
        <form
          onSubmit={handleCreate}
          className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#15171D] p-4 sm:flex-row"
        >
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Назва плейлисту (напр. У дорогу)"
            autoFocus
            className="min-h-[44px] flex-1 rounded-xl border border-white/10 bg-[#0C0D10] px-3.5 text-sm text-white placeholder-[#6B7280] focus:border-[#FF5A1F] focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#FF5A1F] px-4 py-2 text-sm font-medium text-white hover:bg-[#e84f17]"
            >
              Створити
            </button>
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="min-h-[44px] rounded-xl bg-white/8 px-4 py-2 text-sm font-medium text-[#D1D5DB] hover:bg-white/12"
            >
              Скасувати
            </button>
          </div>
        </form>
      )}

      {playlists.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-white/8 bg-[#15171D] p-10 text-center">
          <ListMusic className="h-9 w-9 text-[#6B7280]" />
          <p className="mt-3 text-sm font-medium text-white">Ще немає плейлистів</p>
          <p className="mt-1 text-xs text-[#9CA3AF]">
            Створіть добірку треків для тренувань, поїздок чи прослуховування в літаку.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {playlists.map((pl) => {
            const plTracks = pl.trackIds
              .map((id) => trackMap.get(id))
              .filter((t): t is TrackMeta => Boolean(t));
            const totalDuration = plTracks.reduce((acc, t) => acc + (t.duration || 0), 0);

            return (
              <div
                key={pl.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-[#15171D] p-4 transition-colors hover:border-white/15"
              >
                <button
                  type="button"
                  onClick={() => setSelectedId(pl.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate font-display text-base font-semibold text-white">
                    {pl.name}
                  </div>
                  <div className="font-mono-tabular mt-1 text-xs text-[#9CA3AF]">
                    {plTracks.length} трек(ів) · {formatTime(totalDuration)}
                  </div>
                </button>
                {plTracks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onPlayPlaylist(pl)}
                    aria-label={`Відтворити ${pl.name}`}
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl bg-[#FF5A1F]/15 text-[#FF5A1F] transition-colors hover:bg-[#FF5A1F] hover:text-white"
                  >
                    <Play className="h-4 w-4 fill-current" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
