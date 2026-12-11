import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

const UPDATE_CHECK_INTERVAL_MS = 60_000;

export const UpdatePrompt: React.FC = () => {
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, reg) {
      if (reg) {
        setRegistration(reg);
      }
    },
  });

  useEffect(() => {
    if (!registration) return;

    const checkForUpdate = () => {
      if (registration.installing) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      void registration.update().catch(() => {});
    };

    const intervalId = window.setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [registration]);

  if (!needRefresh) {
    return null;
  }

  return (
    <aside
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-2xl bg-[#11131A] border border-amber-400/45 px-4 py-2.5 shadow-2xl max-w-[calc(100vw-2rem)]"
    >
      <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-zinc-100 whitespace-nowrap">
        <RefreshCw className="w-4 h-4 text-amber-400 shrink-0" />
        <span>New version available</span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            void updateServiceWorker(true);
          }}
          className="min-h-[42px] px-4 rounded-full bg-amber-400 text-zinc-950 text-xs sm:text-sm font-bold whitespace-nowrap active:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
        >
          Reload
        </button>
        <button
          type="button"
          onClick={() => setNeedRefresh(false)}
          className="min-h-[42px] px-3.5 rounded-full bg-[#181B24] border border-white/10 text-zinc-200 text-xs sm:text-sm font-semibold whitespace-nowrap active:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Dismiss
        </button>
      </div>
    </aside>
  );
};
