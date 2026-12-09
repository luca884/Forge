import { Location } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { NavigationEnd, NavigationStart, PRIMARY_OUTLET, Router } from '@angular/router';

// These are screen relationships, not URL prefixes: there is no /nutrition/meals
// page, and the summary of a completed workout cannot return to a live session.
const PARENTS: readonly [RegExp, string][] = [
  [/^\/(training|history|profile|nutrition|activities|health)$/, '/'],
  [/^\/(routines|exercises|progress)$/, '/training'],
  [/^\/activities\/[^/]+$/, '/activities'],
  [/^\/health\/(body|composition)\/(new|[^/]+\/edit)$/, '/health'],
  [/^\/nutrition\/foods$/, '/nutrition'],
  [/^\/nutrition\/(goals|plates)$/, '/nutrition'],
  [/^\/nutrition\/plates\/(new|[^/]+\/edit)$/, '/nutrition/plates'],
  [/^\/nutrition\/foods\/(new|[^/]+\/edit)$/, '/nutrition/foods'],
  [/^\/nutrition\/meals\/(new|[^/]+\/edit)$/, '/nutrition'],
  [/^\/training\/(session(\/summary)?|history\/[^/]+)$/, '/training'],
  [/^\/routines\/[^/]+$/, '/routines'],
  [/^\/routines\/([^/]+)\/(schedule|days\/[^/]+)$/, '/routines/$1'],
  [/^(\/routines\/[^/]+\/days\/[^/]+)\/pick-exercise$/, '$1'],
  [/^\/exercises\/(new|[^/]+\/edit)$/, '/exercises'],
  [/^\/progress\/(prs|exercise\/[^/]+)$/, '/progress'],
];

interface ParentQuery {
  readonly day?: string | null;
  readonly selectedExerciseId?: string;
}

interface AppEntry {
  url: string;
  readonly previous?: AppEntry;
}

@Injectable({ providedIn: 'root' })
export class UpNavigationService {
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly entries = new Map<string, AppEntry>();
  private start?: { id: number; url: string; key?: string };
  private backPendingUntil = 0;

  constructor() {
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.start = { id: event.id, url: this.location.path(true), key: this.entryKey() };
      } else if (event instanceof NavigationEnd) {
        this.backPendingUntil = 0;
        this.recordEntry(event);
      }
    });
  }

  parentUrl(url = this.router.url, query: ParentQuery = {}): string | null {
    const current = this.router.parseUrl(url);
    const segments = current.root.children[PRIMARY_OUTLET]?.segments ?? [];
    if (!segments.length) return null;
    const path = '/' + segments.map(({ path }) => encodeURIComponent(path)).join('/');
    const rule = PARENTS.find(([pattern]) => pattern.test(path));
    let parent = rule ? path.replace(...rule) : '/';
    const params = current.queryParamMap;
    let parentQuery: ParentQuery = {};

    if (path.startsWith('/nutrition/meals/')) {
      const day = query.day;
      parentQuery = { day: day === undefined ? params.get('day') : day };
    } else if (path === '/exercises/new') {
      const routine = params.get('returnRoutineId');
      const day = params.get('returnDayId');
      if (routine && day) {
        parent = `/routines/${encodeURIComponent(routine)}/days/${encodeURIComponent(day)}/pick-exercise`;
        parentQuery = { selectedExerciseId: query.selectedExerciseId };
      }
    }

    const target = this.router.parseUrl(parent);
    target.queryParams = Object.fromEntries(Object.entries(parentQuery).filter(([, value]) => value != null));
    return this.router.serializeUrl(target);
  }

  async up(query?: ParentQuery): Promise<boolean> {
    if (performance.now() < this.backPendingUntil) return true;

    const parent = this.parentUrl(this.router.url, query);
    if (parent === null) return false;

    const key = this.entryKey();
    if (key && this.entries.get(key)?.previous?.url === parent) {
      // A history pop is asynchronous. Recover if the browser never reports it.
      this.backPendingUntil = performance.now() + 1000;
      this.location.back();
    } else {
      await this.router.navigateByUrl(parent, { replaceUrl: true });
    }
    return true;
  }

  private entryKey(): string | undefined {
    const state = this.location.getState() as { forgeEntry?: unknown } | null;
    return typeof state?.forgeEntry === 'string' ? state.forgeEntry : undefined;
  }

  private recordEntry(event: NavigationEnd): void {
    const start = this.start;
    const navigation = this.router.getCurrentNavigation();
    if (start?.id !== event.id || !navigation || navigation.extras.skipLocationChange) return;

    // History state stores a slot key; the in-memory slot points to its predecessor.
    // Pop/replace updates a known slot in place (including Forward's references);
    // a push creates a new slot pointing back to the one it left.
    const url = event.urlAfterRedirects;
    const before = start.key ? this.entries.get(start.key) : undefined;
    const replaces = navigation.trigger !== 'imperative' || navigation.extras.replaceUrl ||
      start.url === this.location.path(true);
    let key: string;
    if (replaces && start.key && before) {
      key = start.key;
      before.url = url;
      if (this.entryKey() === key) return;
    } else {
      key = crypto.getRandomValues(new Uint32Array(4)).join('-');
      this.entries.set(key, { url, previous: before });
    }

    // Stamp Angular's current entry without losing its state.
    this.location.replaceState(this.location.path(true), '', {
      ...(this.location.getState() as object), forgeEntry: key,
    });
  }
}
