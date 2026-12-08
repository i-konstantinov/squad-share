import { Component, computed, inject } from '@angular/core';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';

@Component({
  imports: [MoneyPipe],
  selector: 'app-settlement-propositions',
  styleUrl: './settlement-propositions.css',
  templateUrl: './settlement-propositions.html',
})
export class SettlementPropositions {
  private readonly store = inject(SquadShareStore);

  private readonly memberNames = computed(
    () => new Map(this.store.members().map((m) => [m.id, m.name])),
  );

  protected readonly propositions = computed(() =>
    this.store.settlements().map((s) => ({
      ...s,
      fromName: this.memberNames().get(s.fromMemberId) ?? 'Unknown member',
      toName: this.memberNames().get(s.toMemberId) ?? 'Unknown member',
    })),
  );
}
