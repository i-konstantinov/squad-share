import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { ConfirmationDialogService } from '../../../../shared/services/confirmation-dialog.service';
import { calculateExpenseShares } from '../../utils/calculate-expense-shares';

@Component({
  imports: [DatePipe, MoneyPipe, RouterLink],
  selector: 'app-expense-details',
  styleUrl: './expense-details.css',
  templateUrl: './expense-details.html',
})
export class ExpenseDetails {
  private readonly store = inject(SquadShareStore);
  private readonly router = inject(Router);
  private readonly confirmation = inject(ConfirmationDialogService);

  private readonly expenseId = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('id'))),
    { initialValue: null },
  );

  protected readonly expense = computed(
    () => this.store.expenses().find((e) => e.id === this.expenseId()) ?? null,
  );

  protected readonly details = computed(() => {
    const expense = this.expense();
    if (!expense) {
      return null;
    }

    const activeMemberId = this.store.activeMemberId();
    const names = new Map(this.store.members().map((m) => [m.id, m.name]));
    const person = (id: string) => ({
      id,
      name: names.get(id) ?? 'Unknown member',
      isYou: id === activeMemberId,
    });

    // The same calculation the balances use, so the breakdown always matches them.
    const shares = calculateExpenseShares(expense);
    const breakdown = expense.participantIds.map((id) => ({
      ...person(id),
      shareCents: shares[id],
      isPayer: id === expense.payerId,
    }));
    const shareValues = breakdown.map((row) => row.shareCents);

    return {
      ...expense,
      payer: person(expense.payerId),
      creator: person(expense.creatorId),
      breakdown,
      payerTakesPart: expense.participantIds.includes(expense.payerId),
      splitsUnevenly: Math.max(...shareValues) !== Math.min(...shareValues),
      // Mirrors the rule enforced by SquadShareStore.removeExpense().
      canDelete: activeMemberId === expense.payerId || activeMemberId === expense.creatorId,
    };
  });

  protected readonly error = signal<string | null>(null);

  protected async deleteExpense(): Promise<void> {
    const expense = this.expense();
    if (!expense) {
      return;
    }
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
      return;
    }

    // The page would have nothing left to show, so go back to the list.
    await this.router.navigate(['/expenses']);
  }
}
