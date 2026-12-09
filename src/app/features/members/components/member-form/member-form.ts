import { Component, ElementRef, inject, output, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { SquadShareStore } from '../../../../core/state/squad-share.store';
import {
  MEMBER_NAME_MAX_LENGTH,
  memberNameErrorMessage,
  memberNameValidators,
} from '../../utils/member-name-validation';

@Component({
  imports: [ReactiveFormsModule],
  selector: 'app-member-form',
  styleUrl: './member-form.css',
  templateUrl: './member-form.html',
  host: { '(keydown.escape)': 'cancel()' },
})
export class MemberForm {
  private readonly store = inject(SquadShareStore);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  readonly close = output<string | undefined>();

  protected readonly nameMaxLength = MEMBER_NAME_MAX_LENGTH;

  /** Errors are shown once the field is touched, or after a submit attempt. */
  protected readonly submitAttempted = signal(false);

  private readonly takenNames = new Set(this.store.members().map((m) => m.name));

  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: memberNameValidators(() => this.takenNames),
    }),
  });

  protected showError(control: AbstractControl): boolean {
    return control.invalid && (control.touched || this.submitAttempted());
  }

  protected errorMessage(): string | null {
    return memberNameErrorMessage(this.form.controls.name);
  }

  protected submit(): void {
    this.submitAttempted.set(true);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // The field's inline error is linked with aria-describedby, so focusing it announces the problem.
      this.host.querySelector<HTMLElement>('#member-name')?.focus();
      return;
    }

    this.close.emit(this.form.controls.name.value.trim());
  }

  protected cancel(): void {
    this.close.emit(undefined);
  }
}
