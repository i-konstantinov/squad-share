import { computed, Injectable, signal } from '@angular/core';
import { Member } from '../../features/members/models/member.models';
import { DEMO_EXPENSES, DEMO_MEMBERS } from '../../shared/data/demo-data';
import { Expense } from '../../features/expenses/models/expense.models';
import { calculateBalances } from '../../features/members/utils/calculate-balances';
import { calculateSettlements } from '../../features/settlement-propositions/utils/calculate-settlements';
import { isValidExpense } from '../../features/expenses/utils/calculate-expense-shares';

@Injectable({
    providedIn: 'root'
})
export class SquadShareStore {
    private readonly __members = signal<Member[]>(structuredClone(DEMO_MEMBERS));
    private readonly __expenses = signal<Expense[]>(structuredClone(DEMO_EXPENSES));

    readonly members = this.__members.asReadonly();
    readonly expenses = this.__expenses.asReadonly();

    readonly balances = computed(() => {
        return calculateBalances(this.members(), this.expenses());
    });

    readonly settlements = computed(() => {
        return calculateSettlements(this.balances());
    });

    public addMember(name: string) {
        if (!name) {
            throw new Error('Name value missing');
        }
        let hasOnlySpaces = true;
        for (let i = 0; i < name.length; i++) {
            if (name[i] !== ' ') {
                hasOnlySpaces = false;
                break;
            }
        }
        if (hasOnlySpaces) {
            throw new Error('Name cannot be blank');
        }
        if (this.members().some(m => m.name === name)) {
            throw new Error('Name already taken');
        }
        const id = crypto.randomUUID();
        const newData: Member = { id, name }
        this.__members.update((existing) => [...existing, newData]);
    }


    public removeMember(memberId: string) {
        if (!this.members().some(m => m.id === memberId)) {
            throw new Error('Member not found');
        }

        const hasExpenseHistory = this.expenses().some(
            e =>
                e.payerId === memberId ||
                e.participantIds.includes(memberId)
        );

        if (hasExpenseHistory) {
            throw new Error('Cannot remove a member with expense history');
        }

        this.__members.update((data) => [...data.filter(m => m.id !== memberId)]);
    }


    public addExpense(newData: Omit<Expense, 'id' | 'dateAdded'>) {
        if (!this.members().some(m => m.id === newData.payerId)) {
            throw new Error('Invalid expense payer');
        }
        const memberIds = new Set(this.members().map(m => m.id));
        if (!memberIds.has(newData.payerId)) {
            throw new Error('Invalid expense payer');
        }

        if (!newData.participantIds.every(id => memberIds.has(id))) {
            throw new Error('Invalid expense participant');
        }

        const newExpense: Expense = {
            ...newData,
            id: crypto.randomUUID(),
            title: newData.title.trim(),
            dateAdded: new Date().toISOString(),
            participantIds: [...newData.participantIds]
        }
        const validation = isValidExpense(newExpense);
        if (validation.error) {
            const message = validation.message ? validation.message : 'Cannot create expense. Data invalid'
            throw new Error(message);
        }

        this.__expenses.update((existing) => [...existing, newExpense]);
    }

    public resetDemoData() {
        this.__members.set(structuredClone(DEMO_MEMBERS));
        this.__expenses.set(structuredClone(DEMO_EXPENSES));
    }

    public clearExpenses(): void {
        this.__expenses.set([]);
    }
}