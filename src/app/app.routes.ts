import { Routes } from '@angular/router';
import { memberSessionGuard } from './core/guards/member-session-guard';

export const routes: Routes = [
    {
        path: 'select-member',
        title: 'Select member · SquadShare',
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
                title: 'Overview · SquadShare',
                loadComponent: () =>
                    import('./features/dashboard/components/dashboard/dashboard')
                        .then(m => m.Dashboard)
            },
            {
                path: 'expenses',
                title: 'Expenses · SquadShare',
                loadComponent: () => 
                    import('./features/expenses/components/expenses-history/expenses-history')
                        .then(m => m.ExpensesHistory)
            },
            {
                path: 'expenses/:id',
                title: 'Expense details · SquadShare',
                loadComponent: () => 
                    import('./features/expenses/components/expense-details/expense-details')
                        .then(m => m.ExpenseDetails)
            },
            {
                path: 'members',
                title: 'Members · SquadShare',
                loadComponent: () => 
                    import('./features/members/components/members-list/members-list')
                        .then(m => m.MembersList)
            },
            {
                path: 'members/:id',
                title: 'Member details · SquadShare',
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
