import { Component, computed, inject } from '@angular/core';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { RouterLink } from '@angular/router';

type BalanceStatus = 'receives' | 'owes' | 'settled';

const STATUS_LABELS: Record<BalanceStatus, string> = {
  receives: 'Receives',
  owes: 'Owes',
  settled: 'Settled',
};

// Bound as a string: Angular's [class] object syntax treats each key as a single class name
const STATUS_CLASSES: Record<BalanceStatus, string> = {
  receives: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  owes: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
  settled: 'bg-app-bg text-app-muted',
};

@Component({
  imports: [MoneyPipe, RouterLink],
  selector: 'app-member-balances',
  styleUrl: './member-balances.css',
  templateUrl: './member-balances.html',
})
export class MemberBalances {
  private readonly store = inject(SquadShareStore);

  /** One row per member, in member order, with a text label for the balance direction. */
  protected readonly rows = computed(() => {
    const balances = this.store.balances();
    const activeMemberId = this.store.activeMemberId();

    return this.store.members().map((member) => {
      const balanceCents = balances.get(member.id)?.balanceCents ?? 0;
      const status: BalanceStatus =
        balanceCents > 0 ? 'receives' : balanceCents < 0 ? 'owes' : 'settled';

      return {
        memberId: member.id,
        name: member.name,
        balanceCents,
        status,
        statusLabel: STATUS_LABELS[status],
        statusClasses: STATUS_CLASSES[status],
        isActive: member.id === activeMemberId,
      };
    });
  });

  protected readonly hasOutstandingBalances = computed(() =>
    this.rows().some((row) => row.balanceCents !== 0),
  );
}
