import { Expense } from '../models/expense.models';

/**
 * Returns a new array of the expenses, newest first by `dateAdded`.
 * The input is not modified; expenses added at the same instant keep their order.
 */
export function sortExpensesNewestFirst(expenses: readonly Expense[]): Expense[] {
  return [...expenses].sort((a, b) => b.dateAdded.localeCompare(a.dateAdded));
}
