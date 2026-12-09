import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { NavigationEnd, Router, provideRouter } from '@angular/router';
import { App } from '@capacitor/app';
import * as runtime from '@core/platform/capacitor-runtime';
import { AppComponent } from './app.component';
import { UpNavigationService } from './shell/navigation/up-navigation.service';
import { FoodPickerComponent } from './features/nutrition/ui/components/food-picker.component';
import { installDialogTestMethods } from './features/nutrition/ui/components/food-sheet.testing';

jest.mock('@capacitor/app', () => ({
  App: {
    addListener: jest.fn(),
    minimizeApp: jest.fn(),
    // Capacitor's proxy treats `then` as a native method, not a Promise hook.
    then() {
      throw new Error('"App.then()" is not implemented on android');
    },
  },
}));

@Component({ standalone: true, template: '' })
class TestPage {}

describe('AppComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the app layout shell', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('fg-app-layout')).toBeTruthy();
  });

  it('should render the bottom navigation once the first navigation ends', async () => {
    const fixture = TestBed.createComponent(AppComponent);
    await TestBed.inject(Router).navigateByUrl('/');
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('fg-bottom-nav')).toBeTruthy();
  });
});

describe('AppComponent Android Back', () => {
  const addListener = jest.spyOn(App, 'addListener');
  const remove = jest.fn().mockResolvedValue(undefined);
  const minimize = jest.spyOn(App, 'minimizeApp');
  let historyBack: jest.SpyInstance<void, []>;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(runtime, 'isNativePlatform').mockReturnValue(true);
    addListener.mockResolvedValue({ remove });
    minimize.mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      imports: [AppComponent],
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [provideRouter([{ path: '**', component: TestPage }])],
    });
    historyBack = jest.spyOn(TestBed.inject(Location), 'back').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  async function open(url: string) {
    const fixture = TestBed.createComponent(AppComponent);
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    fixture.detectChanges();
    return { fixture, router };
  }

  /** The plugin is imported on demand: let the import and its listener registration settle. */
  const settle = () => new Promise((resolve) => setTimeout(resolve));

  async function pressBack(canGoBack: boolean) {
    await settle();
    expect(addListener).toHaveBeenCalledWith('backButton', expect.any(Function));
    addListener.mock.calls[0]![1]({ canGoBack });
    await settle();
  }

  it('registers one native listener and removes it on destroy', async () => {
    const { fixture } = await open('/health');
    fixture.detectChanges();
    await settle();
    expect(addListener).toHaveBeenCalledTimes(1);
    expect(addListener).toHaveBeenCalledWith('backButton', expect.any(Function));
    fixture.destroy();
    await settle();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('removes a listener whose registration resolves after destruction', async () => {
    let finishRegistration!: (handle: { remove: typeof remove }) => void;
    addListener.mockReturnValueOnce(new Promise((resolve) => { finishRegistration = resolve; }));
    const { fixture } = await open('/health');
    await settle();
    fixture.destroy();
    finishRegistration({ remove });
    await settle();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('does not register on the web', async () => {
    jest.mocked(runtime.isNativePlatform).mockReturnValue(false);
    await open('/health');
    await settle();
    expect(addListener).not.toHaveBeenCalled();
  });

  it.each([
    { url: '/health', canGoBack: true },
    { url: '/', canGoBack: false },
    { url: '/training/session', canGoBack: true },
  ])('closes an open dialog before handling Back on $url', async ({ url, canGoBack }) => {
    const { fixture, router } = await open(url);
    installDialogTestMethods();
    const dialog = document.createElement('dialog');
    (fixture.nativeElement as HTMLElement).append(dialog);
    dialog.showModal();

    await pressBack(canGoBack);
    await fixture.whenStable();

    expect(dialog.open).toBe(false);
    expect(router.url).toBe(url);
    expect(historyBack).not.toHaveBeenCalled();
    expect(minimize).not.toHaveBeenCalled();
  });

  it('honors a prevented cancel without navigating or minimizing', async () => {
    const { fixture, router } = await open('/health');
    installDialogTestMethods();
    const dialog = document.createElement('dialog');
    (fixture.nativeElement as HTMLElement).append(dialog);
    const cancel = jest.fn((event: Event) => event.preventDefault());
    dialog.addEventListener('cancel', cancel);
    dialog.showModal();

    await pressBack(true);

    expect(cancel).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(true);
    expect(router.url).toBe('/health');
    expect(historyBack).not.toHaveBeenCalled();
    expect(minimize).not.toHaveBeenCalled();
  });

  it('restores focus to the food-picker opener after Back', async () => {
    await open('/health');
    installDialogTestMethods();
    const picker = TestBed.createComponent(FoodPickerComponent);
    picker.componentRef.setInput('foods', []);
    picker.detectChanges();
    const root = picker.nativeElement as HTMLElement;
    const opener = root.querySelector<HTMLButtonElement>('button[aria-haspopup="dialog"]')!;
    const dialog = root.querySelector('dialog')!;
    opener.click();
    expect(dialog.open).toBe(true);
    expect(document.activeElement).toBe(dialog.querySelector('[aria-label="Cerrar selector"]'));

    await pressBack(true);

    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(opener);
    expect(historyBack).not.toHaveBeenCalled();
    expect(minimize).not.toHaveBeenCalled();
  });

  it.each([
    ['/health', '/'],
    ['/health/body/new', '/health'],
    ['/health/body/2026-01-01/edit', '/health'],
    ['/health/composition/new', '/health'],
    ['/health/composition/2025-04-15/edit', '/health'],
    ['/nutrition', '/'],
    ['/nutrition/foods', '/nutrition'],
    ['/nutrition/goals', '/nutrition'],
    ['/nutrition/plates', '/nutrition'],
    ['/nutrition/plates/new', '/nutrition/plates'],
    ['/nutrition/plates/p1/edit', '/nutrition/plates'],
    ['/nutrition/foods/new', '/nutrition/foods'],
    ['/nutrition/foods/rice/edit', '/nutrition/foods'],
    ['/nutrition/meals/new?day=2026-01-01&meal=lunch', '/nutrition?day=2026-01-01'],
    ['/nutrition/meals/new?meal=teaTime', '/nutrition'],
    ['/nutrition/meals/lunch/edit', '/nutrition'],
    ['/activities', '/'],
    ['/activities/42', '/activities'],
    ['/training', '/'],
    ['/training/session', '/training'],
    ['/training/session/summary', '/training'],
    ['/training/history/42', '/training'],
    ['/history', '/'],
    ['/profile', '/'],
    ['/exercises', '/training'],
    ['/exercises/new', '/exercises'],
    ['/exercises/42/edit', '/exercises'],
    ['/exercises/new?returnRoutineId=r&returnDayId=d', '/routines/r/days/d/pick-exercise'],
    ['/routines', '/training'],
    ['/routines/new', '/routines'],
    ['/routines/r', '/routines'],
    ['/routines/r/days/d', '/routines/r'],
    ['/routines/r/days/d/pick-exercise?selectedExerciseId=42', '/routines/r/days/d'],
    ['/routines/r/schedule', '/routines/r'],
    ['/progress', '/training'],
    ['/progress/prs', '/progress'],
    ['/progress/exercise/42', '/progress'],
  ])('replaces a direct entry at %s with its logical parent %s', async (url, parent) => {
    const { fixture, router } = await open(url);
    const navigate = jest.spyOn(router, 'navigateByUrl');
    await pressBack(false);
    await fixture.whenStable();
    expect(router.url).toBe(parent);
    expect(navigate).toHaveBeenCalledWith(parent, { replaceUrl: true });
    expect(historyBack).not.toHaveBeenCalled();
    expect(minimize).not.toHaveBeenCalled();
  });

  it('uses history Back when the previous app entry is the parent', async () => {
    const { router } = await open('/nutrition');
    await router.navigateByUrl('/nutrition/foods');
    await pressBack(true);
    expect(historyBack).toHaveBeenCalledTimes(1);
    expect(minimize).not.toHaveBeenCalled();
  });

  it('coalesces two Up taps before the history pop and lands on the parent', async () => {
    const { fixture, router } = await open('/health');
    router.setUpLocationChangeListener();
    await router.navigateByUrl('/routines');
    await router.navigateByUrl('/routines/r');

    const location = TestBed.inject(Location);
    const navigation = TestBed.inject(UpNavigationService);
    historyBack.mockRestore();
    const back = location.back.bind(location);
    const pops: (() => void)[] = [];
    historyBack = jest.spyOn(location, 'back').mockImplementation(() => { pops.push(back); });

    await Promise.all([navigation.up(), navigation.up()]);
    expect(router.url).toBe('/routines/r');
    expect(historyBack).toHaveBeenCalledTimes(1);
    pops[0]!();
    await settle();
    await fixture.whenStable();
    expect(router.url).toBe('/routines');

    await navigation.up();
    expect(router.url).toBe('/training');
    expect(historyBack).toHaveBeenCalledTimes(1);
  });

  it('allows another Up attempt if the browser never reports the pop', async () => {
    const { router } = await open('/routines');
    await router.navigateByUrl('/routines/r');
    const navigation = TestBed.inject(UpNavigationService);

    jest.useFakeTimers();
    try {
      await Promise.all([navigation.up(), navigation.up()]);
      expect(historyBack).toHaveBeenCalledTimes(1);

      jest.advanceTimersByTime(1000);
      await navigation.up();
      expect(historyBack).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('replaces the child rather than going Back to an unrelated page', async () => {
    const { router } = await open('/health');
    await router.navigateByUrl('/nutrition/foods');
    const navigate = jest.spyOn(router, 'navigateByUrl');
    await pressBack(true);
    expect(router.url).toBe('/nutrition');
    expect(navigate).toHaveBeenCalledWith('/nutrition', { replaceUrl: true });
    expect(historyBack).not.toHaveBeenCalled();
    expect(minimize).not.toHaveBeenCalled();
  });

  it('goes from a changed Comidas day to Inicio and minimizes on the next Back instead of revisiting Salud', async () => {
    historyBack.mockRestore();
    const { router } = await open('/health');
    router.setUpLocationChangeListener();
    await router.navigateByUrl('/');
    await router.navigateByUrl('/nutrition');
    await router.navigateByUrl('/nutrition?day=2026-01-01', { replaceUrl: true });

    const onHome = new Promise<void>((resolve) => {
      const subscription = router.events.subscribe((event) => {
        if (event instanceof NavigationEnd && event.urlAfterRedirects === '/') {
          subscription.unsubscribe();
          resolve();
        }
      });
    });
    await pressBack(true);
    await onHome;
    expect(router.url).toBe('/');
    expect(minimize).not.toHaveBeenCalled();

    await pressBack(true);
    expect(router.url).toBe('/');
    expect(minimize).toHaveBeenCalledTimes(1);
  });

  it.each(['/training', '/history', '/profile'])('returns from tab %s to Inicio instead of revisiting Salud', async (url) => {
    const { router } = await open('/health');
    await router.navigateByUrl(url);
    await pressBack(true);
    expect(router.url).toBe('/');
    expect(minimize).not.toHaveBeenCalled();
    expect(historyBack).not.toHaveBeenCalled();
  });

  it.each([true, false])('minimizes on Inicio (browser can go Back: %s)', async (canGoBack) => {
    const { router } = await open('/');
    await pressBack(canGoBack);
    expect(router.url).toBe('/');
    expect(minimize).toHaveBeenCalledTimes(1);
    expect(historyBack).not.toHaveBeenCalled();
  });
});
