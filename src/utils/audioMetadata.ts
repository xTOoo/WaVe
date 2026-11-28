import type {TrackRecord} from '../types/audio';

export interface ParsedAudioMeta {
  title: string;
  artist: string;
  album: string;
  duration: number;
  format: string;
  coverBlob?: Blob;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Б';
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} КБ`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} ГБ`;
}

export function getFormatLabel(filename: string, mimeType: string): string {
  const extMatch = filename.toLowerCase().match(/\.([a-z0-9]+)$/);
  if (extMatch) {
    const ext = extMatch[1].toUpperCase();
    if (ext === 'MP4') return 'M4A';
    return ext;
  }
  if (mimeType.includes('mpeg')) return 'MP3';
  if (mimeType.includes('mp4') || mimeType.includes('aac')) return 'M4A';
  if (mimeType.includes('wav')) return 'WAV';
  if (mimeType.includes('flac')) return 'FLAC';
  if (mimeType.includes('ogg')) return 'OGG';
  return 'АУДІО';
}

function parseFilenameFallback(filename: string): {title: string; artist: string} {
  const base = filename.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim();
  const dashIdx = base.indexOf(' - ');
  if (dashIdx > 0 && dashIdx < base.length - 3) {
    return {
      artist: base.slice(0, dashIdx).trim(),
      title: base.slice(dashIdx + 3).trim(),
    };
  }
  return {
    title: base || 'Без назви',
    artist: 'Невідомий виконавець',
  };
}

function decodeTextFrame(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const encoding = bytes[0];
  const payload = bytes.slice(1);
  try {
    if (encoding === 0) {
      return new TextDecoder('iso-8859-1').decode(payload).replace(/\0/g, '').trim();
    }
    if (encoding === 1) {
      return new TextDecoder('utf-16').decode(payload).replace(/\0/g, '').trim();
    }
    if (encoding === 2) {
      return new TextDecoder('utf-16be').decode(payload).replace(/\0/g, '').trim();
    }
    return new TextDecoder('utf-8').decode(payload).replace(/\0/g, '').trim();
  } catch {
    return new TextDecoder('utf-8').decode(payload).replace(/\0/g, '').trim();
  }
}

function parseID3v2(buffer: ArrayBuffer): {
  title?: string;
  artist?: string;
  album?: string;
  coverBlob?: Blob;
} {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    return {};
  }

  const versionMajor = bytes[3];
  const flags = bytes[5];
  const tagSize =
    ((bytes[6] & 0x7f) << 21) |
    ((bytes[7] & 0x7f) << 14) |
    ((bytes[8] & 0x7f) << 7) |
    (bytes[9] & 0x7f);

  let offset = 10;
  // Skip extended header if present
  if ((flags & 0x40) !== 0 && offset + 4 <= bytes.length) {
    const extSize =
      versionMajor === 4
        ? ((bytes[offset] & 0x7f) << 21) |
          ((bytes[offset + 1] & 0x7f) << 14) |
          ((bytes[offset + 2] & 0x7f) << 7) |
          (bytes[offset + 3] & 0x7f)
        : (bytes[offset] << 24) |
          (bytes[offset + 1] << 16) |
          (bytes[offset + 2] << 8) |
          bytes[offset + 3];
    offset += extSize;
  }

  const limit = Math.min(bytes.length, 10 + tagSize);
  const result: {title?: string; artist?: string; album?: string; coverBlob?: Blob} = {};

  while (offset + 10 <= limit) {
    const frameId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
    if (!/^[A-Z0-9]{4}$/.test(frameId)) break;

    const frameSize =
      versionMajor === 4
        ? ((bytes[offset + 4] & 0x7f) << 21) |
          ((bytes[offset + 5] & 0x7f) << 14) |
          ((bytes[offset + 6] & 0x7f) << 7) |
          (bytes[offset + 7] & 0x7f)
        : (bytes[offset + 4] << 24) |
          (bytes[offset + 5] << 16) |
          (bytes[offset + 6] << 8) |
          bytes[offset + 7];

    offset += 10;
    if (frameSize <= 0 || offset + frameSize > limit) break;

    const frameData = bytes.slice(offset, offset + frameSize);
    if (frameId === 'TIT2') {
      const val = decodeTextFrame(frameData);
      if (val) result.title = val;
    } else if (frameId === 'TPE1') {
      const val = decodeTextFrame(frameData);
      if (val) result.artist = val;
    } else if (frameId === 'TALB') {
      const val = decodeTextFrame(frameData);
      if (val) result.album = val;
    } else if (frameId === 'APIC' && !result.coverBlob && frameData.length > 4) {
      const enc = frameData[0];
      let p = 1;
      while (p < frameData.length && frameData[p] !== 0) p++;
      const mime = new TextDecoder('ascii').decode(frameData.slice(1, p)) || 'image/jpeg';
      p += 2; // skip null terminator and picture type byte
      if (enc === 1 || enc === 2) {
        while (p + 1 < frameData.length && !(frameData[p] === 0 && frameData[p + 1] === 0)) {
          p += 2;
        }
        p += 2;
      } else {
        while (p < frameData.length && frameData[p] !== 0) p++;
        p += 1;
      }
      if (p < frameData.length) {
        const imgBytes = frameData.slice(p);
        if (imgBytes.length > 32) {
          result.coverBlob = new Blob([imgBytes], {
            type: mime.startsWith('image/') ? mime : 'image/jpeg',
          });
        }
      }
    }

    offset += frameSize;
  }

  return result;
}

