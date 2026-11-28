export type RepeatMode = 'off' | 'all' | 'one';

export interface TrackRecord {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  size: number;
  format: string;
  mimeType: string;
  audioBlob: Blob;
  coverBlob?: Blob;
  addedAt: number;
  playCount: number;
  favorite: boolean;
  isDemo?: boolean;
}

export interface TrackMeta {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  size: number;
  format: string;
  mimeType: string;
  coverUrl?: string;
  addedAt: number;
  playCount: number;
  favorite: boolean;
  isDemo?: boolean;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
}
