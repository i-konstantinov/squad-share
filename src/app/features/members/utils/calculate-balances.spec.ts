import { Member, MemberBalance } from "../models/member.models";
import { Expense } from "../../expenses/models/expense.models";
import { calculateBalances } from "./calculate-balances";

const membersMock: Member[] = [
    { id: 'memb-1', name: 'Alice' },
    { id: 'memb-2', name: 'Bob' },
    { id: 'memb-3', name: 'Carol' }
];

const expenseMock: Expense = {
    id: 'exp-1',
    title: 'Dinner',
    amountCents: 3000,
    dateAdded: '2023-10-27T10:00:00Z',
    payerId: 'memb-1',
    creatorId: 'memb-1',
    participantIds: ['memb-1', 'memb-2', 'memb-3']
};

function balance(memberId: string, paidCents: number, shareCents: number, balanceCents: number): MemberBalance {
    return { memberId, paidCents, shareCents, balanceCents };
}

function sumBalances(balances: Map<string, MemberBalance>): number {
    return [...balances.values()].reduce((sum, b) => sum + b.balanceCents, 0);
}

describe('calculateBalances', () => {
    it('should return zero balances for every member when there are no expenses', () => {
        expect(calculateBalances(membersMock, [])).toEqual(new Map([
            ['memb-1', balance('memb-1', 0, 0, 0)],
            ['memb-2', balance('memb-2', 0, 0, 0)],
            ['memb-3', balance('memb-3', 0, 0, 0)]
        ]));
    });

    it('should return an empty map when there are no members and no expenses', () => {
        expect(calculateBalances([], []).size).toBe(0);
    });

    it('should return valid balances for a single equally divisible expense', () => {
        expect(calculateBalances(membersMock, [expenseMock])).toEqual(new Map([
            ['memb-1', balance('memb-1', 3000, 1000, 2000)],
            ['memb-2', balance('memb-2', 0, 1000, -1000)],
            ['memb-3', balance('memb-3', 0, 1000, -1000)]
        ]));
    });

    it('should apply the expense share remainder to balances when amount is not equally divisible', () => {
        expect(calculateBalances(membersMock, [{
            ...expenseMock,
            amountCents: 1001
        }])).toEqual(new Map([
            ['memb-1', balance('memb-1', 1001, 334, 667)],
            ['memb-2', balance('memb-2', 0, 334, -334)],
            ['memb-3', balance('memb-3', 0, 333, -333)]
        ]));
    });

    it('should give the payer a zero share when payer is not participating', () => {
        expect(calculateBalances(membersMock, [{
            ...expenseMock,
            amountCents: 1000,
            participantIds: ['memb-2', 'memb-3']
        }])).toEqual(new Map([
            ['memb-1', balance('memb-1', 1000, 0, 1000)],
            ['memb-2', balance('memb-2', 0, 500, -500)],
            ['memb-3', balance('memb-3', 0, 500, -500)]
        ]));
    });

    it('should keep zero balance for a member not involved in any expense', () => {
        const result = calculateBalances(membersMock, [{
            ...expenseMock,
            amountCents: 1000,
            participantIds: ['memb-1', 'memb-2']
        }]);
        expect(result.get('memb-3')).toEqual(balance('memb-3', 0, 0, 0));
    });

    it('should not affect the balance of a creator who is neither payer nor participant', () => {
        expect(calculateBalances(membersMock, [{
            ...expenseMock,
            amountCents: 1000,
            creatorId: 'memb-3',
            participantIds: ['memb-1', 'memb-2']
        }])).toEqual(new Map([
            ['memb-1', balance('memb-1', 1000, 500, 500)],
            ['memb-2', balance('memb-2', 0, 500, -500)],
            ['memb-3', balance('memb-3', 0, 0, 0)]
        ]));
    });

    it('should accumulate paid and share amounts across multiple expenses', () => {
        const expenses: Expense[] = [
            expenseMock,
            {
                ...expenseMock,
                id: 'exp-2',
                amountCents: 1200,
                payerId: 'memb-2',
                participantIds: ['memb-2', 'memb-3']
            },
            {
                ...expenseMock,
                id: 'exp-3',
                amountCents: 900,
                payerId: 'memb-3'
            }
        ];
        expect(calculateBalances(membersMock, expenses)).toEqual(new Map([
            ['memb-1', balance('memb-1', 3000, 1300, 1700)],
            ['memb-2', balance('memb-2', 1200, 1900, -700)],
            ['memb-3', balance('memb-3', 900, 1900, -1000)]
        ]));
    });

    it('should return a balance of zero for a member who paid exactly their share', () => {
        const expenses: Expense[] = [
            { ...expenseMock, id: 'exp-1', payerId: 'memb-1' },
            { ...expenseMock, id: 'exp-2', payerId: 'memb-2' },
            { ...expenseMock, id: 'exp-3', payerId: 'memb-3' }
        ];
        const result = calculateBalances(membersMock, expenses);
        result.forEach((b) => expect(b.balanceCents).toBe(0));
    });

    it('should return same balances regardless of expense order', () => {
        const expenses: Expense[] = [
            { ...expenseMock, id: 'exp-1', amountCents: 1001 },
            { ...expenseMock, id: 'exp-2', amountCents: 500, payerId: 'memb-2', participantIds: ['memb-3', 'memb-2'] },
            { ...expenseMock, id: 'exp-3', amountCents: 77, payerId: 'memb-3', participantIds: ['memb-1'] }
        ];
        expect(calculateBalances(membersMock, [...expenses].reverse()))
            .toEqual(calculateBalances(membersMock, expenses));
    });

    it('produced balances should sum to zero', () => {
        expect(sumBalances(calculateBalances(membersMock, [expenseMock]))).toBe(0);
    });

    it('produced balances should sum to zero even if amounts are not equally divisible', () => {
        const expenses: Expense[] = [
            { ...expenseMock, id: 'exp-1', amountCents: 1001 },
            { ...expenseMock, id: 'exp-2', amountCents: 2, payerId: 'memb-2' },
            { ...expenseMock, id: 'exp-3', amountCents: 333, payerId: 'memb-3', participantIds: ['memb-1', 'memb-2'] }
        ];
        expect(sumBalances(calculateBalances(membersMock, expenses))).toBe(0);
    });

    it('should not mutate the input members and expenses', () => {
        const members = structuredClone(membersMock);
        const expenses: Expense[] = [{
            ...expenseMock,
            participantIds: ['memb-3', 'memb-1', 'memb-2']
        }];
        const originalMembers = structuredClone(members);
        const originalExpenses = structuredClone(expenses);
        calculateBalances(members, expenses);
        expect(members).toEqual(originalMembers);
        expect(expenses).toEqual(originalExpenses);
    });

    it('should throw error if duplicate member IDs', () => {
        expect(() => calculateBalances([
            ...membersMock,
            { id: 'memb-1', name: 'Alice again' }
        ], [])).toThrow();
    });

    it('should throw error if payer is not a member', () => {
        expect(() => calculateBalances(membersMock, [{
            ...expenseMock,
            payerId: 'memb-unknown'
        }])).toThrow();
    });

    it('should throw error if a participant is not a member', () => {
        expect(() => calculateBalances(membersMock, [{
            ...expenseMock,
            participantIds: ['memb-1', 'memb-2', 'memb-unknown']
        }])).toThrow();
    });

    it('should throw error if an expense is invalid', () => {
        expect(() => calculateBalances(membersMock, [{
            ...expenseMock,
            amountCents: 0
        }])).toThrow();
    });

    it('should accept paid and share totals that reach exactly the safe integer limit', () => {
        expect(calculateBalances(membersMock, [
            { ...expenseMock, id: 'exp-1', amountCents: Number.MAX_SAFE_INTEGER - 1, participantIds: ['memb-1'] },
            { ...expenseMock, id: 'exp-2', amountCents: 1, participantIds: ['memb-1'] }
        ]).get('memb-1')).toEqual(
            balance('memb-1', Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, 0)
        );
    });

    it('should throw error if a member paid total exceeds the safe integer range', () => {
        // each amount is a safe integer on its own; only their sum is not
        expect(() => calculateBalances(membersMock, [
            { ...expenseMock, id: 'exp-1', amountCents: Number.MAX_SAFE_INTEGER },
            { ...expenseMock, id: 'exp-2', amountCents: 1 }
        ])).toThrow('Member paid total exceeds safe integer range');
    });

    it('should throw error if a member share total exceeds the safe integer range', () => {
        // different payers keep each paid total safe; memb-3 carries both full shares
        expect(() => calculateBalances(membersMock, [
            { ...expenseMock, id: 'exp-1', amountCents: Number.MAX_SAFE_INTEGER, payerId: 'memb-1', participantIds: ['memb-3'] },
            { ...expenseMock, id: 'exp-2', amountCents: 1, payerId: 'memb-2', participantIds: ['memb-3'] }
        ])).toThrow('Member share total exceeds safe integer range');
    });

    it('should throw error if an expense has no participants', () => {
        expect(() => calculateBalances(membersMock, [{
            ...expenseMock,
            participantIds: []
        }])).toThrow();
    });
});
