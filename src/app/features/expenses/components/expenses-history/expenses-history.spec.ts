import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { DEMO_MEMBERS } from '../../../../shared/data/demo-data';
import { ConfirmationDialogService } from '../../../../shared/services/confirmation-dialog.service';
import { ExpensesHistory } from './expenses-history';

const [ANNA, BEN, CLARA, JOHN] = DEMO_MEMBERS;

describe('ExpensesHistory', () => {
  let fixture: ComponentFixture<ExpensesHistory>;
  let element: HTMLElement;
  let store: SquadShareStore;
  let confirm: ReturnType<typeof vi.fn>;

  const rows = () => Array.from(element.querySelectorAll('li'));
  const titles = () => rows().map((li) => li.querySelector('p')?.textContent?.trim());
  const rowFor = (title: string) => rows().find((li) => li.querySelector('p')?.textContent?.trim() === title)!;
  const deleteButtonFor = (title: string) =>
    rowFor(title).querySelector<HTMLButtonElement>(`button[aria-label="Delete ${title}"]`);

  async function render(activeMemberId: string): Promise<void> {
    store.selectMember(activeMemberId);
    fixture = TestBed.createComponent(ExpensesHistory);
    element = fixture.nativeElement;
    await fixture.whenStable();
  }

  beforeEach(async () => {
    confirm = vi.fn().mockResolvedValue(true);

    await TestBed.configureTestingModule({
      imports: [ExpensesHistory],
      providers: [provideRouter([]), { provide: ConfirmationDialogService, useValue: { confirm } }],
    }).compileComponents();

    store = TestBed.inject(SquadShareStore);
  });

  it('lists every expense newest first', async () => {
    await render(ANNA.id);
    expect(titles()).toEqual(['Taxi', 'Concert tickets', 'Groceries']);
    expect(element.textContent).toContain('3 expenses');
  });

  it('shows the title, amount, payer and date of each expense', async () => {
    await render(ANNA.id);
    const taxi = rowFor('Taxi').textContent ?? '';
    expect(taxi).toContain('Paid by Clara');
    expect(taxi).toContain('Dec');
    expect(taxi).toContain('€10.00');
  });

  it('shows the creator only when someone other than the payer added the expense', async () => {
    await render(ANNA.id);
    expect(rowFor('Concert tickets').textContent).toContain('Added by Anna'); // Ben paid, Anna logged it
    expect(rowFor('Groceries').textContent).not.toContain('Added by');
  });

  it.each([
    { member: ANNA, deletable: ['Concert tickets', 'Groceries'] }, // payer of Groceries, creator of Concert tickets
    { member: BEN, deletable: ['Concert tickets'] }, // payer only
    { member: CLARA, deletable: ['Taxi'] },
    { member: JOHN, deletable: [] }, // only a participant
  ])('shows delete buttons only where $member.name is the payer or creator', async ({ member, deletable }) => {
    await render(member.id);
    const withButton = titles().filter((t) => deleteButtonFor(t!) !== null);
    expect(withButton).toEqual(deletable);
  });

  it('deletes the expense after the user confirms', async () => {
    await render(ANNA.id);

    deleteButtonFor('Groceries')!.click();
    await fixture.whenStable();

    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining('Groceries'),
      expect.objectContaining({ danger: true }),
    );
    expect(store.expenses().some((e) => e.title === 'Groceries')).toBe(false);
    expect(titles()).toEqual(['Taxi', 'Concert tickets']);
  });

  it('announces the delete and moves focus to the heading, since the focused row is gone', async () => {
    await render(ANNA.id);

    deleteButtonFor('Groceries')!.click();
    await fixture.whenStable();

    expect(element.querySelector('[role="status"]')?.textContent).toContain('"Groceries" deleted.');
    expect(document.activeElement).toBe(element.querySelector('h2'));
  });

  it('keeps the expense when the user cancels', async () => {
    confirm.mockResolvedValue(false);
    await render(ANNA.id);

    deleteButtonFor('Groceries')!.click();
    await fixture.whenStable();

    expect(store.expenses().some((e) => e.title === 'Groceries')).toBe(true);
  });

  it('shows the store error if the delete is refused', async () => {
    await render(ANNA.id);
    vi.spyOn(store, 'removeExpense').mockImplementation(() => {
      throw new Error('Only the payer or creator can delete this expense');
    });

    deleteButtonFor('Groceries')!.click();
    await fixture.whenStable();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Only the payer or creator');
  });

  it('shows an empty state when there are no expenses', async () => {
    store.clearExpenses();
    await render(ANNA.id);

    expect(rows().length).toBe(0);
    expect(element.textContent).toContain('No expenses yet');
  });

  describe('creating an expense', () => {
    // The form renders in the CDK overlay container at the end of <body>.
    const modal = () => document.querySelector<HTMLElement>('app-expense-form');
    const modalButton = (label: string) =>
      Array.from(modal()!.querySelectorAll('button')).find(
        (b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === label,
      ) as HTMLButtonElement;

    async function openForm(): Promise<void> {
      const add = Array.from(element.querySelectorAll('button')).find((b) => b.textContent?.includes('Add expense'))!;
      add.click();
      await fixture.whenStable();
    }

    async function fill(title: string, amount: string): Promise<void> {
      for (const [id, value] of [['expense-title', title], ['expense-amount', amount]]) {
        const input = modal()!.querySelector(`#${id}`) as HTMLInputElement;
        input.value = value;
        input.dispatchEvent(new Event('input'));
      }
      await fixture.whenStable();
    }

    it('adds the submitted expense through the store and shows it first', async () => {
      await render(BEN.id);
      await openForm();
      await fill('Pizza', '24.90');

      modalButton('Submit').click();
      await fixture.whenStable();

      expect(modal()).toBeNull();
      const added = store.expenses().find((e) => e.title === 'Pizza');
      expect(added).toMatchObject({ amountCents: 2490, payerId: BEN.id, creatorId: BEN.id });
      expect(titles()[0]).toBe('Pizza');
      expect(deleteButtonFor('Pizza')).not.toBeNull();
      expect(element.querySelector('[role="status"]')?.textContent).toContain('"Pizza" added.');
    });

    it('closes without adding anything on Cancel', async () => {
      await render(ANNA.id);
      await openForm();
      await fill('Pizza', '24.90');

      modalButton('Cancel').click();
      await fixture.whenStable();

      expect(modal()).toBeNull();
      expect(store.expenses().length).toBe(3);
    });

    it('stays open when the user clicks outside it', async () => {
      await render(ANNA.id);
      await openForm();

      (document.querySelector('.cdk-overlay-backdrop') as HTMLElement).click();
      await fixture.whenStable();

      expect(modal()).not.toBeNull();
    });
  });
});
