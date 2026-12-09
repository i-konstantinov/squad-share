import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { DEMO_MEMBERS } from '../../../../shared/data/demo-data';
import { NewExpense } from '../../models/expense.models';
import { ExpenseForm } from './expense-form';

const [ANNA, BEN, CLARA, JOHN, EMMA] = DEMO_MEMBERS;

describe('ExpenseForm', () => {
  let fixture: ComponentFixture<ExpenseForm>;
  let element: HTMLElement;
  let closed: ReturnType<typeof vi.fn<(value: NewExpense | undefined) => void>>;

  const input = (id: string) => element.querySelector(`#${id}`) as HTMLInputElement;
  const select = () => element.querySelector('#expense-payer') as HTMLSelectElement;
  const checkbox = (name: string) =>
    Array.from(element.querySelectorAll('fieldset label')).find((l) => l.textContent?.includes(name))!
      .querySelector('input') as HTMLInputElement;
  const button = (label: string) =>
    Array.from(element.querySelectorAll('button')).find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === label,
    ) as HTMLButtonElement;
  // Inline error messages, without the "Error:" prefix that only screen readers hear.
  const errors = () =>
    Array.from(element.querySelectorAll('[id$="-error"]')).map((e) =>
      e.textContent?.trim().replace(/^Error:\s*/, ''),
    );
  const summary = () => element.querySelector('[role="alert"]');

  async function type(id: string, value: string): Promise<void> {
    input(id).value = value;
    input(id).dispatchEvent(new Event('input'));
    input(id).dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function choosePayer(memberId: string): Promise<void> {
    select().value = memberId;
    select().dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  async function click(target: HTMLElement): Promise<void> {
    target.click();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ExpenseForm] }).compileComponents();
    TestBed.inject(SquadShareStore).selectMember(ANNA.id);

    fixture = TestBed.createComponent(ExpenseForm);
    element = fixture.nativeElement;
    closed = vi.fn();
    fixture.componentInstance.close.subscribe(closed);
    await fixture.whenStable();
  });

  describe('creating', () => {
    it('emits the new expense with the amount converted to cents', async () => {
      await type('expense-title', '  Dinner  ');
      await type('expense-amount', '12.50');
      await choosePayer(BEN.id);
      await click(checkbox('John'));
      await click(checkbox('Emma'));

      await click(button('Submit'));

      expect(closed).toHaveBeenCalledExactlyOnceWith({
        title: 'Dinner',
        amountCents: 1250,
        payerId: BEN.id,
        participantIds: [ANNA.id, BEN.id, CLARA.id],
      });
    });

    it('starts with the active member as payer and everyone as a participant', async () => {
      await type('expense-title', 'Taxi');
      await type('expense-amount', '19,99');

      await click(button('Submit'));

      expect(closed).toHaveBeenCalledExactlyOnceWith({
        title: 'Taxi',
        amountCents: 1999,
        payerId: ANNA.id,
        participantIds: [ANNA.id, BEN.id, CLARA.id, JOHN.id, EMMA.id],
      });
    });
  });

  describe('validation feedback', () => {
    it('shows what is missing on submit, focuses the first problem and does not emit', async () => {
      await click(button('Submit'));

      expect(errors()).toEqual(['Enter a title.', 'Enter an amount.']);
      expect(input('expense-title').getAttribute('aria-invalid')).toBe('true');
      expect(document.activeElement).toBe(input('expense-title'));
      expect(closed).not.toHaveBeenCalled();
    });

    it('treats a whitespace-only title as missing', async () => {
      await type('expense-title', '   ');
      expect(errors()).toContain('Enter a title.');
    });

    it.each([
      ['12.345', 'Enter an amount like 12.50, with at most 2 decimals.'],
      ['abc', 'Enter an amount like 12.50, with at most 2 decimals.'],
      ['-5', 'Enter an amount like 12.50, with at most 2 decimals.'],
      ['0.00', 'The amount must be greater than €0.00.'],
    ])('rejects the amount "%s"', async (amount, message) => {
      await type('expense-title', 'Dinner');
      await type('expense-amount', amount);

      expect(errors()).toEqual([message]);

      await click(button('Submit'));
      expect(closed).not.toHaveBeenCalled();
    });

    it('requires at least one participant', async () => {
      await type('expense-title', 'Dinner');
      await type('expense-amount', '10');
      for (const member of DEMO_MEMBERS) {
        await click(checkbox(member.name));
      }

      await click(button('Submit'));

      expect(errors()).toEqual(['Select at least one participant.']);
      expect(document.activeElement).toBe(checkbox(ANNA.name));
      expect(closed).not.toHaveBeenCalled();

      await click(checkbox('Clara'));
      expect(errors()).toEqual([]);
    });

    it('does not show errors for untouched fields before a submit', () => {
      expect(errors()).toEqual([]);
    });
  });

  describe('accessibility', () => {
    it('gives every field a label, and groups the participants under a legend', () => {
      for (const id of ['expense-title', 'expense-amount', 'expense-payer']) {
        expect(element.querySelector(`label[for="${id}"]`)?.textContent?.trim()).toBeTruthy();
      }
      expect(element.querySelector('fieldset legend')?.textContent?.trim()).toBe('Split between');
      for (const member of DEMO_MEMBERS) {
        expect(checkbox(member.name).closest('label')?.textContent).toContain(member.name);
      }
    });

    it('marks required fields and describes the amount format', () => {
      for (const id of ['expense-title', 'expense-amount', 'expense-payer']) {
        expect(element.querySelector(`#${id}`)?.getAttribute('aria-required')).toBe('true');
      }
      expect(input('expense-amount').getAttribute('aria-describedby')).toBe('expense-amount-hint');
      expect(element.querySelector('#expense-amount-hint')?.textContent).toContain('12.50');
    });

    it('links each inline error to its field and announces it as an error', async () => {
      await type('expense-amount', '12.345');

      const field = input('expense-amount');
      expect(field.getAttribute('aria-invalid')).toBe('true');
      expect(field.getAttribute('aria-describedby')?.split(' ')).toContain('expense-amount-error');
      expect(element.querySelector('#expense-amount-error')?.textContent?.trim()).toMatch(/^Error:/);
    });

    it('shows an error summary on a failed submit, with links that move focus to each field', async () => {
      expect(summary()).toBeNull();

      await type('expense-amount', '10');
      await click(checkbox('Anna'));
      await click(checkbox('Ben'));
      await click(checkbox('Clara'));
      await click(checkbox('John'));
      await click(checkbox('Emma'));
      await click(button('Submit'));

      expect(summary()?.textContent).toContain('There are 2 problems');
      const links = Array.from(summary()!.querySelectorAll('button'));
      expect(links.map((b) => b.textContent?.trim())).toEqual([
        'Enter a title.',
        'Select at least one participant.',
      ]);

      await click(links[1]);
      expect(document.activeElement).toBe(checkbox('Anna'));
    });

    it('updates the summary as problems are fixed', async () => {
      await click(button('Submit'));
      expect(summary()?.textContent).toContain('There are 2 problems');

      await type('expense-title', 'Dinner');
      expect(summary()?.textContent).toContain('There is 1 problem');
    });
  });

  describe('closing', () => {
    it.each(['Cancel', 'Close'])('emits undefined when %s is clicked, even with a filled form', async (label) => {
      await type('expense-title', 'Dinner');
      await type('expense-amount', '12.50');

      await click(button(label));

      expect(closed).toHaveBeenCalledExactlyOnceWith(undefined);
    });

    it('emits undefined when Escape is pressed', async () => {
      input('expense-title').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await fixture.whenStable();

      expect(closed).toHaveBeenCalledExactlyOnceWith(undefined);
    });
  });
});