function readUint32BE(bytes: Uint8Array, pos: number): number {
  return (
    ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>> 0
  );
}

function parseMp4Atoms(buffer: ArrayBuffer): {
  title?: string;
  artist?: string;
  album?: string;
  coverBlob?: Blob;
} {
  const bytes = new Uint8Array(buffer);
  const result: {title?: string; artist?: string; album?: string; coverBlob?: Blob} = {};
  const containers = new Set(['moov', 'udta', 'meta', 'ilst']);

  function walk(start: number, end: number) {
    let pos = start;
    while (pos + 8 <= end) {
      let size = readUint32BE(bytes, pos);
      const type = String.fromCharCode(
        bytes[pos + 4],
        bytes[pos + 5],
        bytes[pos + 6],
        bytes[pos + 7]
      );
      if (size === 0) size = end - pos;
      if (size < 8 || pos + size > end) break;

      if (type === '\xa9nam' || type === '\xa9ART' || type === '\xa9alb' || type === 'covr') {
        let innerPos = pos + 8;
        const innerEnd = pos + size;
        while (innerPos + 8 <= innerEnd) {
          const innerSize = readUint32BE(bytes, innerPos);
          const innerType = String.fromCharCode(
            bytes[innerPos + 4],
            bytes[innerPos + 5],
            bytes[innerPos + 6],
            bytes[innerPos + 7]
          );
          if (innerSize < 8 || innerPos + innerSize > innerEnd) break;
          if (innerType === 'data' && innerSize > 16) {
            const dataType = readUint32BE(bytes, innerPos + 8) & 0x00ffffff;
            const payload = bytes.slice(innerPos + 16, innerPos + innerSize);
            if (type === 'covr' && !result.coverBlob) {
              const mime = dataType === 14 ? 'image/png' : 'image/jpeg';
              result.coverBlob = new Blob([payload], {type: mime});
            } else if (dataType === 1) {
              const text = new TextDecoder('utf-8').decode(payload).trim();
              if (type === '\xa9nam' && text) result.title = text;
              if (type === '\xa9ART' && text) result.artist = text;
              if (type === '\xa9alb' && text) result.album = text;
            }
          }
          innerPos += innerSize;
        }
      } else if (containers.has(type)) {
        const headerOffset = type === 'meta' ? 12 : 8;
        if (pos + headerOffset < pos + size) {
          walk(pos + headerOffset, pos + size);
        }
      }

      pos += size;
    }
  }

  walk(0, bytes.length);
  return result;
}

async function probeAudioDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';

    const cleanup = () => {
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
    };

    const timer = window.setTimeout(() => {
      cleanup();
      resolve(0);
    }, 4000);

    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      cleanup();
      resolve(dur);
    };

    audio.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      resolve(0);
    };

    audio.src = url;
  });
}

export async function extractAudioMetadata(file: File): Promise<ParsedAudioMeta> {
  const fallback = parseFilenameFallback(file.name);
  const format = getFormatLabel(file.name, file.type);

  let parsed: {title?: string; artist?: string; album?: string; coverBlob?: Blob} = {};
  try {
    // Read first up to 1.5MB for tags & cover art without copying huge FLAC/WAV files into RAM
    const sliceEnd = Math.min(file.size, 1536 * 1024);
    const headerBuffer = await file.slice(0, sliceEnd).arrayBuffer();
    const view = new Uint8Array(headerBuffer);
    if (view.length >= 3 && view[0] === 0x49 && view[1] === 0x44 && view[2] === 0x33) {
      parsed = parseID3v2(headerBuffer);
    } else if (
      view.length >= 8 &&
      String.fromCharCode(view[4], view[5], view[6], view[7]) === 'ftyp'
    ) {
      // M4A metadata can be at start or near end; read full file only if <= 25MB
      const mp4Buffer = file.size <= 25 * 1024 * 1024 ? await file.arrayBuffer() : headerBuffer;
      parsed = parseMp4Atoms(mp4Buffer);
    }
  } catch {
    // Ignore tag parsing errors and use clean filename fallback
  }

  const duration = await probeAudioDuration(file);

  return {
    title: parsed.title || fallback.title,
    artist: parsed.artist || fallback.artist,
    album: parsed.album || 'Локальна медіатека',
    duration,
    format,
    coverBlob: parsed.coverBlob,
  };
}

