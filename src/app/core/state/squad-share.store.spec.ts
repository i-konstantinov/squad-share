import { TestBed } from "@angular/core/testing";
import { SquadShareStore } from "./squad-share.store";
import { DEMO_EXPENSES, DEMO_MEMBERS } from "../../shared/data/demo-data";
import { Expense } from "../../features/expenses/models/expense.models";

type NewExpense = Omit<Expense, 'id' | 'dateAdded' | 'creatorId'>;

const validNewExpense: NewExpense = {
    title: 'Pizza',
    amountCents: 3000,
    payerId: 'memb-4',
    participantIds: ['memb-1', 'memb-2', 'memb-4']
};

describe('SquadShareStore', () => {
    let store: SquadShareStore;

    function balanceOf(memberId: string): number | undefined {
        return store.balances().get(memberId)?.balanceCents;
    }

    function lastExpense(): Expense {
        const expenses = store.expenses();
        return expenses[expenses.length - 1];
    }

    /** Adds an expense with `creatorId` logged in, then logs them out again. */
    function addExpenseAs(creatorId: string, expense: NewExpense = validNewExpense): Expense {
        store.selectMember(creatorId);
        store.addExpense(expense);
        store.logout();
        return lastExpense();
    }

    function snapshot() {
        return structuredClone({
            members: store.members(),
            expenses: store.expenses(),
            balances: store.balances(),
            settlements: store.settlements()
        });
    }

    beforeEach(() => {
        TestBed.configureTestingModule({});
        store = TestBed.inject(SquadShareStore);
    });

    it('should be created', () => {
        expect(store).toBeTruthy();
    });

    describe('initial state', () => {
        it('should load demo members and expenses', () => {
            expect(store.members()).toEqual(DEMO_MEMBERS);
            expect(store.expenses()).toEqual(DEMO_EXPENSES);
        });

        it('should hold copies, not the demo constants themselves', () => {
            expect(store.members()).not.toBe(DEMO_MEMBERS);
            expect(store.expenses()).not.toBe(DEMO_EXPENSES);
        });

        it('should compute balances for every demo member', () => {
            expect(store.balances().size).toBe(DEMO_MEMBERS.length);
            expect(balanceOf('memb-1')).toBe(5967);
            expect(balanceOf('memb-2')).toBe(2567);
            expect(balanceOf('memb-3')).toBe(-3934);
            expect(balanceOf('memb-4')).toBe(-4600);
        });

        it('should compute settlements for the demo balances', () => {
            expect(store.settlements()).toEqual([
                { fromMemberId: 'memb-4', toMemberId: 'memb-1', amountCents: 4600 },
                { fromMemberId: 'memb-3', toMemberId: 'memb-1', amountCents: 1367 },
                { fromMemberId: 'memb-3', toMemberId: 'memb-2', amountCents: 2567 }
            ]);
        });
    });

    describe('addMember', () => {
        it('should add a new member with a zero balance', () => {
            const settlementsBefore = store.settlements();

            store.addMember('Dave');

            const added = store.members().find(m => m.name === 'Dave');
            expect(added).toBeDefined();
            expect(store.members().length).toBe(DEMO_MEMBERS.length + 1);
            expect(store.balances().get(added!.id)).toEqual({
                memberId: added!.id,
                paidCents: 0,
                shareCents: 0,
                balanceCents: 0
            });
            expect(store.settlements()).toEqual(settlementsBefore);
        });

        it.each([
            ['empty', ''],
            ['blank', '   '],
            ['already taken', 'Anna']
        ])('should throw and keep members unchanged when name is %s', (_, name) => {
            expect(() => store.addMember(name)).toThrow();
            expect(store.members()).toEqual(DEMO_MEMBERS);
        });
    });

    describe('addExpense', () => {
        beforeEach(() => {
            store.selectMember('memb-1');
        });

        it('should store a valid expense with a generated id and date', () => {
            store.addExpense(validNewExpense);

            const expenses = store.expenses();
            const added = lastExpense();
            expect(expenses.length).toBe(DEMO_EXPENSES.length + 1);
            expect(added).toEqual({
                ...validNewExpense,
                id: expect.any(String),
                dateAdded: expect.any(String),
                creatorId: 'memb-1'
            });
            expect(DEMO_EXPENSES.some(e => e.id === added.id)).toBe(false);
            expect(Number.isNaN(Date.parse(added.dateAdded))).toBe(false);
        });

        it('should assign the active member as creator', () => {
            // memb-3 is neither payer nor participant of validNewExpense
            store.selectMember('memb-3');

            store.addExpense(validNewExpense);

            expect(lastExpense().creatorId).toBe('memb-3');
            expect(lastExpense().payerId).toBe('memb-4');
            // Logging an expense for others costs the creator nothing
            expect(balanceOf('memb-3')).toBe(-3934);
        });

        it('should trim the expense title', () => {
            store.addExpense({ ...validNewExpense, title: '  Pizza  ' });

            const expenses = store.expenses();
            expect(expenses[expenses.length - 1].title).toBe('Pizza');
        });

        it('should update balances and settlements', () => {
            // 3000 split three ways: 1000 each for Anna, Ben and John; John paid it
            store.addExpense(validNewExpense);

            expect(balanceOf('memb-1')).toBe(5967 - 1000);
            expect(balanceOf('memb-2')).toBe(2567 - 1000);
            expect(balanceOf('memb-3')).toBe(-3934);
            expect(balanceOf('memb-4')).toBe(-4600 + 3000 - 1000);
            expect(store.settlements()).toEqual([
                { fromMemberId: 'memb-3', toMemberId: 'memb-1', amountCents: 3934 },
                { fromMemberId: 'memb-4', toMemberId: 'memb-1', amountCents: 1033 },
                { fromMemberId: 'memb-4', toMemberId: 'memb-2', amountCents: 1567 }
            ]);
        });

        it('should not keep a reference to the caller\'s participant array', () => {
            const participantIds = [...validNewExpense.participantIds];
            store.addExpense({ ...validNewExpense, participantIds });

            participantIds.push('memb-3');

            const expenses = store.expenses();
            expect(expenses[expenses.length - 1].participantIds)
                .toEqual(validNewExpense.participantIds);
        });
    });

    describe('invalid expense', () => {
        beforeEach(() => {
            store.selectMember('memb-1');
        });

        it('should throw and leave the store unchanged when no member is active', () => {
            store.logout();
            const before = snapshot();

            expect(() => store.addExpense(validNewExpense)).toThrow('No active member selected');

            expect(snapshot()).toEqual(before);
        });

        it.each<[string, NewExpense]>([
            ['amount is zero', { ...validNewExpense, amountCents: 0 }],
            ['amount is negative', { ...validNewExpense, amountCents: -100 }],
            ['amount is fractional', { ...validNewExpense, amountCents: 100.5 }],
            ['amount is not a safe integer', { ...validNewExpense, amountCents: Number.MAX_SAFE_INTEGER + 1 }],
            ['there are no participants', { ...validNewExpense, participantIds: [] }],
            ['participants are duplicated', { ...validNewExpense, participantIds: ['memb-1', 'memb-1'] }],
            ['payer is not a member', { ...validNewExpense, payerId: 'memb-unknown' }],
            ['a participant is not a member', { ...validNewExpense, participantIds: ['memb-1', 'memb-unknown'] }],
            ['title is blank', { ...validNewExpense, title: '   ' }]
        ])('should throw and leave the store unchanged when %s', (_, expense) => {
            const before = snapshot();

            expect(() => store.addExpense(expense)).toThrow();

            expect(snapshot()).toEqual(before);
            expect(store.expenses()).toEqual(DEMO_EXPENSES);
        });
    });

    describe('renameMember', () => {
        it('should let the active member rename themselves, keeping their id, position and expenses', () => {
            store.selectMember('memb-2');
            const balancesBefore = store.balances();

            store.renameMember('memb-2', 'Benjamin');

            expect(store.members()[1]).toEqual({ id: 'memb-2', name: 'Benjamin' });
            expect(store.members().length).toBe(DEMO_MEMBERS.length);
            expect(store.expenses()).toEqual(DEMO_EXPENSES);
            expect(store.balances()).toEqual(balancesBefore);
            expect(store.activeMember()).toEqual({ id: 'memb-2', name: 'Benjamin' });
        });

        it('should allow keeping the current name', () => {
            store.selectMember('memb-1');
            store.renameMember('memb-1', 'Anna');
            expect(store.members()).toEqual(DEMO_MEMBERS);
        });

        it('should not let a member rename someone else', () => {
            store.selectMember('memb-1');

            expect(() => store.renameMember('memb-2', 'Benjamin'))
                .toThrow('Only the member can edit their own name');
            expect(store.members()).toEqual(DEMO_MEMBERS);
        });

        it('should not let anyone rename a member when no member is active', () => {
            expect(() => store.renameMember('memb-1', 'Annie')).toThrow('No active member selected');
            expect(store.members()).toEqual(DEMO_MEMBERS);
        });

        it.each([
            ['empty', '', 'Name value missing'],
            ['blank', '   ', 'Name cannot be blank'],
            ['taken by another member', 'Ben', 'Name already taken']
        ])('should throw and keep members unchanged when the name is %s', (_, name, message) => {
            store.selectMember('memb-1');

            expect(() => store.renameMember('memb-1', name)).toThrow(message);
            expect(store.members()).toEqual(DEMO_MEMBERS);
        });

        it('should throw when the member does not exist', () => {
            store.selectMember('memb-1');

            expect(() => store.renameMember('memb-unknown', 'Dave')).toThrow('Member not found');
            expect(store.members()).toEqual(DEMO_MEMBERS);
        });
    });

    describe('removeMember', () => {
        it('should remove a member without expense history', () => {
            store.addMember('Dave');
            const dave = store.members().find(m => m.name === 'Dave')!;

            store.removeMember(dave.id);

            expect(store.members()).toEqual(DEMO_MEMBERS);
            expect(store.balances().has(dave.id)).toBe(false);
        });

        it('should reject removal of a zero-balance member with expense history', () => {
            store.addMember('Dave');

            const dave = store.members().find(
                m => m.name === 'Dave'
            )!;

            // someone else logs it, so only Dave's payer/participant history blocks removal
            store.selectMember('memb-1');
            store.addExpense({
                title: 'Personal purchase',
                amountCents: 1000,
                payerId: dave.id,
                participantIds: [dave.id]
            });

            expect(balanceOf(dave.id)).toBe(0);

            expect(() => store.removeMember(dave.id))
                .toThrow('Cannot remove a member with expense history');
        });

        it('should reject removal of a member who only created an expense', () => {
            store.addMember('Dave');
            const dave = store.members().find(m => m.name === 'Dave')!;

            // Dave logs an expense he neither paid for nor takes part in
            const expense = addExpenseAs(dave.id, {
                ...validNewExpense,
                payerId: 'memb-1',
                participantIds: ['memb-1', 'memb-2']
            });
            expect(expense.creatorId).toBe(dave.id);
            expect(expense.payerId).not.toBe(dave.id);
            expect(expense.participantIds).not.toContain(dave.id);

            expect(() => store.removeMember(dave.id))
                .toThrow('Cannot remove a member with expense history');
            expect(store.members()).toContainEqual(dave);
        });

        it.each([
            ['payer and participant', 'memb-1'],
            ['payer only on some expenses', 'memb-2'],
            ['participant only on some expenses', 'memb-4']
        ])('should throw and keep the member when they are a %s', (_, memberId) => {
            expect(() => store.removeMember(memberId)).toThrow();
            expect(store.members()).toEqual(DEMO_MEMBERS);
        });

        it('should throw when the member does not exist', () => {
            expect(() => store.removeMember('memb-unknown')).toThrow();
            expect(store.members()).toEqual(DEMO_MEMBERS);
        });

        it('should clear the selection when the active member is removed', () => {
            store.addMember('Dave');
            const dave = store.members().find(m => m.name === 'Dave')!;
            store.selectMember(dave.id);

            store.removeMember(dave.id);

            expect(store.activeMemberId()).toBeNull();
            expect(store.activeMember()).toBeNull();
        });

        it('should keep the selection when a different member is removed', () => {
            store.addMember('Dave');
            const dave = store.members().find(m => m.name === 'Dave')!;
            store.selectMember('memb-1');

            store.removeMember(dave.id);

            expect(store.activeMemberId()).toBe('memb-1');
            expect(store.activeMember()).toEqual({ id: 'memb-1', name: 'Anna' });
        });

        it('should keep the selection when removing the active member fails', () => {
            store.selectMember('memb-1');

            expect(() => store.removeMember('memb-1')).toThrow();

            expect(store.activeMemberId()).toBe('memb-1');
        });
    });

    describe('resetDemoData', () => {
        it('should restore original members, expenses and computed values', () => {
            const initial = snapshot();

            store.addMember('Dave');
            const dave = store.members().find(m => m.name === 'Dave')!;
            addExpenseAs(dave.id, { ...validNewExpense, payerId: dave.id, participantIds: ['memb-1', dave.id] });
            addExpenseAs('memb-1');

            store.resetDemoData();

            expect(store.members()).toEqual(DEMO_MEMBERS);
            expect(store.expenses()).toEqual(DEMO_EXPENSES);
            expect(snapshot()).toEqual(initial);
        });

        it('should leave the demo constants untouched', () => {
            const demoMembers = structuredClone(DEMO_MEMBERS);
            const demoExpenses = structuredClone(DEMO_EXPENSES);

            store.addMember('Dave');
            addExpenseAs('memb-1');
            store.resetDemoData();

            expect(DEMO_MEMBERS).toEqual(demoMembers);
            expect(DEMO_EXPENSES).toEqual(demoExpenses);
        });

        it('should clear the selection', () => {
            store.addMember('Dave');
            const dave = store.members().find(m => m.name === 'Dave')!;
            store.selectMember(dave.id);

            store.resetDemoData();

            expect(store.activeMemberId()).toBeNull();
            expect(store.activeMember()).toBeNull();
        });
    });

    describe('removeExpense', () => {
        // validNewExpense: paid by John (memb-4), shared by Anna (memb-1), Ben (memb-2) and John

        it('should let the creator delete an expense they did not pay for', () => {
            const expense = addExpenseAs('memb-1');
            expect(expense.payerId).not.toBe('memb-1');

            store.selectMember('memb-1');
            store.removeExpense(expense.id);

            expect(store.expenses()).toEqual(DEMO_EXPENSES);
        });

        it('should let the creator delete an expense they neither paid for nor take part in', () => {
            const expense = addExpenseAs('memb-3');
            expect(expense.payerId).not.toBe('memb-3');
            expect(expense.participantIds).not.toContain('memb-3');

            store.selectMember('memb-3');
            store.removeExpense(expense.id);

            expect(store.expenses()).toEqual(DEMO_EXPENSES);
        });

        it('should let the payer delete an expense someone else created', () => {
            const expense = addExpenseAs('memb-1');
            expect(expense.creatorId).not.toBe('memb-4');

            store.selectMember('memb-4');
            store.removeExpense(expense.id);

            expect(store.expenses()).toEqual(DEMO_EXPENSES);
        });

        it('should not let a participant who is neither payer nor creator delete it', () => {
            const expense = addExpenseAs('memb-1');
            expect(expense.participantIds).toContain('memb-2');

            store.selectMember('memb-2');
            const before = snapshot();

            expect(() => store.removeExpense(expense.id))
                .toThrow('Only the payer or creator can delete this expense');
            expect(snapshot()).toEqual(before);
        });

        it('should not let a member with no part in the expense delete it', () => {
            const expense = addExpenseAs('memb-1');

            store.selectMember('memb-3');

            expect(() => store.removeExpense(expense.id)).toThrow();
            expect(lastExpense()).toEqual(expense);
        });

        it('should not let anyone delete an expense when no member is active', () => {
            const expense = addExpenseAs('memb-1');

            expect(() => store.removeExpense(expense.id)).toThrow();
            expect(lastExpense()).toEqual(expense);
        });

        it('should throw when the expense does not exist', () => {
            store.selectMember('memb-1');

            expect(() => store.removeExpense('exp-unknown')).toThrow('Expense not found');
            expect(store.expenses()).toEqual(DEMO_EXPENSES);
        });

        it('should update balances and settlements after deletion', () => {
            const initial = snapshot();
            const expense = addExpenseAs('memb-1');

            store.selectMember('memb-1');
            store.removeExpense(expense.id);

            expect(snapshot()).toEqual(initial);
        });
    });

    describe('clearExpenses', () => {
        it('should clear expenses and reset derived financial state', () => {
            store.clearExpenses();

            expect(store.expenses()).toEqual([]);
            expect(store.settlements()).toEqual([]);

            store.balances().forEach(b => {
                expect(b.paidCents).toBe(0);
                expect(b.shareCents).toBe(0);
                expect(b.balanceCents).toBe(0);
            });

            expect(store.members()).toEqual(DEMO_MEMBERS);
        });

        it('should preserve members added before clearing expenses', () => {
            store.addMember('Dave');

            store.clearExpenses();

            expect(store.members().some(m => m.name === 'Dave')).toBe(true);
            expect(store.expenses()).toEqual([]);
        });
    });

    describe('selectMember', () => {
        it('should have no active member initially', () => {
            expect(store.activeMemberId()).toBeNull();
            expect(store.activeMember()).toBeNull();
        });

        it('should set the active member when the member exists', () => {
            store.selectMember('memb-2');

            expect(store.activeMemberId()).toBe('memb-2');
            expect(store.activeMember()).toEqual({ id: 'memb-2', name: 'Ben' });
        });

        it('should switch the active member when another member is selected', () => {
            store.selectMember('memb-1');
            store.selectMember('memb-3');

            expect(store.activeMemberId()).toBe('memb-3');
            expect(store.activeMember()).toEqual({ id: 'memb-3', name: 'Clara' });
        });

        it('should allow selecting a newly added member', () => {
            store.addMember('Dave');
            const dave = store.members().find(m => m.name === 'Dave')!;

            store.selectMember(dave.id);

            expect(store.activeMember()).toEqual(dave);
        });

        it('should throw and leave no active member when the member does not exist', () => {
            expect(() => store.selectMember('memb-unknown')).toThrow('Member does not exist');

            expect(store.activeMemberId()).toBeNull();
            expect(store.activeMember()).toBeNull();
        });

        it('should throw and keep the previous selection when the member does not exist', () => {
            store.selectMember('memb-1');

            expect(() => store.selectMember('memb-unknown')).toThrow('Member does not exist');

            expect(store.activeMemberId()).toBe('memb-1');
            expect(store.activeMember()).toEqual({ id: 'memb-1', name: 'Anna' });
        });

        it('should not change members, expenses or computed values', () => {
            const before = snapshot();

            store.selectMember('memb-1');

            expect(snapshot()).toEqual(before);
        });
    });

    describe('logout', () => {
        it('should clear the active member', () => {
            store.selectMember('memb-1');

            store.logout();

            expect(store.activeMemberId()).toBeNull();
            expect(store.activeMember()).toBeNull();
        });

        it('should do nothing when no member is selected', () => {
            expect(() => store.logout()).not.toThrow();

            expect(store.activeMemberId()).toBeNull();
            expect(store.activeMember()).toBeNull();
        });

        it('should allow selecting a member again after logout', () => {
            store.selectMember('memb-1');
            store.logout();

            store.selectMember('memb-2');

            expect(store.activeMember()).toEqual({ id: 'memb-2', name: 'Ben' });
        });

        it('should not change members, expenses or computed values', () => {
            store.selectMember('memb-1');
            const before = snapshot();

            store.logout();

            expect(snapshot()).toEqual(before);
        });
    });
});
