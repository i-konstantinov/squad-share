import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SquadShareStore } from '../state/squad-share.store';

export const memberSessionGuard: CanActivateFn = () => {
  const store = inject(SquadShareStore);
  const router = inject(Router);

  return store.activeMember()
    ? true
    : router.createUrlTree(['/select-member']);
};