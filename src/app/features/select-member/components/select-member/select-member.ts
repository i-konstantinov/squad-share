import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { SquadShareStore } from '../../../../core/state/squad-share.store';

@Component({
  imports: [],
  selector: 'app-select-member',
  styleUrl: './select-member.css',
  templateUrl: './select-member.html',
})
export class SelectMember {
  private readonly store = inject(SquadShareStore);
  private readonly router = inject(Router);

  protected readonly members = this.store.members;
  protected readonly selectedMemberId = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected onMemberChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedMemberId.set(value || null);
    this.error.set(null);
  }

  protected async continue(event: Event): Promise<void> {
    event.preventDefault();

    const memberId = this.selectedMemberId();
    if (!memberId) {
      return;
    }

    try {
      this.store.selectMember(memberId);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not select member');
      return;
    }

    await this.router.navigate(['/dashboard']);
  }
}