function buildWavBlob(
  durationSeconds: number,
  sampleRate: number,
  sampleFn: (t: number) => [number, number]
): Blob {
  const numSamples = Math.floor(durationSeconds * sampleRate);
  const buffer = new ArrayBuffer(44 + numSamples * 4);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 4, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 4, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const fadeIn = Math.min(1, t / 0.6);
    const fadeOut = Math.min(1, (durationSeconds - t) / 1.0);
    const env = fadeIn * fadeOut;
    const [l, r] = sampleFn(t);
    const leftInt = Math.max(-1, Math.min(1, l * env)) * 32767;
    const rightInt = Math.max(-1, Math.min(1, r * env)) * 32767;
    view.setInt16(offset, leftInt, true);
    view.setInt16(offset + 2, rightInt, true);
    offset += 4;
  }

  return new Blob([buffer], {type: 'audio/wav'});
}

export function createSampleWavTracks(): TrackRecord[] {
  const now = Date.now();
  const sr = 22050;

  // Warm ambient Rhodes chord progression (Fmaj7 -> Em7 -> Dm7 -> Cmaj7)
  const chords1 = [
    [174.61, 220.0, 261.63, 329.63],
    [164.81, 196.0, 246.94, 293.66],
    [146.83, 174.61, 220.0, 261.63],
    [130.81, 164.81, 196.0, 246.94],
  ];
  const dur1 = 16;
  const blob1 = buildWavBlob(dur1, sr, (t) => {
    const bar = Math.floor(t / 4) % chords1.length;
    const localT = t % 4;
    const pluckEnv = Math.exp(-localT * 0.75) * 0.85 + 0.15;
    const chord = chords1[bar];
    let l = 0;
    let r = 0;
    chord.forEach((freq, idx) => {
      const vib = Math.sin(2 * Math.PI * 0.35 * t + idx) * 0.6;
      const osc = Math.sin(2 * Math.PI * (freq + vib) * t) + 0.18 * Math.sin(4 * Math.PI * freq * t);
      const pan = idx % 2 === 0 ? 0.65 : 0.35;
      l += osc * pan;
      r += osc * (1 - pan);
    });
    return [(l / chord.length) * 0.34 * pluckEnv, (r / chord.length) * 0.34 * pluckEnv];
  });

  // Minimalist nocturnal pulse (A minor 9)
  const chords2 = [
    [110.0, 220.0, 261.63, 329.63, 493.88],
    [98.0, 196.0, 246.94, 293.66, 440.0],
  ];
  const dur2 = 14;
  const blob2 = buildWavBlob(dur2, sr, (t) => {
    const chord = chords2[Math.floor(t / 7) % chords2.length];
    const pulse = 0.5 + 0.5 * Math.sin(2 * Math.PI * 1.0 * t);
    let l = 0;
    let r = 0;
    chord.forEach((freq, idx) => {
      const wave = Math.sin(2 * Math.PI * freq * t) * 0.7 + Math.sin(2 * Math.PI * freq * 0.5 * t) * 0.25;
      const weight = idx === 0 ? 0.9 : 0.45 + 0.55 * pulse;
      l += wave * weight * (idx % 2 === 0 ? 0.7 : 0.3);
      r += wave * weight * (idx % 2 === 0 ? 0.3 : 0.7);
    });
    return [(l / chord.length) * 0.36, (r / chord.length) * 0.36];
  });

  return [
    {
      id: `demo-horizon-${now}`,
      title: 'Теплий горизонт (Тест)',
      artist: 'Синтезатор Хвилі',
      album: 'Тестові офлайн-файли',
      duration: dur1,
      size: blob1.size,
      format: 'WAV',
      mimeType: 'audio/wav',
      audioBlob: blob1,
      addedAt: now,
      playCount: 0,
      favorite: false,
      isDemo: true,
    },
    {
      id: `demo-nocturne-${now + 1}`,
      title: 'Нічний імпульс (Тест)',
      artist: 'Синтезатор Хвилі',
      album: 'Тестові офлайн-файли',
      duration: dur2,
      size: blob2.size,
      format: 'WAV',
      mimeType: 'audio/wav',
      audioBlob: blob2,
      addedAt: now + 1,
      playCount: 0,
      favorite: false,
      isDemo: true,
    },
  ];
}
