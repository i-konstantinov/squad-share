import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { SquadShareStore } from '../../../core/state/squad-share.store';
import { ConfirmationDialogService } from '../../../shared/services/confirmation-dialog.service';

export type MemberRemovalResult =
  | { status: 'removed' }
  | { status: 'cancelled' }
  | { status: 'failed'; message: string };

/**
 * Removing a member from the group, shared by the members page and the member details page:
 * a destructive confirmation, then SquadShareStore.removeMember().
 *
 * When the active member removes themselves, the selection is cleared and this service goes
 * back to member selection, because the member guard only runs on navigation.
 */
@Injectable({ providedIn: 'root' })
export class MemberRemovalService {
  private readonly store = inject(SquadShareStore);
  private readonly router = inject(Router);
  private readonly confirmation = inject(ConfirmationDialogService);

  async remove(member: { id: string; name: string }): Promise<MemberRemovalResult> {
    const isSelf = member.id === this.store.activeMemberId();

    const confirmed = await this.confirmation.confirm(
      isSelf
        ? 'You will be removed from the group and go back to member selection.'
        : `${member.name} will be removed from the group.`,
      { title: 'Remove member?', confirmLabel: 'Remove', danger: true },
    );
    if (!confirmed) {
      return { status: 'cancelled' };
    }

    try {
      this.store.removeMember(member.id);
    } catch (e) {
      return { status: 'failed', message: e instanceof Error ? e.message : 'Could not remove the member' };
    }

    if (!this.store.activeMemberId()) {
      await this.router.navigate(['/select-member']);
    }
    return { status: 'removed' };
  }
}
