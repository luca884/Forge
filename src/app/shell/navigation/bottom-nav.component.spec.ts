import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { By } from '@angular/platform-browser';
import { Component, DebugElement } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { BottomNavComponent } from './bottom-nav.component';

@Component({ standalone: true, template: '' })
class BlankPage {}

describe('BottomNavComponent', () => {
  let fixture: ComponentFixture<BottomNavComponent>;
  let component: BottomNavComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BottomNavComponent, RouterTestingModule],
    }).compileComponents();

    fixture = TestBed.createComponent(BottomNavComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function getTabs(): DebugElement[] {
    return fixture.debugElement.queryAll(By.css('a.bottom-nav__tab'));
  }

  function getHref(tab: DebugElement): string {
    return (tab.nativeElement as HTMLAnchorElement).getAttribute('href') ?? '';
  }

  it('renderiza sin errores', () => {
    expect(component).toBeTruthy();
  });

  it('muestra en orden las cuatro pestañas con sus destinos', () => {
    expect(getTabs().map((tab) => [
      (tab.nativeElement as HTMLAnchorElement).textContent?.trim(), getHref(tab),
    ])).toEqual([
      ['Inicio', '/'], ['Entrenar', '/training'], ['Historial', '/history'], ['Perfil', '/profile'],
    ]);
  });

  it('todos los tabs tienen aria-label', () => {
    getTabs().forEach((tab) => {
      const el = tab.nativeElement as HTMLElement;
      expect(el.getAttribute('aria-label')).toBeTruthy();
    });
  });

  it('cada pestaña muestra un ícono SVG', () => {
    expect(getTabs().map((tab) => tab.queryAll(By.css('svg')).length)).toEqual([1, 1, 1, 1]);
  });

  it('los íconos miden 22px', () => {
    getTabs().slice(1).forEach((tab) => {
      const icon = tab.query(By.css('fg-icon')).componentInstance as { size: () => number };
      expect(icon.size()).toBe(22);
    });
  });
});

describe('BottomNavComponent · pestaña activa', () => {
  let fixture: ComponentFixture<BottomNavComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BottomNavComponent],
      providers: [
        provideRouter([
          { path: 'training', component: BlankPage },
          { path: '', component: BlankPage },
          { path: 'history', component: BlankPage },
          { path: 'training/history/:id', component: BlankPage },
          { path: 'profile', component: BlankPage },
          { path: 'nutrition/meals/:id/edit', component: BlankPage },
          { path: 'health/body/new', component: BlankPage },
          { path: 'activities/:id', component: BlankPage },
          { path: 'routines/:id', component: BlankPage },
          { path: 'exercises/new', component: BlankPage },
          { path: 'progress/prs', component: BlankPage },
          { path: 'nowhere', component: BlankPage },
        ]),
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(BottomNavComponent);
    fixture.detectChanges();
  });

  it.each([
    ['/', 'Inicio'], ['/training', 'Entrenar'], ['/training/history/1', 'Entrenar'],
    ['/history', 'Historial'], ['/profile', 'Perfil'],
    ['/nutrition/meals/1/edit?day=2026-01-01', 'Inicio'],
    ['/health/body/new', 'Inicio'], ['/activities/1', 'Inicio'],
    ['/routines/1', 'Entrenar'], ['/exercises/new', 'Entrenar'],
    ['/progress/prs#records', 'Entrenar'],
  ])('marca solo la pestaña %s con aria-current="page"', async (url, label) => {
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(Array.from(host.querySelectorAll('a[aria-current="page"]'), (tab) => tab.textContent?.trim()))
      .toEqual([label]);
  });

  it('no marca ninguna pestaña en una ruta fuera de las cuatro áreas', async () => {
    await TestBed.inject(Router).navigateByUrl('/nowhere');
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelectorAll('a[aria-current="page"]')).toHaveLength(0);
    expect(host.querySelectorAll('a.active')).toHaveLength(0);
  });
});
