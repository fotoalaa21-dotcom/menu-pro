import React, { useState, useEffect } from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';

export const OfflineIndicator: React.FC = () => {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Register VitePWA Service Worker cleanly on mount
  useEffect(() => {
    try {
      registerSW({
        immediate: true,
        onRegisterError(err) {
          console.warn('[PWA] Service Worker registration skipped:', err);
        },
      });
    } catch {
      // Safe fallback in restricted iframe contexts
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!isOffline) return null;

  const isTurkish =
    typeof document !== 'undefined' && (document.documentElement.lang || '').toLowerCase().startsWith('tr');

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:start-4 z-[9550] bg-slate-900/95 text-white border border-amber-400/50 rounded-2xl px-4 py-2.5 shadow-2xl flex items-center gap-3 font-cairo text-xs max-w-md"
    >
      <div className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
        <WifiOff className="w-4 h-4" />
      </div>
      <div className="flex-1 text-start">
        <div className="font-black text-amber-300">
          {isTurkish ? 'Çevrimdışı Mod' : 'أنت تعمل حالياً بدون اتصال بالإنترنت'}
        </div>
        <div className="text-[11px] text-slate-300">
          {isTurkish
            ? 'Bağlantı geri geldiğinde veriler otomatik olarak senkronize edilir.'
            : 'تبقى الشاشة متاحة للعرض، وستتم المزامنة تلقائياً فور عودة الإنترنت.'}
        </div>
      </div>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
        title={isTurkish ? 'Yeniden Dene' : 'إعادة المحاولة'}
      >
        <RefreshCw className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
