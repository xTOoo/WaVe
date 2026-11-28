import React, {useState} from 'react';
import {Download, PlusSquare, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide when already launched from Home Screen in standalone mode
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#FF5A1F] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#e84f17] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5A1F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0C0D10] whitespace-nowrap shrink-0"
      >
        {isInstallable ? (
          <>
            <Download className="h-4 w-4 shrink-0" />
            <span>Встановити</span>
          </>
        ) : (
          <>
            <Smartphone className="h-4 w-4 shrink-0" />
            <span>{isIOS ? 'На iPhone' : 'Встановити'}</span>
          </>
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl border border-white/10 bg-[#15171D] p-6 pb-8 text-[#F4F4F6] shadow-2xl sm:rounded-2xl sm:pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />

            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <img
                  src="/apple-touch-icon.png"
                  alt="Іконка застосунку Хвиля"
                  className="h-14 w-14 rounded-2xl border border-white/10 object-cover shadow-md"
                />
                <div>
                  <h3 id="ios-install-title" className="font-display text-lg font-semibold text-white">
                    Встановити «Хвилю» на iPhone
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9CA3AF]">
                    Окремий значок на екрані та повна робота офлайн
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Закрити"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#9CA3AF] transition-colors hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ol className="mt-6 space-y-4 text-sm text-[#D1D5DB]">
              <li className="flex items-start gap-3">
                <span className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/8 text-xs font-medium text-white">
                  1
                </span>
                <p className="pt-0.5 leading-relaxed">
                  Відкрийте цю сторінку в браузері <strong className="text-white">Safari</strong> на
                  iPhone або iPad.
                </p>
              </li>

              <li className="flex items-start gap-3">
                <span className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/8 text-xs font-medium text-white">
                  2
                </span>
                <div className="pt-0.5 leading-relaxed">
                  Натисніть кнопку{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-white">
                    <Share className="inline h-4 w-4 text-[#FF5A1F]" /> Поділитися
                  </span>{' '}
                  на нижній панелі Safari.
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/8 text-xs font-medium text-white">
                  3
                </span>
                <div className="pt-0.5 leading-relaxed">
                  Прокрутіть меню вниз та оберіть{' '}
                  <span className="inline-flex items-center gap-1 font-semibold text-white">
                    <PlusSquare className="inline h-4 w-4 text-[#FF5A1F]" /> На початковий екран
                  </span>
                  , потім натисніть <strong className="text-white">Додати</strong>.
                </div>
              </li>
            </ol>

            <div className="mt-6 rounded-xl border border-white/8 bg-white/[0.03] p-3.5 text-xs leading-relaxed text-[#9CA3AF]">
              Після додавання ваші завантажені аудіофайли зберігаються локально в пам’яті iPhone та
              відтворюються без інтернету й на екрані блокування.
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 flex min-h-[46px] w-full items-center justify-center rounded-xl bg-white/10 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/15"
            >
              Зрозуміло
            </button>
          </div>
        </div>
      )}
    </>
  );
};
