import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

export const RECENT_EXPENSES_LIMIT = 5;

@Component({
  imports: [DatePipe, MoneyPipe],
  selector: 'app-recent-expenses',
  styleUrl: './recent-expenses.css',
  templateUrl: './recent-expenses.html',
})
export class RecentExpenses {
  private readonly store = inject(SquadShareStore);

  private readonly memberNames = computed(
    () => new Map(this.store.members().map((m) => [m.id, m.name])),
  );

  protected readonly expenses = computed(() =>
    [...this.store.expenses()]
      .sort((a, b) => b.dateAdded.localeCompare(a.dateAdded))
      .slice(0, RECENT_EXPENSES_LIMIT)
      .map((expense) => ({
        ...expense,
        payerName: this.memberNames().get(expense.payerId) ?? 'Unknown member',
      })),
  );
}
