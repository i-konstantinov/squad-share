import { TestBed } from "@angular/core/testing";
import { SquadShareStore } from "./squad-share.store";
import { DEMO_EXPENSES, DEMO_MEMBERS } from "../../shared/data/demo-data";
import { Expense } from "../../features/expenses/models/expense.models";

type NewExpense = Omit<Expense, 'id' | 'dateAdded'>;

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
        it('should store a valid expense with a generated id and date', () => {
            store.addExpense(validNewExpense);

            const expenses = store.expenses();
            const added = expenses[expenses.length - 1];
            expect(expenses.length).toBe(DEMO_EXPENSES.length + 1);
            expect(added).toEqual({
                ...validNewExpense,
                id: expect.any(String),
                dateAdded: expect.any(String)
            });
            expect(DEMO_EXPENSES.some(e => e.id === added.id)).toBe(false);
            expect(Number.isNaN(Date.parse(added.dateAdded))).toBe(false);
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
    });

    describe('resetDemoData', () => {
        it('should restore original members, expenses and computed values', () => {
            const initial = snapshot();

            store.addMember('Dave');
            const dave = store.members().find(m => m.name === 'Dave')!;
            store.addExpense({ ...validNewExpense, payerId: dave.id, participantIds: ['memb-1', dave.id] });
            store.addExpense(validNewExpense);

            store.resetDemoData();

            expect(store.members()).toEqual(DEMO_MEMBERS);
            expect(store.expenses()).toEqual(DEMO_EXPENSES);
            expect(snapshot()).toEqual(initial);
        });

        it('should leave the demo constants untouched', () => {
            const demoMembers = structuredClone(DEMO_MEMBERS);
            const demoExpenses = structuredClone(DEMO_EXPENSES);

            store.addMember('Dave');
            store.addExpense(validNewExpense);
            store.resetDemoData();

            expect(DEMO_MEMBERS).toEqual(demoMembers);
            expect(DEMO_EXPENSES).toEqual(demoExpenses);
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
});
