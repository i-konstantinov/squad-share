import { Dialog } from '@angular/cdk/dialog';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, outputBinding, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { ConfirmationDialogService } from '../../../../shared/services/confirmation-dialog.service';
import { NewExpense } from '../../models/expense.models';
import { sortExpensesNewestFirst } from '../../utils/sort-expenses';
import { ExpenseForm } from '../expense-form/expense-form';

@Component({
  imports: [DatePipe, MoneyPipe, RouterLink],
  selector: 'app-expenses-history',
  styleUrl: './expenses-history.css',
  templateUrl: './expenses-history.html',
})
export class ExpensesHistory {
  private readonly store = inject(SquadShareStore);
  private readonly confirmation = inject(ConfirmationDialogService);
  private readonly dialog = inject(Dialog);

  private readonly memberNames = computed(
    () => new Map(this.store.members().map((m) => [m.id, m.name])),
  );

  protected readonly expenses = computed(() => {
    const names = this.memberNames();
    const activeMemberId = this.store.activeMemberId();

    return sortExpensesNewestFirst(this.store.expenses()).map((expense) => ({
      ...expense,
      payerName: names.get(expense.payerId) ?? 'Unknown member',
      creatorName:
        expense.creatorId !== expense.payerId ? (names.get(expense.creatorId) ?? 'Unknown member') : null,
      // Mirrors the rule enforced by SquadShareStore.removeExpense().
      canDelete: activeMemberId === expense.payerId || activeMemberId === expense.creatorId,
    }));
  });

  protected readonly error = signal<string | null>(null);

  
  protected openExpenseForm(): void {
    this.error.set(null);

    const ref = this.dialog.open(ExpenseForm, {
      disableClose: true,
      ariaLabelledBy: 'expense-form-title',
      autoFocus: '#expense-title',
      width: 'calc(100vw - 2rem)',
      maxWidth: '32rem',
      backdropClass: ['bg-slate-950/50', 'backdrop-blur-sm'],
      bindings: [
        outputBinding<NewExpense | undefined>('close', (expense) => {
          ref.close();
          if (expense) {
            this.addExpense(expense);
          }
        }),
      ],
    });
  }

  private addExpense(expense: NewExpense): void {
    try {
      this.store.addExpense(expense);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not add the expense');
    }
  }

  protected async deleteExpense(expense: { id: string; title: string }): Promise<void> {
    this.error.set(null);

    const confirmed = await this.confirmation.confirm(
      `"${expense.title}" will be removed for everyone, and balances will be recalculated.`,
      { title: 'Delete expense?', confirmLabel: 'Delete', danger: true },
    );
    if (!confirmed) {
      return;
    }

    try {
      this.store.removeExpense(expense.id);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not delete the expense');
    }
  }
}
