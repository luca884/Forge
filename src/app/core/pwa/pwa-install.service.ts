import { Injectable, signal } from '@angular/core';
import { isNativePlatform } from '@core/platform/capacitor-runtime';

/** True when the app runs as an installed PWA (standalone window) or inside the native shell. */
function runsInstalled(): boolean {
  if (isNativePlatform()) return true;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) return true;
  // iOS Safari exposes home-screen launches only through this non-standard flag.
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/**
 * PwaInstallService — wraps the beforeinstallprompt + appinstalled events (D-31, ADR-19).
 * Safe on platforms where the event never fires (Safari, iOS).
 */
@Injectable({ providedIn: 'root' })
export class PwaInstallService {
  readonly canInstall = signal<boolean>(false);
  /** The app is already installed (PWA or native shell), so "install the app" advice would be wrong. */
  readonly installed = signal<boolean>(runsInstalled());

  private deferredPrompt: BeforeInstallPromptEvent | null = null;

  constructor() {
    window.addEventListener('beforeinstallprompt', (event: Event) => {
      event.preventDefault();
      this.deferredPrompt = event as BeforeInstallPromptEvent;
      this.canInstall.set(true);
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.canInstall.set(false);
      this.installed.set(true);
    });
  }

  async install(): Promise<void> {
    if (!this.deferredPrompt) return;
    await this.deferredPrompt.prompt();
    this.deferredPrompt = null;
    this.canInstall.set(false);
  }
}

// Browser-defined but not yet in all TS lib versions
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
}
