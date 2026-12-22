import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { useI18n } from '../i18n/I18nContext';

interface PWAInstallButtonProps {
  compact?: boolean;
  showGuideFallback?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  showGuideFallback = false,
}) => {
  const { t } = useI18n();
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (!showGuideFallback) return null;
    return (
      <span className="text-xs text-cyan-300 font-medium whitespace-nowrap shrink-0">
        {t('app.installedPwa')}
      </span>
    );
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  if (!isInstallable && !isIOS && !showGuideFallback) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
          compact
            ? 'min-h-[40px] px-3.5 py-2 text-xs bg-gradient-to-r from-cyan-500/20 to-violet-500/20 border border-cyan-400/35 text-cyan-100 hover:border-cyan-300/60 hover:from-cyan-500/30 hover:to-violet-500/30'
            : 'min-h-[44px] px-4 py-2.5 text-sm bg-gradient-to-r from-cyan-500 via-violet-500 to-fuchsia-500 text-white shadow-lg shadow-cyan-500/20 hover:brightness-110 active:scale-[0.98]'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{isInstallable ? t('app.installPwa') : t('app.installMobile')}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="business-glass w-full max-w-md rounded-2xl p-6 text-slate-100">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="pwa-guide-title" className="text-lg font-display font-semibold text-white">
                    {t('pwa.title')}
                  </h3>
                  <p className="text-xs text-slate-400">{t('pwa.subtitle')}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={t('pwa.closeAria')}
                className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm text-slate-300 leading-relaxed">
              {isIOS ? (
                <>
                  <p className="font-medium text-cyan-200">{t('pwa.iosTitle')}</p>
                  <ol className="list-decimal pl-5 space-y-1.5 text-slate-300">
                    <li>{t('pwa.iosStep1')}</li>
                    <li>{t('pwa.iosStep2')}</li>
                    <li>{t('pwa.iosStep3')}</li>
                  </ol>
                </>
              ) : isAndroid ? (
                <>
                  <p className="font-medium text-cyan-200">{t('pwa.androidTitle')}</p>
                  <ol className="list-decimal pl-5 space-y-1.5 text-slate-300">
                    <li>{t('pwa.androidStep1')}</li>
                    <li>{t('pwa.androidStep2')}</li>
                    <li>{t('pwa.androidStep3')}</li>
                  </ol>
                </>
              ) : (
                <>
                  <p className="font-medium text-cyan-200">{t('pwa.desktopTitle')}</p>
                  <ol className="list-decimal pl-5 space-y-1.5 text-slate-300">
                    <li>{t('pwa.desktopStep1')}</li>
                    <li>{t('pwa.desktopStep2')}</li>
                    <li>{t('pwa.desktopStep3')}</li>
                  </ol>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-medium text-white transition-colors cursor-pointer"
            >
              {t('common.understand')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const { t } = useI18n();
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2.5 rounded-xl bg-amber-500/95 text-slate-950 px-3.5 py-2 text-xs font-semibold shadow-xl"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>{t('app.offlineBanner')}</span>
    </div>
  );
};
