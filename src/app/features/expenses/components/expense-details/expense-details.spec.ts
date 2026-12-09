import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { DEMO_MEMBERS } from '../../../../shared/data/demo-data';
import { ConfirmationDialogService } from '../../../../shared/services/confirmation-dialog.service';
import { ExpenseDetails } from './expense-details';

const [ANNA, , CLARA] = DEMO_MEMBERS;

describe('ExpenseDetails', () => {
  let harness: RouterTestingHarness;
  let element: HTMLElement;
  let store: SquadShareStore;
  let router: Router;
  let confirm: ReturnType<typeof vi.fn>;

  const deleteButton = () =>
    Array.from(element.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Delete expense');
  /** Joins the text of each child element with a space, as a screen reader would read separate blocks. */
  const text = (el: Element) =>
    Array.from(el.children)
      .map((child) => child.textContent?.replace(/\s+/g, ' ').trim())
      .join(' ');
  const breakdown = () =>
    Array.from(element.querySelectorAll('#expense-breakdown-title ~ ul > li')).map(text);
  const people = () => Array.from(element.querySelectorAll('dl > div')).map(text);

  async function open(expenseId: string, activeMemberId = ANNA.id): Promise<void> {
    store.selectMember(activeMemberId);
    await harness.navigateByUrl(`/expenses/${expenseId}`, ExpenseDetails);
    element = harness.routeNativeElement!;
    await harness.fixture.whenStable();
  }

  beforeEach(async () => {
    confirm = vi.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'expenses/:id', component: ExpenseDetails }]),
        { provide: ConfirmationDialogService, useValue: { confirm } },
      ],
    });
    store = TestBed.inject(SquadShareStore);
    harness = await RouterTestingHarness.create();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  it('shows the title, date, amount, payer and creator', async () => {
    await open('exp-2'); // Concert tickets: Ben paid, Anna logged it

    expect(element.querySelector('h2')?.textContent?.trim()).toBe('Concert tickets');
    expect(element.querySelector('time')?.textContent).toContain('Dec');
    expect(element.querySelector('header')?.textContent).toContain('€50.00');

    expect(people()).toEqual(['Paid by Ben', 'Created by Anna (you)']);
  });

  it('shows each participant’s share, with leftover cents going to the payer first', async () => {
    await open('exp-3'); // Taxi: €10.00 paid by Clara, split between Anna, Ben and Clara

    expect(breakdown()).toEqual(['Anna (you) €3.33', 'Ben €3.33', 'Clara Payer €3.34']);
    expect(element.textContent).toContain('does not divide evenly');
  });

  it('says when the payer is not part of the split', async () => {
    await open('exp-2');

    expect(breakdown()).toEqual(['Clara €25.00', 'John €25.00']);
    expect(element.textContent).toContain('Ben paid but is not part of the split.');
  });

  it('offers Delete only to the payer or the creator', async () => {
    await open('exp-3', ANNA.id); // only a participant
    expect(deleteButton()).toBeUndefined();
    expect(element.textContent).toContain('Only the payer or the creator can delete this expense.');

    await open('exp-3', CLARA.id); // the payer
    expect(deleteButton()).toBeDefined();
  });

  it('deletes the expense after the user confirms, and goes back to the list', async () => {
    await open('exp-3', CLARA.id);

    deleteButton()!.click();
    await harness.fixture.whenStable();

    expect(confirm).toHaveBeenCalledWith(
      expect.stringContaining('Taxi'),
      expect.objectContaining({ danger: true }),
    );
    expect(store.expenses().some((e) => e.id === 'exp-3')).toBe(false);
    expect(router.navigate).toHaveBeenCalledExactlyOnceWith(['/expenses']);
  });

  it('says so when the expense does not exist or was deleted', async () => {
    await open('exp-unknown');

    expect(element.textContent).toContain('Expense not found');
    expect(element.querySelector('article')).toBeNull();
  });
});
