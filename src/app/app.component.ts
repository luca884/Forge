import { Component, NgZone, OnDestroy, OnInit, inject } from '@angular/core';
import { IsActiveMatchOptions, Router } from '@angular/router';
import { App } from '@capacitor/app';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import { AppLayoutComponent } from './shell/layout/app-layout.component';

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
    if (!Capacitor.isNativePlatform()) return;

    // Android handles Back with the IME open before dispatching to the app.
    void App.addListener('backButton', ({ canGoBack }) => {
      if (!this.destroyed) this.zone.run(() => this.handleBack(canGoBack));
    }).then((handle) => {
      if (this.destroyed) void handle.remove();
      else this.backListener = handle;
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    void this.backListener?.remove();
  }

  private handleBack(canGoBack: boolean): void {
    if (this.router.isActive('/training/session', EXACT_PATH)) {
      // Like the session header's “Minimizar sesión”, leave the workout active.
      void this.router.navigate(['/training']);
    } else if (canGoBack && !ROOT_TABS.some((path) => this.router.isActive(path, EXACT_PATH))) {
      window.history.back();
    } else {
      void App.minimizeApp();
    }
  }
}
