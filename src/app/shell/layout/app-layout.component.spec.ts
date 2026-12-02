import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AppLayoutComponent } from './app-layout.component';
import { ActiveSessionBarComponent } from '@features/training/ui/components/active-session-bar.component';

@Component({ standalone: true, template: '' })
class BlankPage {}

@Component({
  standalone: true,
  template: `
    <input id="first" />
    <input id="second" />
    <textarea></textarea>
    <select><option>Option</option></select>
    <div contenteditable="true" tabindex="0">Editable</div>
    <input type="checkbox" />
    <input type="radio" />
    <input type="button" />
    <input type="range" />
  `,
})
class FormPage {}

/** Stands in for the real bar, which reads the database. */
@Component({ selector: 'fg-active-session-bar', standalone: true, template: '' })
class ActiveSessionBarStub {}

describe('AppLayoutComponent', () => {
  let fixture: ComponentFixture<AppLayoutComponent>;
  const nav = () => (fixture.nativeElement as HTMLElement).querySelector('fg-bottom-nav');
  const bar = () => (fixture.nativeElement as HTMLElement).querySelector('fg-active-session-bar');
  const element = (selector: string) => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector)!;
  const footer = () => element('.app-layout__footer');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppLayoutComponent],
      providers: [
        provideRouter([
          { path: 'home', component: BlankPage },
          { path: 'form', component: FormPage },
          { path: 'today', component: BlankPage, data: { hideActiveSessionBar: true } },
          {
            path: 'feature',
            children: [{ path: 'focus', component: BlankPage, data: { hideBottomNav: true } }],
          },
        ]),
      ],
    })
      .overrideComponent(AppLayoutComponent, {
        remove: { imports: [ActiveSessionBarComponent] },
        add: { imports: [ActiveSessionBarStub] },
      })
      .compileComponents();
    fixture = TestBed.createComponent(AppLayoutComponent);
  });

  async function go(url: string): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
  }

  it('shows the bottom nav on regular pages', async () => {
    await go('/home');
    expect(nav()).not.toBeNull();
  });

  it('keeps the footer outside the scroll container and lets the main shrink', async () => {
    await go('/home');
    const host = fixture.nativeElement as HTMLElement;
    const main = host.querySelector('main')!;
    const footer = nav()!.closest('footer')!;
    expect(main.nextElementSibling).toBe(footer);
    expect(main.hasAttribute('cdkscrollable')).toBe(true);
    expect(main.style.minHeight).toBe('0px');
  });

  it.each(['#first', 'textarea', 'select', '[contenteditable]'])(
    'hides the footer while %s has focus and restores it on blur',
    async (selector) => {
      await go('/form');
      const field = element(selector);
      expect(footer().hidden).toBe(false);

      field.focus();
      expect(document.activeElement).toBe(field);
      fixture.detectChanges();
      expect(footer().hidden).toBe(true);

      field.blur();
      await Promise.resolve();
      fixture.detectChanges();
      expect(footer().hidden).toBe(false);
    },
  );

  it('keeps the footer hidden throughout a focus move between inputs', async () => {
    await go('/form');
    element('#first').focus();
    fixture.detectChanges();
    expect(footer().hidden).toBe(true);

    const captureFooterDuringTransfer = jest.fn(() => {
      fixture.detectChanges();
      return footer().hidden;
    });
    document.addEventListener('focusout', captureFooterDuringTransfer, { once: true });
    element('#second').focus();
    expect(captureFooterDuringTransfer).toHaveReturnedWith(true);
    await Promise.resolve();
    fixture.detectChanges();
    expect(footer().hidden).toBe(true);
  });

  it.each(['checkbox', 'radio', 'button', 'range'])('keeps the footer visible on %s focus', async (type) => {
    await go('/form');
    const field = element(`input[type="${type}"]`);
    field.focus();
    expect(document.activeElement).toBe(field);
    fixture.detectChanges();
    expect(footer().hidden).toBe(false);
  });

  it('hides the bottom nav when the active (nested) route asks for it', async () => {
    await go('/feature/focus');
    expect(nav()).toBeNull();
  });

  it('shows it again when leaving the route that hid it', async () => {
    await go('/feature/focus');
    await go('/home');
    expect(nav()).not.toBeNull();
  });

  it('places the session-in-progress bar above the bottom nav on regular pages', async () => {
    await go('/home');
    expect(bar()).not.toBeNull();
    expect(bar()!.compareDocumentPosition(nav()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('leaves the bar out on a route that already offers the way back (Hoy)', async () => {
    await go('/today');
    expect(bar()).toBeNull();
    expect(nav()).not.toBeNull();
  });

  it('leaves the bar out together with the nav (the session itself)', async () => {
    await go('/feature/focus');
    expect(bar()).toBeNull();
  });

  it('renders no nav before the first navigation ends, so a hiding route never flashes it', () => {
    fixture.detectChanges();
    expect(nav()).toBeNull();
  });
});
