import React, {useState} from 'react';
import {Disc3} from 'lucide-react';

interface CoverArtProps {
  coverUrl?: string;
  title: string;
  artist: string;
  size?: 'sm' | 'md' | 'lg';
  isPlaying?: boolean;
}

const ACCENT_PALETTES: [string, string][] = [
  ['#1E222B', '#FF5A1F'],
  ['#1B2326', '#EAB308'],
  ['#221D24', '#F97316'],
  ['#182220', '#14B8A6'],
  ['#231F1D', '#FB7185'],
];

function pickPalette(seed: string): [string, string] {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return ACCENT_PALETTES[Math.abs(hash) % ACCENT_PALETTES.length];
}

export const CoverArt: React.FC<CoverArtProps> = ({
  coverUrl,
  title,
  artist,
  size = 'sm',
  isPlaying = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [bgHex, accentHex] = pickPalette(`${title}-${artist}`);
  const initial = (title.trim()[0] || 'Х').toUpperCase();

  const dimensions =
    size === 'lg'
      ? 'w-full aspect-square rounded-2xl'
      : size === 'md'
        ? 'h-14 w-14 rounded-xl'
        : 'h-11 w-11 rounded-lg';

  if (coverUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden border border-white/10 bg-[#15171D] shrink-0 ${dimensions}`}>
        <img
          src={coverUrl}
          alt={`${title} — ${artist}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      style={{
        background: `radial-gradient(circle at 30% 25%, ${accentHex}28, ${bgHex} 72%)`,
      }}
      className={`relative flex items-center justify-center overflow-hidden border border-white/10 shrink-0 ${dimensions}`}
    >
      {size === 'lg' ? (
        <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
          <div
            className="flex h-24 w-24 items-center justify-center rounded-full border border-white/15 bg-black/30"
            style={{boxShadow: `0 0 40px ${accentHex}22`}}
          >
            <Disc3
              className={`h-11 w-11 text-white/85 ${isPlaying ? 'animate-[spin_8s_linear_infinite]' : ''}`}
              style={{color: accentHex}}
            />
          </div>
          <span className="font-display text-3xl font-semibold tracking-tight text-white/80">
            {initial}
          </span>
        </div>
      ) : (
        <span
          className="font-display text-base font-semibold"
          style={{color: accentHex}}
        >
          {initial}
        </span>
      )}
    </div>
  );
};
