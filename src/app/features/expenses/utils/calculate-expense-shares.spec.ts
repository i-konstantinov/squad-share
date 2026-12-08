import { Expense } from '../models/expense.models';
import { calculateExpenseShares } from './calculate-expense-shares';

const validExpenseMock: Expense = {
    id: 'mock-1',
    title: 'Test',
    amountCents: 3000,
    dateAdded: '2023-10-27T10:00:00Z',
    payerId: 'memb-1',
    creatorId: 'memb-1',
    participantIds: ['memb-1', 'memb-2', 'memb-3']
}
const validOutputMock: Record<string, number> = {
    'memb-1': 1000,
    'memb-2': 1000,
    'memb-3': 1000
}

describe('calculateExpenseShares', () => {
    it('should return valid output when input is valid', () => {
        expect(calculateExpenseShares(validExpenseMock)).toEqual(validOutputMock);
    });

    it('should return same output when participants have differnt order', () => {
        expect(calculateExpenseShares({
            ...validExpenseMock,
            participantIds: ['memb-3', 'memb-1', 'memb-2']
        })).toEqual(validOutputMock);
    });

    it('should return deterministically spreaded reminder in shares when ammount is not equally divisible', () => {
        expect(calculateExpenseShares({
            ...validExpenseMock,
            amountCents: 1001
        })).toEqual({
            'memb-1': 334,
            'memb-2': 334,
            'memb-3': 333
        });
    });

    it('should distribute the remainder by ID when payer is not participating', () => {
        expect(calculateExpenseShares({
            ...validExpenseMock,
            amountCents: 1001,
            participantIds: ['memb-3', 'memb-2']
        })).toEqual({
            'memb-2': 501,
            'memb-3': 500
        });
    });

    

    it('produced shares should be equal to amount', () => {
        const shares = calculateExpenseShares(validExpenseMock);
        const total = Object.values(shares).reduce(
            (sum, share) => sum + share,
            0
        );
        expect(total).toBe(validExpenseMock.amountCents);
    });

    it('produced shares should be equal to amount even if the amount is not equally divisible', () => {
        const modified: Expense = {
            ...validExpenseMock,
            amountCents: 1001
        }
        const shares = calculateExpenseShares(modified);
        const total = Object.values(shares).reduce(
            (sum, share) => sum + share,
            0
        );
        expect(total).toBe(1001);
    });

    it('ensures one member receives the full expense amount when theres one participant', () => {
        expect(calculateExpenseShares({
            ...validExpenseMock,
            amountCents: 1001,
            participantIds: ['memb-1']
        })).toEqual({
            'memb-1': 1001
        });
    });

    it('ensures one member receives the full expense amount when theres one participant and hes not the payer', () => {
        expect(calculateExpenseShares({
            ...validExpenseMock,
            payerId: 'memb-1',
            amountCents: 1001,
            participantIds: ['memb-2']
        })).toEqual({
            'memb-2': 1001
        });
    });

    it('should not mutate the input expense', () => {
        const expense: Expense = {
            ...validExpenseMock,
            participantIds: ['memb-3', 'memb-1', 'memb-2'],
        }
        const originalOrder = [...expense.participantIds];
        calculateExpenseShares(expense);
        expect(expense.participantIds).toEqual(originalOrder);
    });

    it('accepts amount smaller than the number of participants', () => {
        expect(calculateExpenseShares({
            ...validExpenseMock,
            amountCents: 2
        })).toEqual({
            'memb-1': 1,
            'memb-2': 1,
            'memb-3': 0
        })
    });



    it('should throw error if no participants', () => {
        expect(() => calculateExpenseShares({
            ...validExpenseMock,
            participantIds: []
        })).toThrow();
    });

    it('should throw error if duplicate participants', () => {
        expect(() => calculateExpenseShares({
            ...validExpenseMock,
            participantIds: ['memb-1', 'memb-2', 'memb-3', 'memb-3']
        })).toThrow();
    });

    it('should throw error if 0 amount', () => {
        expect(() => calculateExpenseShares({
            ...validExpenseMock,
            amountCents: 0
        })).toThrow();
    });

    it('should throw error if negative amount', () => {
        expect(() => calculateExpenseShares({
            ...validExpenseMock,
            amountCents: -10
        })).toThrow();
    });

    it('should throw error if fractional amount', () => {
        expect(() => calculateExpenseShares({
            ...validExpenseMock,
            amountCents: 100.5
        })).toThrow();
    });
});