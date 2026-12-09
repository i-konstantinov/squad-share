import { DEMO_EXPENSES } from '../../../shared/data/demo-data';
import { sortExpensesNewestFirst } from './sort-expenses';

describe('sortExpensesNewestFirst', () => {
  it('orders expenses by dateAdded, newest first', () => {
    expect(sortExpensesNewestFirst(DEMO_EXPENSES).map((e) => e.id)).toEqual(['exp-3', 'exp-2', 'exp-1']);
  });

  it('does not modify the input array', () => {
    const input = [...DEMO_EXPENSES];
    sortExpensesNewestFirst(input);
    expect(input).toEqual(DEMO_EXPENSES);
  });

  it('keeps the original order of expenses added at the same instant', () => {
    const at = '2026-12-01T10:00:00Z';
    const same = DEMO_EXPENSES.map((e) => ({ ...e, dateAdded: at }));
    expect(sortExpensesNewestFirst(same).map((e) => e.id)).toEqual(['exp-1', 'exp-2', 'exp-3']);
  });
});
