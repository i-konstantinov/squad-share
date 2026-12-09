import { Routes } from '@angular/router';
import { memberSessionGuard } from './core/guards/member-session-guard';

export const routes: Routes = [
    {
        path: 'select-member',
        loadComponent: () =>
            import('./features/select-member/components/select-member/select-member')
                .then(m => m.SelectMember)
    },
    {
        path: '',
        loadComponent: () =>
            import('./layouts/home/home')
                .then(m => m.Home),
        canActivate: [memberSessionGuard],
        children: [
            {
                path: '',
                pathMatch: 'full',
                redirectTo: 'dashboard'
            },
            {
                path: 'dashboard',
                loadComponent: () =>
                    import('./features/dashboard/components/dashboard/dashboard')
                        .then(m => m.Dashboard)
            },
            {
                path: 'expenses',
                loadComponent: () => 
                    import('./features/expenses/components/expenses-history/expenses-history')
                        .then(m => m.ExpensesHistory)
            },
            {
                path: 'expenses/:id',
                loadComponent: () => 
                    import('./features/expenses/components/expense-details/expense-details')
                        .then(m => m.ExpenseDetails)
            },
            {
                path: 'members',
                loadComponent: () => 
                    import('./features/members/components/members-list/members-list')
                        .then(m => m.MembersList)
            },
            {
                path: 'members/:id',
                loadComponent: () => 
                    import('./features/members/components/member-details/member-details')
                        .then(m => m.MemberDetails)
            },
        ]
    },
    {
        path: '**',
        redirectTo: '/'
    }
];
