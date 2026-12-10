import { useEffect, useState } from 'react';

async function probeServerReachability(timeoutMs = 3500): Promise<boolean> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return true;
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    // `/api/health` is always bypassed by sw.js, giving an honest live reachability signal
    const res = await fetch(`/api/health?_t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    let probeSeq = 0;

    const verifyIfReportedOffline = async () => {
      if (!active) return;
      if (navigator.onLine) {
        probeSeq += 1;
        setIsOnline(true);
        return;
      }
      const seq = ++probeSeq;
      const reachable = await probeServerReachability(3000);
      if (!active || seq !== probeSeq) return;
      setIsOnline(reachable || navigator.onLine);
    };

    const handleOnline = () => {
      probeSeq += 1;
      setIsOnline(true);
    };
    const handleOffline = () => {
      void verifyIfReportedOffline();
    };
    const handleFocusOrVisible = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden'
      ) {
        return;
      }
      if (navigator.onLine) {
        probeSeq += 1;
        setIsOnline(true);
      } else {
        void verifyIfReportedOffline();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    if (!navigator.onLine) {
      void verifyIfReportedOffline();
    }

    const pollId = window.setInterval(() => {
      if (!navigator.onLine) {
        void verifyIfReportedOffline();
      } else {
        probeSeq += 1;
        setIsOnline(true);
      }
    }, 8_000);

    return () => {
      active = false;
      window.clearInterval(pollId);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, []);

  return isOnline;
}
