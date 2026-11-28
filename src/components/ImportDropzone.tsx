import React, {useRef, useState} from 'react';
import {FolderPlus, Loader2, Sparkles, Upload} from 'lucide-react';

interface ImportDropzoneProps {
  isImporting: boolean;
  importCount: {done: number; total: number} | null;
  hasTracks: boolean;
  onImportFiles: (files: FileList | File[]) => Promise<void>;
  onLoadDemoTracks: () => Promise<void>;
  compact?: boolean;
}

export const ImportDropzone: React.FC<ImportDropzoneProps> = ({
  isImporting,
  importCount,
  hasTracks,
  onImportFiles,
  onLoadDemoTracks,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await onImportFiles(e.dataTransfer.files);
    }
  };

  const triggerPicker = () => {
    inputRef.current?.click();
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`rounded-2xl border transition-colors ${
        isDragging
          ? 'border-[#FF5A1F] bg-[#FF5A1F]/10'
          : 'border-dashed border-white/15 bg-[#15171D]'
      } ${compact ? 'p-4' : 'p-6 sm:p-8'}`}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.opus,.mp4"
        className="hidden"
        onChange={async (e) => {
          if (e.target.files && e.target.files.length > 0) {
            await onImportFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {compact ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white">Додайте власні треки</p>
            <p className="mt-0.5 text-xs text-[#9CA3AF]">
              MP3, M4A, WAV, FLAC або OGG з додатку «Файли» на iPhone
            </p>
          </div>
          <button
            type="button"
            disabled={isImporting}
            onClick={triggerPicker}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/15 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {isImporting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>
                  {importCount ? `${importCount.done}/${importCount.total}` : 'Імпорт...'}
                </span>
              </>
            ) : (
              <>
                <FolderPlus className="h-4 w-4 text-[#FF5A1F]" />
                <span>Обрати файли</span>
              </>
            )}
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-[#FF5A1F]">
            {isImporting ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <Upload className="h-6 w-6" />
            )}
          </div>

          <h2 className="font-display mt-4 text-xl font-semibold text-white">
            {isImporting
              ? `Збереження в офлайн-пам’ять (${importCount?.done ?? 0}/${importCount?.total ?? 0})`
              : 'Завантажте власну музику'}
          </h2>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#9CA3AF]">
            Оберіть MP3, M4A, AAC, WAV чи FLAC із папки «Файли» на iPhone або перетягніть їх сюди.
            Усі файли зберігаються локально на пристрої.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={isImporting}
              onClick={triggerPicker}
              className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#FF5A1F] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#e84f17] disabled:opacity-60 whitespace-nowrap"
            >
              <FolderPlus className="h-4 w-4" />
              <span>Обрати аудіофайли</span>
            </button>

            {!hasTracks && (
              <button
                type="button"
                disabled={isImporting}
                onClick={onLoadDemoTracks}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-[#E5E7EB] transition-colors hover:bg-white/[0.08] disabled:opacity-60 whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4 text-[#FF5A1F]" />
                <span>Додати 2 тестові треки</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
