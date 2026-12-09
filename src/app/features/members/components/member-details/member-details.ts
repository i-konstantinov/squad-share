import { DatePipe } from '@angular/common';
import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { sortExpensesNewestFirst } from '../../../expenses/utils/sort-expenses';
import { MemberRemovalService } from '../../services/member-removal.service';
import {
  BALANCE_STATUS_CLASSES,
  BALANCE_STATUS_LABELS,
  balanceStatus,
} from '../../utils/balance-status';
import {
  MEMBER_NAME_MAX_LENGTH,
  memberNameErrorMessage,
  memberNameValidators,
} from '../../utils/member-name-validation';

/** The part a member plays in an expense. One member can hold several roles in the same expense. */
type ExpenseRole = 'payer' | 'participant' | 'creator';

const ROLE_LABELS: Record<ExpenseRole, string> = {
  payer: 'Payer',
  participant: 'Participant',
  creator: 'Creator',
};

// Bound as a string: Angular's [class] object syntax treats each key as a single class name
const ROLE_CLASSES: Record<ExpenseRole, string> = {
  payer: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/15 dark:text-indigo-300',
  participant: 'bg-app-bg text-app-muted',
  creator: 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
};

@Component({
  imports: [DatePipe, MoneyPipe, ReactiveFormsModule, RouterLink],
  selector: 'app-member-details',
  styleUrl: './member-details.css',
  templateUrl: './member-details.html',
})
export class MemberDetails {
  private readonly store = inject(SquadShareStore);
  private readonly router = inject(Router);
  private readonly memberRemoval = inject(MemberRemovalService);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  private readonly memberId = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('id'))),
    { initialValue: null },
  );

  /** The member named in the URL, or null when no such member exists. */
  protected readonly member = computed(
    () => this.store.members().find((m) => m.id === this.memberId()) ?? null,
  );

  protected readonly isActive = computed(
    () => this.memberId() !== null && this.memberId() === this.store.activeMemberId(),
  );

  protected readonly balance = computed(() => {
    const id = this.memberId();
    const balance = id ? this.store.balances().get(id) : undefined;
    const balanceCents = balance?.balanceCents ?? 0;
    const status = balanceStatus(balanceCents);

    return {
      paidCents: balance?.paidCents ?? 0,
      shareCents: balance?.shareCents ?? 0,
      balanceCents,
      statusLabel: BALANCE_STATUS_LABELS[status],
      statusClasses: BALANCE_STATUS_CLASSES[status],
    };
  });

  /** Every expense the member paid for, takes part in or created, newest first, with their roles in it. */
  protected readonly expenses = computed(() => {
    const id = this.memberId();
    const names = new Map(this.store.members().map((m) => [m.id, m.name]));

    return sortExpensesNewestFirst(this.store.expenses()).flatMap((expense) => {
      const roles: ExpenseRole[] = [];
      if (expense.payerId === id) roles.push('payer');
      if (id !== null && expense.participantIds.includes(id)) roles.push('participant');
      if (expense.creatorId === id) roles.push('creator');

      if (!roles.length) {
        return [];
      }
      return [
        {
          ...expense,
          payerName: names.get(expense.payerId) ?? 'Unknown member',
          roles: roles.map((role) => ({
            role,
            label: ROLE_LABELS[role],
            classes: ROLE_CLASSES[role],
          })),
        },
      ];
    });
  });

  // --- Removal ---

  // Mirrors the rule enforced by SquadShareStore.removeMember(): any expense history blocks removal.
  // `expenses` already holds every expense the member paid for, takes part in or created.
  protected readonly canRemove = computed(() => this.member() !== null && this.expenses().length === 0);

  protected readonly removeError = signal<string | null>(null);

  protected async removeMember(): Promise<void> {
    const member = this.member();
    if (!member) {
      return;
    }
    this.removeError.set(null);

    const result = await this.memberRemoval.remove(member);
    if (result.status === 'failed') {
      this.removeError.set(result.message);
      return;
    }
    // Removing yourself has already gone to member selection. Removing someone else would
    // leave this page with nobody to show, so go back to the list.
    if (result.status === 'removed' && this.store.activeMemberId()) {
      await this.router.navigate(['/members']);
    }
  }

  // --- Edit name form ---

  protected readonly nameMaxLength = MEMBER_NAME_MAX_LENGTH;

  /** Errors are shown once the field is touched, or after a submit attempt. */
  protected readonly submitAttempted = signal(false);
  /** Set after a successful save, until the name is edited again. */
  protected readonly saved = signal(false);
  protected readonly error = signal<string | null>(null);

  /** Names of everyone else: keeping your own name is allowed. */
  private readonly takenNames = computed(
    () =>
      new Set(
        this.store
          .members()
          .filter((m) => m.id !== this.memberId())
          .map((m) => m.name),
      ),
  );

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: memberNameValidators(() => this.takenNames()),
    }),
  });

  constructor() {
    // Start from the member's current name, and start over if the route moves to another member.
    effect(() => {
      this.memberId();
      untracked(() => this.resetForm());
    });

    this.form.controls.name.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => {
        this.saved.set(false);
        this.error.set(null);
      });
  }

  protected showError(control: AbstractControl): boolean {
    return control.invalid && (control.touched || this.submitAttempted());
  }

  protected errorMessage(): string | null {
    return memberNameErrorMessage(this.form.controls.name);
  }

  /** True when the field holds something other than the saved name. */
  protected hasChanges(): boolean {
    return this.form.controls.name.value.trim() !== (this.member()?.name ?? '');
  }

  protected save(): void {
    const member = this.member();
    // Only the member themselves can rename, as SquadShareStore.renameMember() enforces.
    if (!member || !this.isActive()) {
      return;
    }
    this.submitAttempted.set(true);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // The field's inline error is linked with aria-describedby, so focusing it announces the problem.
      this.host.querySelector<HTMLElement>('#member-details-name')?.focus();
      return;
    }

    const name = this.form.controls.name.value.trim();
    if (name === member.name) {
      this.resetForm();
      return;
    }

    try {
      this.store.renameMember(member.id, name);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Could not rename the member');
      return;
    }

    this.resetForm();
    this.saved.set(true);
  }

  protected resetForm(): void {
    this.form.reset({ name: this.member()?.name ?? '' });
    this.submitAttempted.set(false);
    this.saved.set(false);
    this.error.set(null);
  }
}
