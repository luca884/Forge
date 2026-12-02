import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, PRIMARY_OUTLET, Router, RouterLink, type UrlTree } from '@angular/router';
import { filter, map } from 'rxjs';
import { FgIconComponent, type IconName } from '@core/shared/ui/icon';

interface NavTab {
  label: string;
  route: string;
  icon?: IconName;
}

function owningTab(url: UrlTree): string | null {
  const section = url.root.children[PRIMARY_OUTLET]?.segments[0]?.path;
  switch (section) {
    case undefined:
    case 'nutrition':
    case 'health':
    case 'activities':
      return '/';
    case 'training':
    case 'routines':
    case 'exercises':
    case 'progress':
      return '/training';
    case 'history':
      return '/history';
    case 'profile':
      return '/profile';
    default:
      return null;
  }
}

@Component({
  selector: 'fg-bottom-nav',
  standalone: true,
  imports: [RouterLink, FgIconComponent],
  template: `
    <nav class="bottom-nav" aria-label="Principal">
      @for (tab of tabs; track tab.route) {
        <a
          [routerLink]="tab.route"
          [class.active]="activeTab() === tab.route"
          [attr.aria-current]="activeTab() === tab.route ? 'page' : null"
          class="bottom-nav__tab"
          [attr.aria-label]="tab.label"
        >
          @if (tab.icon; as icon) {
            <fg-icon [name]="icon" [size]="22" />
          } @else {
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" stroke-width="1.75"
              stroke-linecap="round" stroke-linejoin="round">
              <path d="m3 11 9-7 9 7M5 10v10h14V10m-9 10v-6h4v6" />
            </svg>
          }
          <span class="bottom-nav__label">{{ tab.label }}</span>
        </a>
      }
    </nav>
  `,
  // Lenguaje C "Cuaderno": superficie con borde superior line; pestaña activa en
  // accent-ink 600, inactivas en ink-2 500. Solo tokens, sin hex.
  styles: `
    .bottom-nav {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      background: rgb(var(--color-surface));
      border-top: 1px solid rgb(var(--color-line));
      padding: 6px 8px max(18px, env(safe-area-inset-bottom));
    }

    .bottom-nav__tab {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 3px;
      min-height: 48px;
      color: rgb(var(--color-ink-2));
      font-size: 11px;
      line-height: 14px;
      font-weight: 500;
      text-decoration: none;
      transition: color 0.2s;
    }

    .bottom-nav__tab.active {
      color: rgb(var(--color-accent-ink));
      font-weight: 600;
    }
  `,
})
export class BottomNavComponent {
  private readonly router = inject(Router);
  readonly activeTab = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map((event) => owningTab(this.router.parseUrl(event.urlAfterRedirects))),
    ),
    // The layout can instantiate the footer after navigation has already ended.
    { initialValue: owningTab(this.router.parseUrl(this.router.url)) },
  );

  readonly tabs: NavTab[] = [
    { label: 'Inicio', route: '/' },
    { label: 'Entrenar', route: '/training', icon: 'dumbbell' },
    { label: 'Historial', route: '/history', icon: 'history' },
    { label: 'Perfil', route: '/profile', icon: 'person' },
  ];
}
