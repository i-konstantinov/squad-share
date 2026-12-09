import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

export const MEMBER_NAME_MAX_LENGTH = 20;

/** Rejects text that is empty or only whitespace. */
function requiredText(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim() ? null : { required: true };
}

/**
 * The rules for a member's name, shared by the add and edit forms: required, not blank,
 * at most MEMBER_NAME_MAX_LENGTH characters, and not a name another member already has.
 *
 * The last rule mirrors SquadShareStore.addMember() and renameMember(), so a taken name can
 * be fixed in the form. `takenNames` is read on every check, so it can follow the store.
 */
export function memberNameValidators(takenNames: () => ReadonlySet<string>): ValidatorFn[] {
  return [
    requiredText,
    Validators.maxLength(MEMBER_NAME_MAX_LENGTH),
    (control: AbstractControl<string>) =>
      takenNames().has(control.value.trim()) ? { nameTaken: true } : null,
  ];
}

/** The message for the name field's current error, or null when it is valid. */
export function memberNameErrorMessage(control: AbstractControl): string | null {
  if (control.hasError('required')) return 'Enter a name.';
  if (control.hasError('maxlength')) return `Use at most ${MEMBER_NAME_MAX_LENGTH} characters.`;
  if (control.hasError('nameTaken')) return 'Someone in the group already has this name.';
  return null;
}
