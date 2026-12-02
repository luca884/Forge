import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FgToastOutletComponent } from './toast-outlet.component';
import { ToastService } from './toast.service';

describe('FgToastOutletComponent', () => {
  let fixture: ComponentFixture<FgToastOutletComponent>;
  let service: ToastService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FgToastOutletComponent],
    }).compileComponents();

    service = TestBed.inject(ToastService);
    fixture = TestBed.createComponent(FgToastOutletComponent);
    fixture.detectChanges();
  });

  it('renders no fg-toast elements when the queue is empty', () => {
    const toasts = fixture.debugElement.queryAll(By.css('fg-toast'));
    expect(toasts).toHaveLength(0);
  });

  it('keeps the toast stack below the top safe-area inset (status bar / notch)', () => {
    const stack = (fixture.nativeElement as HTMLElement).firstElementChild as HTMLElement;

    expect(stack.className).toContain('fixed');
    expect(stack.className).toContain('safe-area-inset-top');
    expect(stack.className).toContain('--safe-area-inset-top');
    expect(stack.className).not.toMatch(/(^|\s)top-4(\s|$)/);
  });

  it('renders one fg-toast when one toast is in the queue', () => {
    service.show({ title: 'Hello', duration: 0 });
    fixture.detectChanges();

    const toasts = fixture.debugElement.queryAll(By.css('fg-toast'));
    expect(toasts).toHaveLength(1);
  });

  it('renders N fg-toast elements for N toasts', () => {
    service.show({ title: 'First', duration: 0 });
    service.show({ title: 'Second', duration: 0 });
    service.show({ title: 'Third', duration: 0 });
    fixture.detectChanges();

    const toasts = fixture.debugElement.queryAll(By.css('fg-toast'));
    expect(toasts).toHaveLength(3);
  });

  it('passes the correct title to each fg-toast', () => {
    service.show({ title: 'Toast Alpha', duration: 0 });
    service.show({ title: 'Toast Beta', duration: 0 });
    fixture.detectChanges();

    const nativeEl = fixture.nativeElement as HTMLElement;
    expect(nativeEl.textContent).toContain('Toast Alpha');
    expect(nativeEl.textContent).toContain('Toast Beta');
  });

  it('runs the action handler and dismisses the toast when actionClick is emitted', () => {
    const handler = jest.fn();
    service.show({ title: 'Update', duration: 0, action: { label: 'Actualizar', handler } });
    fixture.detectChanges();

    const toastEl = fixture.debugElement.query(By.css('fg-toast'));
    (toastEl.componentInstance as { actionClick: { emit: () => void } }).actionClick.emit();
    fixture.detectChanges();

    expect(handler).toHaveBeenCalledTimes(1);
    expect(fixture.debugElement.queryAll(By.css('fg-toast'))).toHaveLength(0);
  });

  it('removes the toast from view when dismiss is emitted on the fg-toast', async () => {
    service.show({ title: 'Dismissable', duration: 0 });
    fixture.detectChanges();
    expect(fixture.debugElement.queryAll(By.css('fg-toast'))).toHaveLength(1);

    // Trigger dismiss via the component's dismiss output
    const toastEl = fixture.debugElement.query(By.css('fg-toast'));
    expect(toastEl).not.toBeNull();
    (toastEl.componentInstance as { dismiss: { emit: () => void } }).dismiss.emit();
    fixture.detectChanges();

    expect(fixture.debugElement.queryAll(By.css('fg-toast'))).toHaveLength(0);
  });
});
