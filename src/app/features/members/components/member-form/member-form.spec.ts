import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MEMBER_NAME_MAX_LENGTH as NAME_MAX_LENGTH } from '../../utils/member-name-validation';
import { MemberForm } from './member-form';

describe('MemberForm', () => {
  let fixture: ComponentFixture<MemberForm>;
  let element: HTMLElement;
  let closed: ReturnType<typeof vi.fn<(value: string | undefined) => void>>;

  const nameInput = () => element.querySelector('#member-name') as HTMLInputElement;
  const button = (label: string) =>
    Array.from(element.querySelectorAll('button')).find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === label,
    ) as HTMLButtonElement;
  // The inline error message, without the "Error:" prefix that only screen readers hear.
  const error = () =>
    element.querySelector('#member-name-error')?.textContent?.trim().replace(/^Error:\s*/, '') ?? null;

  async function type(value: string): Promise<void> {
    nameInput().value = value;
    nameInput().dispatchEvent(new Event('input'));
    nameInput().dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function click(target: HTMLElement): Promise<void> {
    target.click();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [MemberForm] }).compileComponents();

    fixture = TestBed.createComponent(MemberForm);
    element = fixture.nativeElement;
    closed = vi.fn();
    fixture.componentInstance.close.subscribe(closed);
    await fixture.whenStable();
  });

  describe('creating', () => {
    it('emits the trimmed name', async () => {
      await type('  Dave  ');
      await click(button('Submit'));

      expect(closed).toHaveBeenCalledExactlyOnceWith('Dave');
    });

    it(`accepts a name of exactly ${NAME_MAX_LENGTH} characters`, async () => {
      const name = 'A'.repeat(NAME_MAX_LENGTH);
      await type(name);
      await click(button('Submit'));

      expect(closed).toHaveBeenCalledExactlyOnceWith(name);
    });
  });

  describe('validation feedback', () => {
    it('shows what is missing on submit, focuses the field and does not emit', async () => {
      await click(button('Submit'));

      expect(error()).toBe('Enter a name.');
      expect(nameInput().getAttribute('aria-invalid')).toBe('true');
      expect(document.activeElement).toBe(nameInput());
      expect(closed).not.toHaveBeenCalled();
    });

    it('treats a whitespace-only name as missing', async () => {
      await type('   ');
      expect(error()).toBe('Enter a name.');

      await click(button('Submit'));
      expect(closed).not.toHaveBeenCalled();
    });

    it(`rejects a name longer than ${NAME_MAX_LENGTH} characters`, async () => {
      await type('A'.repeat(NAME_MAX_LENGTH + 1));
      expect(error()).toBe(`Use at most ${NAME_MAX_LENGTH} characters.`);

      await click(button('Submit'));
      expect(closed).not.toHaveBeenCalled();
    });

    it('limits typing to the maximum length', () => {
      expect(nameInput().getAttribute('maxlength')).toBe(String(NAME_MAX_LENGTH));
    });

    it('rejects a name someone in the group already has, ignoring surrounding spaces', async () => {
      await type(' Anna ');
      expect(error()).toBe('Someone in the group already has this name.');

      await click(button('Submit'));
      expect(closed).not.toHaveBeenCalled();
    });

    it('clears the error once the name is fixed', async () => {
      await click(button('Submit'));
      await type('Dave');

      expect(error()).toBeNull();
      expect(nameInput().getAttribute('aria-invalid')).toBeNull();
    });

    it('does not show an error before the field is touched', () => {
      expect(error()).toBeNull();
    });
  });

  describe('accessibility', () => {
    it('labels the field, marks it required and describes the rules', () => {
      expect(element.querySelector('label[for="member-name"]')?.textContent?.trim()).toBe('Name');
      expect(nameInput().getAttribute('aria-required')).toBe('true');
      expect(nameInput().getAttribute('aria-describedby')).toBe('member-name-hint');
      expect(element.querySelector('#member-name-hint')?.textContent).toContain(String(NAME_MAX_LENGTH));
    });

    it('links the inline error to the field and announces it as an error', async () => {
      await type('');

      expect(nameInput().getAttribute('aria-describedby')?.split(' ')).toContain('member-name-error');
      expect(element.querySelector('#member-name-error')?.textContent?.trim()).toMatch(/^Error:/);
    });
  });

  describe('closing', () => {
    it.each(['Cancel', 'Close'])('emits undefined when %s is clicked, even with a filled form', async (label) => {
      await type('Dave');
      await click(button(label));

      expect(closed).toHaveBeenCalledExactlyOnceWith(undefined);
    });

    it('emits undefined when Escape is pressed', async () => {
      nameInput().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await fixture.whenStable();

      expect(closed).toHaveBeenCalledExactlyOnceWith(undefined);
    });
  });
});
