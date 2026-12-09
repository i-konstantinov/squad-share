import { Component, ElementRef, inject, output, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import { NewExpense } from '../../models/expense.models';
import { parseEuroAmountToCents } from '../../utils/parse-euro-amount';

export const TITLE_MAX_LENGTH = 80;

/** Rejects text that is empty or only whitespace. */
function requiredText(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim() ? null : { required: true };
}

/** Accepts a euro amount such as 12.50 that is greater than zero. Empty values are left to requiredText. */
function euroAmount(control: AbstractControl<string>): ValidationErrors | null {
  if (!control.value.trim()) {
    return null;
  }
  const cents = parseEuroAmountToCents(control.value);
  if (cents === null) {
    return { amountFormat: true };
  }
  return cents > 0 ? null : { amountPositive: true };
}

type FieldName = 'title' | 'amount' | 'payerId' | 'participants';

/** Fields in the order they appear, so the error summary and focus follow the form. */
const FIELD_ORDER: FieldName[] = ['title', 'amount', 'payerId', 'participants'];

const FIELD_IDS: Record<Exclude<FieldName, 'participants'>, string> = {
  title: 'expense-title',
  amount: 'expense-amount',
  payerId: 'expense-payer',
};

/** Requires at least one checked box in a group of boolean controls. */
function atLeastOneChecked(group: AbstractControl<Record<string, boolean>>): ValidationErrors | null {
  return Object.values(group.value).some(val => val === true) ? null : { noParticipants: true };
}

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-expense-form',
  styleUrl: './expense-form.css',
  templateUrl: './expense-form.html',
  host: { '(keydown.escape)': 'cancel()' },
})
export class ExpenseForm {
  private readonly store = inject(SquadShareStore);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  readonly close = output<NewExpense | undefined>();

  protected readonly titleMaxLength = TITLE_MAX_LENGTH;
  protected readonly members = this.store.members();
  protected readonly activeMemberId = this.store.activeMemberId();

  /** Errors are shown for touched fields, and for every field after a submit attempt. */
  protected readonly submitAttempted = signal(false);

  protected readonly form = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [requiredText, Validators.maxLength(TITLE_MAX_LENGTH)],
    }),
    amount: new FormControl('', { nonNullable: true, validators: [requiredText, euroAmount] }),
    payerId: new FormControl(this.activeMemberId ?? '', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    participants: new FormGroup(
      Object.fromEntries(
        this.members.map((m) => [m.id, new FormControl(true, { nonNullable: true })]),
      ) as Record<string, FormControl<boolean>>,
      { validators: atLeastOneChecked },
    ),
  });

  protected showError(control: AbstractControl): boolean {
    return control.invalid && (control.touched || this.submitAttempted());
  }

  /** The message for a field's current error, shared by the inline errors and the error summary. */
  protected errorMessage(field: FieldName): string | null {
    const control = this.form.controls[field];
    if (!control.errors) {
      return null;
    }
    switch (field) {
      case 'title':
        return control.hasError('maxlength')
          ? `Keep the title under ${TITLE_MAX_LENGTH} characters.`
          : 'Enter a title.';
      case 'amount':
        if (control.hasError('required')) return 'Enter an amount.';
        if (control.hasError('amountPositive')) return 'The amount must be greater than €0.00.';
        return 'Enter an amount like 12.50, with at most 2 decimals.';
      case 'payerId':
        return 'Choose who paid.';
      case 'participants':
        return 'Select at least one participant.';
    }
  }

  /** Every current problem, in form order, with the id of the element to focus to fix it. */
  protected errorSummary(): { targetId: string; message: string }[] {
    return FIELD_ORDER.flatMap((field) => {
      const message = this.errorMessage(field);
      return message ? [{ targetId: this.focusTargetId(field), message }] : [];
    });
  }

  protected focusField(targetId: string): void {
    this.host.querySelector<HTMLElement>(`#${targetId}`)?.focus();
  }

  protected submit(): void {
    this.submitAttempted.set(true);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // Move focus to the first problem; the error summary (role="alert") announces the full list.
      const [first] = this.errorSummary();
      this.focusField(first.targetId);
      return;
    }

    const { title, amount, payerId, participants } = this.form.getRawValue();
    this.close.emit({
      title: title.trim(),
      amountCents: parseEuroAmountToCents(amount)!,
      payerId,
      participantIds: this.members.map((m) => m.id).filter((id) => participants[id]),
    });
  }

  protected cancel(): void {
    this.close.emit(undefined);
  }

  /** The checkbox group has no single control, so its first checkbox takes the focus. */
  private focusTargetId(field: FieldName): string {
    return field === 'participants' ? `expense-participant-${this.members[0]?.id}` : FIELD_IDS[field];
  }
}
