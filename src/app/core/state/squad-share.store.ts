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


    public renameMember(memberId: string, name: string) {
        if (!this.members().some(m => m.id === memberId)) {
            throw new Error('Member not found');
        }
        // Any active member can add a member, but only the member themselves can change their name.
        const activeMemberId = this.activeMemberId();
        if (!activeMemberId) {
            throw new Error('No active member selected');
        }
        if (activeMemberId !== memberId) {
            throw new Error('Only the member can edit their own name');
        }
        if (!name) {
            throw new Error('Name value missing');
        }
        if (!name.trim()) {
            throw new Error('Name cannot be blank');
        }
        // Keeping your own name is allowed; taking someone else's is not.
        if (this.members().some(m => m.id !== memberId && m.name === name)) {
            throw new Error('Name already taken');
        }

        this.__members.update(data =>
            data.map(m => (m.id === memberId ? { ...m, name } : m))
        );
    }

    public removeMember(memberId: string) {
        if (!this.members().some(m => m.id === memberId)) {
            throw new Error('Member not found');
        }

        const hasExpenseHistory = this.expenses().some(
            e =>
                e.payerId === memberId ||
                e.creatorId === memberId ||
                e.participantIds.includes(memberId)
        );

        if (hasExpenseHistory) {
            throw new Error('Cannot remove a member with expense history');
        }

        this.__members.update(data =>
            data.filter(m => m.id !== memberId)
        );

        if (this.__activeMemberId() === memberId) {
            this.__activeMemberId.set(null);
        }
    }


    public addExpense(newData: Omit<Expense, 'id' | 'dateAdded' | 'creatorId'>) {
        const creatorId = this.activeMemberId();

        if (!creatorId) {
            throw new Error('No active member selected');
        }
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
            participantIds: [...newData.participantIds],
            creatorId
        }
        const validation = isValidExpense(newExpense);
        if (validation.error) {
            const message = validation.message ? validation.message : 'Cannot create expense. Data invalid'
            throw new Error(message);
        }

        this.__expenses.update((existing) => [...existing, newExpense]);
    }

    public removeExpense(expenseId: string) {
        const expense = this.expenses().find(e => e.id === expenseId);
        if (!expense) {
            throw new Error('Expense not found');
        }

        const activeMemberId = this.activeMemberId();

        if (
            activeMemberId !== expense.payerId &&
            activeMemberId !== expense.creatorId
        ) {
            throw new Error(
                'Only the payer or creator can delete this expense'
            );
        }

        this.__expenses.update(data =>
            data.filter(e => e.id !== expenseId)
        );
    }

    public resetDemoData() {
        this.__members.set(structuredClone(DEMO_MEMBERS));
        this.__expenses.set(structuredClone(DEMO_EXPENSES));
        this.__activeMemberId.set(null);
    }

    public clearExpenses(): void {
        this.__expenses.set([]);
    }

    private readonly __activeMemberId = signal<string | null>(null);

    readonly activeMemberId = this.__activeMemberId.asReadonly();

    readonly activeMember = computed(() =>
        this.members().find(
            m => m.id === this.activeMemberId()
        ) ?? null
    );

    public selectMember(memberId: string): void {
        if (!this.members().some(m => m.id === memberId)) {
            throw new Error('Member does not exist');
        }

        this.__activeMemberId.set(memberId);
    }

    public logout(): void {
        this.__activeMemberId.set(null);
    }
}