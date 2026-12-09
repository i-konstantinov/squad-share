import { Component, computed, inject } from '@angular/core';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { MemberBalances } from '../member-balances/member-balances';
import { RecentExpenses } from '../recent-expenses/recent-expenses';
import { SettlementPropositions } from '../settlement-propositions/settlement-propositions';
import { RouterLink } from '@angular/router';

@Component({
  imports: [MemberBalances, MoneyPipe, RecentExpenses, SettlementPropositions, RouterLink],
  selector: 'app-dashboard',
  styleUrl: './dashboard.css',
  templateUrl: './dashboard.html',
})
export class Dashboard {
  private readonly store = inject(SquadShareStore);

  protected readonly activeMember = this.store.activeMember;

  protected readonly totalSpendingCents = computed(() =>
    this.store.expenses().reduce((sum, e) => sum + e.amountCents, 0),
  );
}
