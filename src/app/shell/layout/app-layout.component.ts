import { DOCUMENT } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { filter, map } from 'rxjs';
import { BottomNavComponent } from '../navigation/bottom-nav.component';
import { FgToastOutletComponent } from '@core/shared/ui/toast/toast-outlet.component';
import { ActiveSessionBarComponent } from '@features/training/ui/components/active-session-bar.component';

/** Deepest active route: route `data` is not inherited by lazy children, so read the leaf. */
function leaf(route: ActivatedRouteSnapshot): ActivatedRouteSnapshot {
  return route.firstChild ? leaf(route.firstChild) : route;
}

function isEditable(target: EventTarget | null): boolean {
  if (target instanceof HTMLInputElement) {
    return !target.readOnly && /^(text|search|tel|url|email|password|number)$/.test(target.type);
  }
  if (target instanceof HTMLTextAreaElement) return !target.readOnly;
  if (target instanceof HTMLSelectElement) return true;
  if (!(target instanceof HTMLElement)) return false;
  const editable = target.closest(
    '[contenteditable=""], [contenteditable="true" i], [contenteditable="plaintext-only" i], [contenteditable="false" i]',
  );
  return editable !== null && editable.getAttribute('contenteditable')?.toLowerCase() !== 'false';
}

@Component({
  selector: 'fg-app-layout',
  standalone: true,
  host: {
    '(document:focusin)': 'onFocusIn($event)',
    '(document:focusout)': 'onFocusOut($event)',
  },
  imports: [RouterOutlet, CdkScrollable, BottomNavComponent, FgToastOutletComponent, ActiveSessionBarComponent],
  template: `
    <div class="app-layout">
      <!-- cdkScrollable: pages scroll here, not in the window, so drag-and-drop lists auto-scroll it. -->
      <main class="app-layout__content" style="min-height: 0px" cdkScrollable>
        <router-outlet />
      </main>
      @if (chrome(); as c) {
        @if (!c.hideBottomNav) {
          <footer class="app-layout__footer" [hidden]="editableFocused()">
            @if (!c.hideActiveSessionBar) {
              <!-- Deferred: the bar reads the database, which must stay out of the initial bundle. -->
              @defer (on immediate) {
                <fg-active-session-bar />
              }
            }
            <fg-bottom-nav />
          </footer>
        }
      }
      <fg-toast-outlet />
    </div>
  `,
  styles: `
    .app-layout {
      background: rgb(var(--color-page));
      color: rgb(var(--color-ink));
      display: flex;
      flex-direction: column;
      height: 100dvh;
      /* Capacitor injects the inset on Android; browsers expose it via env().
         Keep it outside the scrollport so even sticky headers stay below it. */
      padding-top: max(var(--safe-area-inset-top, 0px), env(safe-area-inset-top, 0px));
      overflow: hidden;
    }

    .app-layout__content {
      flex: 1;
      overflow-y: auto;
      -webkit-overflow-scrolling: touch;
    }

    .app-layout__footer {
      flex-shrink: 0;
    }
  `,
})
export class AppLayoutComponent {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  protected readonly editableFocused = signal(false);

  protected onFocusIn(event: FocusEvent): void {
    this.editableFocused.set(isEditable(event.target));
  }

  protected onFocusOut(event: FocusEvent): void {
    // A known field-to-field transfer must stay hidden even before the next focusin.
    if (isEditable(event.relatedTarget)) return;
    queueMicrotask(() => this.editableFocused.set(isEditable(this.document.activeElement)));
  }

  /**
   * What the leaf route asks to leave out: `data: { hideBottomNav: true }` drops the whole footer,
   * `data: { hideActiveSessionBar: true }` only the session-in-progress strip (a page that already
   * offers the way back). Null until the first navigation ends: the layout is created before the
   * route is known, and showing the footer by default would flash it on a reload of a route that
   * hides it.
   */
  readonly chrome = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => {
        const data = leaf(this.router.routerState.snapshot.root).data;
        return {
          hideBottomNav: data['hideBottomNav'] === true,
          hideActiveSessionBar: data['hideActiveSessionBar'] === true,
        };
      }),
    ),
    { initialValue: null },
  );
}
