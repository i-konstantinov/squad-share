import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { DEMO_MEMBERS } from '../../../../shared/data/demo-data';
import { RECENT_EXPENSES_LIMIT, RecentExpenses } from './recent-expenses';

describe('RecentExpenses', () => {
  let fixture: ComponentFixture<RecentExpenses>;
  let element: HTMLElement;
  let store: SquadShareStore;

  const rows = () => Array.from(element.querySelectorAll('li'));
  const titles = () => rows().map((li) => li.querySelector('p')?.textContent?.trim());

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RecentExpenses] }).compileComponents();

    store = TestBed.inject(SquadShareStore);
    store.selectMember(DEMO_MEMBERS[0].id);

    fixture = TestBed.createComponent(RecentExpenses);
    element = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('lists expenses newest first', () => {
    expect(titles()).toEqual(['Taxi', 'Concert tickets', 'Groceries']);
  });

  it('shows the payer, date and total amount of each expense', () => {
    const taxi = rows()[0].textContent ?? '';
    expect(taxi).toContain('Paid by Clara');
    expect(taxi).toContain('Dec');
    expect(taxi).toContain('2026');
    expect(taxi).toContain('€10.00');
  });

  it(`shows at most ${RECENT_EXPENSES_LIMIT} expenses`, async () => {
    for (const title of ['Pizza', 'Cinema', 'Coffee']) {
      store.addExpense({
        title,
        amountCents: 900,
        payerId: DEMO_MEMBERS[0].id,
        participantIds: [DEMO_MEMBERS[0].id, DEMO_MEMBERS[1].id],
      });
    }
    await fixture.whenStable();

    expect(rows().length).toBe(RECENT_EXPENSES_LIMIT);
    expect(titles()).not.toContain('Groceries');
  });

  it('shows an empty state when there are no expenses', async () => {
    store.clearExpenses();
    await fixture.whenStable();

    expect(rows().length).toBe(0);
    expect(element.textContent).toContain('No expenses yet');
  });
});
