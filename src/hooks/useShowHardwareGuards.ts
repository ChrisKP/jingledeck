import { useEffect, useState } from 'react';

export interface HardwareGuardStatus {
  wakeLockActive: boolean;
  storagePersisted: boolean;
}

export function useShowHardwareGuards(): HardwareGuardStatus {
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [storagePersisted, setStoragePersisted] = useState(false);

  useEffect(() => {
    let active = true;
    let sentinel: WakeLockSentinel | null = null;

    const requestStoragePersistence = async () => {
      try {
        if (navigator.storage && typeof navigator.storage.persist === 'function') {
          const alreadyPersisted =
            typeof navigator.storage.persisted === 'function'
              ? await navigator.storage.persisted()
              : false;
          if (alreadyPersisted) {
            if (active) setStoragePersisted(true);
            return;
          }
          const granted = await navigator.storage.persist();
          if (active) setStoragePersisted(granted);
        }
      } catch {
        // Storage persistence may be unavailable in restricted contexts
      }
    };

    const acquireWakeLock = async () => {
      if (document.visibilityState !== 'visible') return;
      if (!('wakeLock' in navigator) || !navigator.wakeLock) return;
      if (sentinel && !sentinel.released) return;

      try {
        sentinel = await navigator.wakeLock.request('screen');
        if (active) setWakeLockActive(true);
        sentinel.addEventListener('release', () => {
          if (active) setWakeLockActive(false);
        });
      } catch {
        if (active) setWakeLockActive(false);
      }
    };

    void requestStoragePersistence();
    void acquireWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
      }
    };

    // Some mobile browsers require a user gesture before granting Wake Lock
    const handleFirstInteraction = () => {
      if (!sentinel || sentinel.released) {
        void acquireWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pointerdown', handleFirstInteraction, { passive: true });

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pointerdown', handleFirstInteraction);
      if (sentinel && !sentinel.released) {
        void sentinel.release().catch(() => {});
      }
    };
  }, []);

  return { wakeLockActive, storagePersisted };
}
