import { Routes } from '@angular/router';
import { memberSessionGuard } from './core/guards/member-session-guard';

export const routes: Routes = [
    {
        path: '',
        pathMatch: 'full',
        redirectTo: '/select-member'
    },
    {
        path: 'select-member',
        loadComponent: () =>
            import('./features/select-member/components/select-member/select-member')
                .then(m => m.SelectMember)
    },
    {
        path: 'dashboard',
        loadComponent: () => 
            import('./features/dashboard/components/dashboard/dashboard')
        .then(m => m.Dashboard),
        canActivate: [memberSessionGuard]
    }
];
