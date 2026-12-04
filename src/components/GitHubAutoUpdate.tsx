import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface RemoteReleaseInfo {
  version: string;
  commit: string;
  apkUrl: string;
  releaseUrl: string;
}

function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
      isCapacitorNative();
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        onClick={install}
        className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
        title="Instalar GeoSigma como aplicación"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Instalar App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          onClick={() => setShowIOSGuide(true)}
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border)] text-[var(--text-main)] hover:bg-[var(--panel-muted)] text-xs font-semibold transition-colors whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Instalar</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-sm rounded-xl bg-[var(--panel)] border border-[var(--border)] p-5 shadow-2xl">
              <h3 className="text-base font-bold text-[var(--text-main)]">Instalar GeoSigma en iOS</h3>
              <p className="mt-2 text-xs text-[var(--text-dim)] leading-relaxed">
                1. Pulsa el botón <strong>Compartir</strong> en Safari.<br />
                2. Selecciona <strong>Añadir a pantalla de inicio</strong> para recibir actualizaciones automáticas.
              </p>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[2500] flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg">
      <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
      <span>Modo sin conexión — Datos en caché</span>
    </div>
  );
};

export const GitHubAutoUpdater: React.FC = () => {
  const [availableApkUpdate, setAvailableApkUpdate] = useState<RemoteReleaseInfo | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);

  useEffect(() => {
    const nativeApp = isCapacitorNative();
    let swRegistration: ServiceWorkerRegistration | undefined;

    // Register auto-updating PWA Service Worker for web / GitHub Pages installs
    if (!nativeApp && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      const updateSW = registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, r) {
          swRegistration = r;
          if (r) {
            window.setInterval(() => {
              r.update().catch(() => {});
            }, 5 * 60 * 1000);
          }
        },
        onNeedRefresh() {
          updateSW(true);
        },
      });
    }

    const repo = (import.meta.env.VITE_GITHUB_REPO || 'geozunac3536-jpg/GEO-').trim();
    const localCommit = (import.meta.env.VITE_APP_COMMIT || '').trim();
    const localVersion = (import.meta.env.VITE_APP_VERSION || '').trim();

    if (!repo) return;

    let cancelled = false;

    const checkGitHubUpdate = async () => {
      if (!navigator.onLine) return;

      // 1. Web/PWA y APK en modo "live" (carga desde GitHub Pages):
      //    compara version.json publicado contra el commit en ejecución y recarga.
      //    En el APK live esto actualiza la app sin reinstalar.
      const liveShell = !nativeApp || window.location.hostname !== 'localhost';
      if (liveShell) {
        try {
          const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
          if (res.ok) {
            const remote = (await res.json()) as { commit?: string; version?: string };
            const remoteCommit = (remote.commit || '').trim();
            if (remoteCommit && localCommit && remoteCommit !== localCommit) {
              const reloadKey = `geosigma_reloaded_${remoteCommit}`;
              if (!sessionStorage.getItem(reloadKey)) {
                sessionStorage.setItem(reloadKey, '1');
                if (swRegistration) {
                  await swRegistration.update().catch(() => {});
                }
                window.location.reload();
                return;
              }
            }
          }
        } catch {
          // Ignore transient network errors
        }
      }

      // 2. Solo APK empaquetado (antiguo, sirve desde https://localhost):
      //    ofrece descargar el APK live una única vez. El APK live no lo muestra.
      if (nativeApp && !liveShell) {
        try {
          const res = await fetch(
            `https://api.github.com/repos/${repo}/releases/tags/latest`,
            {
              headers: { Accept: 'application/vnd.github+json' },
              cache: 'no-store',
            }
          );
          if (!res.ok || cancelled) return;
          const release = (await res.json()) as {
            name?: string;
            body?: string;
            html_url?: string;
            assets?: Array<{ name?: string; browser_download_url?: string }>;
          };
          const title = release.name || '';
          const body = release.body || '';
          const versionMatch = title.match(/v(\d+\.\d+\.\d+)/i) || body.match(/v(\d+\.\d+\.\d+)/i);
          const remoteVersion = versionMatch ? versionMatch[1] : '';
          const shortLocal = localCommit ? localCommit.slice(0, 7) : '';
          const hasNewerCommit = Boolean(shortLocal && !title.includes(shortLocal) && !body.includes(shortLocal));
          const hasNewerVersion = Boolean(remoteVersion && localVersion && remoteVersion !== localVersion);

          if ((hasNewerCommit || hasNewerVersion) && !cancelled) {
            const apkAsset = release.assets?.find((a) => (a.name || '').endsWith('.apk'));
            const apkUrl =
              apkAsset?.browser_download_url ||
              `https://github.com/${repo}/releases/download/latest/geosigma-latest.apk`;
            setAvailableApkUpdate({
              version: remoteVersion || 'nueva',
              commit: shortLocal,
              apkUrl,
              releaseUrl: release.html_url || `https://github.com/${repo}/releases/tag/latest`,
            });
          }
        } catch {
          // Silent ignore when offline or rate-limited
        }
      }
    };

    const timer = window.setTimeout(checkGitHubUpdate, 3000);
    const interval = window.setInterval(checkGitHubUpdate, 10 * 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkGitHubUpdate();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  if (!availableApkUpdate || dismissedVersion === availableApkUpdate.version) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-[2600] max-w-sm rounded-xl border border-blue-500/40 bg-[var(--panel)] p-3.5 shadow-2xl">
      <div className="flex items-start gap-2.5">
        <RefreshCw className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-[var(--text-main)]">
            Actualización disponible (v{availableApkUpdate.version})
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-dim)]">
            Hay una nueva compilación publicada en GitHub.
          </p>
          <div className="mt-2 flex items-center gap-2">
            <a
              href={availableApkUpdate.apkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              <Download className="w-3 h-3" />
              <span>Descargar APK</span>
            </a>
          </div>
        </div>
        <button
          onClick={() => setDismissedVersion(availableApkUpdate.version)}
          className="text-[var(--text-dim)] hover:text-[var(--text-main)] p-0.5"
          aria-label="Cerrar aviso de actualización"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
