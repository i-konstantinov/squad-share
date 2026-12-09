import { Dialog } from '@angular/cdk/dialog';
import { Component, computed, inject, outputBinding, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { MemberRemovalService } from '../../services/member-removal.service';
import {
  BALANCE_STATUS_CLASSES,
  BALANCE_STATUS_LABELS,
  balanceStatus,
} from '../../utils/balance-status';
import { MemberForm } from '../member-form/member-form';

@Component({
  imports: [MoneyPipe, RouterLink],
  selector: 'app-members-list',
  styleUrl: './members-list.css',
  templateUrl: './members-list.html',
})
export class MembersList {
  private readonly store = inject(SquadShareStore);
  private readonly memberRemoval = inject(MemberRemovalService);
  private readonly dialog = inject(Dialog);

  /** One row per member, in member order, with their balance and whether they can be removed. */
  protected readonly members = computed(() => {
    const balances = this.store.balances();
    const expenses = this.store.expenses();
    const activeMemberId = this.store.activeMemberId();

    return this.store.members().map((member) => {
      const balanceCents = balances.get(member.id)?.balanceCents ?? 0;
      const status = balanceStatus(balanceCents);
      const expenseCount = expenses.filter(
        (e) =>
          e.payerId === member.id ||
          e.creatorId === member.id ||
          e.participantIds.includes(member.id),
      ).length;

      return {
        id: member.id,
        name: member.name,
        isActive: member.id === activeMemberId,
        balanceCents,
        statusLabel: BALANCE_STATUS_LABELS[status],
        statusClasses: BALANCE_STATUS_CLASSES[status],
        expenseCount,
        // Mirrors the rule enforced by SquadShareStore.removeMember(): any expense history blocks removal.
        canRemove: expenseCount === 0,
      };
    });
  });

  protected readonly error = signal<string | null>(null);

  protected openMemberForm(): void {
    this.error.set(null);

    const ref = this.dialog.open(MemberForm, {
      disableClose: true,
      ariaLabelledBy: 'member-form-title',
      autoFocus: '#member-name',
      width: 'calc(100vw - 2rem)',
      maxWidth: '32rem',
      backdropClass: ['bg-slate-950/50', 'backdrop-blur-sm'],
      bindings: [
        outputBinding<string | undefined>('close', (name) => {
          ref.close();
          if (name) {
            this.addMember(name);
          }
        }),
      ],
    });
  }

  private addMember(name: string): void {
    try {
      this.store.addMember(name);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not add the member');
    }
  }

  protected async removeMember(member: { id: string; name: string }): Promise<void> {
    this.error.set(null);

    const result = await this.memberRemoval.remove(member);
    if (result.status === 'failed') {
      this.error.set(result.message);
    }
  }
}
