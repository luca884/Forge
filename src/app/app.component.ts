import { Component, NgZone, OnDestroy, OnInit, inject } from '@angular/core';
import { IsActiveMatchOptions, Router } from '@angular/router';
import type { PluginListenerHandle } from '@capacitor/core';
import { isNativePlatform } from '@core/platform/capacitor-runtime';
import { AppLayoutComponent } from './shell/layout/app-layout.component';

/** Loaded on demand: the plugin (and @capacitor/core with it) stays out of the initial bundle. */
const capacitorApp = () => import('@capacitor/app').then((module) => module.App);

const ROOT_TABS = ['/', '/training', '/history', '/profile'];
const EXACT_PATH: IsActiveMatchOptions = {
  paths: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored',
};

@Component({
  selector: 'fg-root',
  standalone: true,
  imports: [AppLayoutComponent],
  template: `<fg-app-layout />`,
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private backListener?: PluginListenerHandle;
  private destroyed = false;

  ngOnInit(): void {
    if (!isNativePlatform()) return;

    // Android handles Back with the IME open before dispatching to the app.
    void capacitorApp()
      .then((App) =>
        App.addListener('backButton', ({ canGoBack }) => {
          if (!this.destroyed) this.zone.run(() => this.handleBack(canGoBack));
        }),
      )
      .then((handle) => {
        if (this.destroyed) void handle.remove();
        else this.backListener = handle;
      });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    void this.backListener?.remove();
  }

  private handleBack(canGoBack: boolean): void {
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (dialog) {
      // Let Escape handlers clean up (e.g. restore focus) or veto dismissal.
      if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
      return;
    }

    if (this.router.isActive('/training/session', EXACT_PATH)) {
      // Like the session header's “Minimizar sesión”, leave the workout active.
      void this.router.navigate(['/training']);
    } else if (canGoBack && !ROOT_TABS.some((path) => this.router.isActive(path, EXACT_PATH))) {
      window.history.back();
    } else {
      void capacitorApp().then((App) => App.minimizeApp());
    }
  }
}
