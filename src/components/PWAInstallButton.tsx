import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="text-xs text-emerald-400 font-medium whitespace-nowrap">
        Installed on Device
      </span>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Install Android / Desktop App</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
      >
        <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{isIOS ? 'Install on iPhone / iPad' : 'Install on Android / Chrome'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-[#11151e] border border-slate-800 rounded-xl p-5 space-y-3 shadow-2xl">
            <h3 id="pwa-guide-title" className="text-base font-display font-semibold text-slate-100">
              {isIOS ? 'Install on iPhone / iPad' : 'Install FrameCraft Studio on Android'}
            </h3>
            {isIOS ? (
              <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-300 leading-relaxed">
                <li>Open your Shared App URL in Safari on iPhone or iPad.</li>
                <li>Tap the Share button in the Safari toolbar.</li>
                <li>Select Add to Home Screen to install the standalone app.</li>
              </ol>
            ) : (
              <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-300 leading-relaxed">
                <li>Open your Shared App URL in Google Chrome on Android or Desktop.</li>
                <li>Tap the Chrome menu icon (top-right) and choose Install App or Add to Home screen.</li>
                <li>FrameCraft Studio installs onto your launcher with offline assets and full-screen mode.</li>
              </ol>
            )}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-950 border border-amber-700 px-3 py-1.5 text-xs font-medium text-amber-200 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Offline Mode · Cached studio assets active</span>
    </div>
  );
};
