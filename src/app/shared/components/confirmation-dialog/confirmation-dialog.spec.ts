import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmationDialogService } from '../../services/confirmation-dialog.service';
import { ConfirmationDialog } from './confirmation-dialog';

describe('ConfirmationDialog', () => {
  let fixture: ComponentFixture<ConfirmationDialog>;
  let element: HTMLElement;

  const buttons = () => Array.from(element.querySelectorAll('button'));
  const button = (label: string) => buttons().find((b) => b.textContent?.trim() === label) as HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ConfirmationDialog] }).compileComponents();

    fixture = TestBed.createComponent(ConfirmationDialog);
    fixture.componentRef.setInput('message', 'Delete this expense?');
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('shows the message with default title and labels', () => {
    expect(element.textContent).toContain('Delete this expense?');
    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Are you sure?');
    expect(buttons().map((b) => b.textContent?.trim())).toEqual(['Cancel', 'Confirm']);
  });

  it('emits confirm when Confirm is clicked', () => {
    const confirm = vi.fn();
    const dismiss = vi.fn();
    fixture.componentInstance.confirm.subscribe(confirm);
    fixture.componentInstance.dismiss.subscribe(dismiss);

    button('Confirm').click();

    expect(confirm).toHaveBeenCalledOnce();
    expect(dismiss).not.toHaveBeenCalled();
  });

  it('emits dismiss when Cancel is clicked', () => {
    const confirm = vi.fn();
    const dismiss = vi.fn();
    fixture.componentInstance.confirm.subscribe(confirm);
    fixture.componentInstance.dismiss.subscribe(dismiss);

    button('Cancel').click();

    expect(dismiss).toHaveBeenCalledOnce();
    expect(confirm).not.toHaveBeenCalled();
  });

  it('styles the confirm button as destructive when danger is set', async () => {
    fixture.componentRef.setInput('danger', true);
    fixture.componentRef.setInput('confirmLabel', 'Delete');
    await fixture.whenStable();

    expect(button('Delete').classList).toContain('bg-red-600');
    expect(button('Delete').classList).toContain('rounded-lg');
  });
});

describe('ConfirmationDialogService', () => {
  let service: ConfirmationDialogService;

  // The modal renders in the CDK overlay container at the end of <body>.
  const dialogButton = (label: string) =>
    Array.from(document.querySelectorAll('.cdk-overlay-container button')).find(
      (b) => b.textContent?.trim() === label,
    ) as HTMLButtonElement;

  /** Opens the modal and renders it; returns the pending result. */
  function open(message = 'Leave without saving?'): Promise<boolean> {
    const result = service.confirm(message, { confirmLabel: 'Leave', danger: true });
    TestBed.tick();
    return result;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ConfirmationDialogService);
  });

  it('shows the message and options in a modal', async () => {
    const result = open();

    expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
    expect(document.querySelector('.cdk-overlay-container')?.textContent).toContain('Leave without saving?');
    expect(dialogButton('Leave').classList).toContain('bg-red-600');

    dialogButton('Cancel').click();
    await result;
  });

  it('is named by its title and described by its message, for screen readers', async () => {
    const result = service.confirm('Groceries will be removed.', { title: 'Delete expense?' });
    TestBed.tick();

    const dialog = document.querySelector('[role="alertdialog"]')!;
    const textOf = (attr: string) => document.getElementById(dialog.getAttribute(attr)!)?.textContent?.trim();
    expect(textOf('aria-labelledby')).toBe('Delete expense?');
    expect(textOf('aria-describedby')).toBe('Groceries will be removed.');

    dialogButton('Cancel').click();
    await result;
  });

  it('resolves true only when Confirm is clicked', async () => {
    const result = open();
    dialogButton('Leave').click();
    await expect(result).resolves.toBe(true);
  });

  it('resolves false when Cancel is clicked', async () => {
    const result = open();
    dialogButton('Cancel').click();
    await expect(result).resolves.toBe(false);
  });

  it('resolves false when closed with Escape', async () => {
    const result = open();
    // CDK checks the legacy keyCode, which real key presses set but synthetic events do not by default.
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    await expect(result).resolves.toBe(false);
  });

  it('resolves false when the backdrop is clicked', async () => {
    const result = open();
    (document.querySelector('.cdk-overlay-backdrop') as HTMLElement).click();
    await expect(result).resolves.toBe(false);
  });
});
