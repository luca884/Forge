import { Component, NgZone, OnDestroy, OnInit, inject } from '@angular/core';
import type { PluginListenerHandle } from '@capacitor/core';
import { isNativePlatform } from '@core/platform/capacitor-runtime';
import { AppLayoutComponent } from './shell/layout/app-layout.component';
import { UpNavigationService } from './shell/navigation/up-navigation.service';

/** Loaded on demand: the plugin (and @capacitor/core with it) stays out of the initial bundle. */
const capacitorApp = () => import('@capacitor/app').then((module) => module.App);

@Component({
  selector: 'fg-root',
  standalone: true,
  imports: [AppLayoutComponent],
  template: `<fg-app-layout />`,
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly navigation = inject(UpNavigationService);
  private readonly zone = inject(NgZone);
  private backListener?: PluginListenerHandle;
  private destroyed = false;

  ngOnInit(): void {
    if (!isNativePlatform()) return;

    // Android handles Back with the IME open before dispatching to the app.
    void capacitorApp()
      .then((App) =>
        App.addListener('backButton', () => {
          if (!this.destroyed) this.zone.run(() => this.handleBack());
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

  private handleBack(): void {
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (dialog) {
      // Let Escape handlers clean up (e.g. restore focus) or veto dismissal.
      if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
      return;
    }

    void this.navigation.up().then((handled) => {
      if (!handled) void capacitorApp().then((App) => App.minimizeApp());
    });
  }
}
