import { calculateSettlements, findZeroSumPairs } from "./calculate-settlements";
import { MemberBalance } from "../../members/models/member.models";
import { SettlementProposition } from "../models/settlement-proposition.models";

function memberBalance(memberId: string, balanceCents: number): MemberBalance {
    return {
        memberId,
        paidCents: Math.max(balanceCents, 0),
        shareCents: Math.max(-balanceCents, 0),
        balanceCents
    };
}

describe('findZeroSumPairs', () => {
    it('should return empty output when input is empty', () => {
        expect(findZeroSumPairs([])).toEqual([]);
    });

    it('should return empty output when input has no exact matches', () => {
        expect(findZeroSumPairs([
            {
                memberId: 'memb-1',
                paidCents: 1000,
                shareCents: 0,
                balanceCents: 1000
            },
            {
                memberId: 'memb-2',
                paidCents: 0,
                shareCents: 500,
                balanceCents: -500
            }
        ])).toEqual([]);
    });

    it('should produce one exact pair when given one debtor and one creditor with matching balances', () => {
        expect(findZeroSumPairs([
            {
                memberId: 'memb-1',
                paidCents: 1000,
                shareCents: 0,
                balanceCents: 1000
            },
            {
                memberId: 'memb-2',
                paidCents: 0,
                shareCents: 1000,
                balanceCents: -1000
            }
        ])).toEqual([{
            fromMemberId: 'memb-2',
            toMemberId: 'memb-1',
            amountCents: 1000
        }]);
    });

    it('should produce two distinct pairs; no duplicate matching when given two debtors and two creditors with equal amounts', () => {
        expect(findZeroSumPairs([
            {
                memberId: 'alice',
                paidCents: 0,
                shareCents: 500,
                balanceCents: -500
            },
            {
                memberId: 'bob',
                paidCents: 0,
                shareCents: 500,
                balanceCents: -500
            },
            {
                memberId: 'clara',
                paidCents: 500,
                shareCents: 0,
                balanceCents: 500
            },
            {
                memberId: 'david',
                paidCents: 500,
                shareCents: 0,
                balanceCents: 500
            }
        ])).toEqual([
            {
                fromMemberId: 'alice',
                toMemberId: 'clara',
                amountCents: 500
            },
            {
                fromMemberId: 'bob',
                toMemberId: 'david',
                amountCents: 500
            }
        ]);
    });

    it('should skip that creditor and find another when a creditor has already been paired', () => {
        expect(findZeroSumPairs([
            memberBalance('alice', -500),
            memberBalance('bob', -1000),
            memberBalance('clara', 500),
            memberBalance('david', 1000),
            memberBalance('erin', 700)
        ])).toEqual([
            { fromMemberId: 'alice', toMemberId: 'clara', amountCents: 500 },
            { fromMemberId: 'bob', toMemberId: 'david', amountCents: 1000 }
        ]);
    });

    it('returns only valid exact pairs when given a mixture of exact matches, unmatched members and zero balances', () => {
        expect(findZeroSumPairs([
            memberBalance('alice', -500),
            memberBalance('bob', -300),
            memberBalance('carol', 0),
            memberBalance('dave', 500),
            memberBalance('erin', 200),
            memberBalance('frank', 0)
        ])).toEqual([
            { fromMemberId: 'alice', toMemberId: 'dave', amountCents: 500 }
        ]);
    });

    it('should not mutate input', () => {
        // unsorted on purpose, so an in-place sort would be caught
        const balances: MemberBalance[] = [
            memberBalance('david', 500),
            memberBalance('bob', -500),
            memberBalance('carol', 0),
            memberBalance('alice', -300),
            memberBalance('clara', 300)
        ];
        const original = structuredClone(balances);
        findZeroSumPairs(balances);
        expect(balances).toEqual(original);
    });
});


describe('calculateSettlements', () => {
    function toBalanceMap(balances: MemberBalance[]): Map<string, MemberBalance> {
        return new Map(balances.map(b => [b.memberId, b]));
    }

    function applyPropositions(
        balances: Map<string, MemberBalance>,
        propositions: SettlementProposition[]
    ): Map<string, number> {
        const result = new Map([...balances.values()].map(b => [b.memberId, b.balanceCents]));
        propositions.forEach(p => {
            result.set(p.fromMemberId, result.get(p.fromMemberId)! + p.amountCents);
            result.set(p.toMemberId, result.get(p.toMemberId)! - p.amountCents);
        });
        return result;
    }

    it('should return empty output when input is an empty map', () => {
        expect(calculateSettlements(new Map())).toEqual([]);
    });

    it('should return empty output when all balances are zero', () => {
        expect(calculateSettlements(toBalanceMap([
            memberBalance('alice', 0),
            memberBalance('bob', 0),
            memberBalance('clara', 0)
        ]))).toEqual([]);
    });

    it('should produce exactly one proposition when given one debtor and one creditor', () => {
        expect(calculateSettlements(toBalanceMap([
            memberBalance('alice', -1000),
            memberBalance('bob', 1000)
        ]))).toEqual([
            { fromMemberId: 'alice', toMemberId: 'bob', amountCents: 1000 }
        ]);
    });

    it('should settle all debts when given multiple debtors and one creditor', () => {
        expect(calculateSettlements(toBalanceMap([
            memberBalance('alice', -300),
            memberBalance('bob', -200),
            memberBalance('clara', 500)
        ]))).toEqual([
            { fromMemberId: 'alice', toMemberId: 'clara', amountCents: 300 },
            { fromMemberId: 'bob', toMemberId: 'clara', amountCents: 200 }
        ]);
    });

    it('should settle all credits when given one debtor and multiple creditors', () => {
        expect(calculateSettlements(toBalanceMap([
            memberBalance('alice', -500),
            memberBalance('bob', 300),
            memberBalance('clara', 200)
        ]))).toEqual([
            { fromMemberId: 'alice', toMemberId: 'bob', amountCents: 300 },
            { fromMemberId: 'alice', toMemberId: 'clara', amountCents: 200 }
        ]);
    });

    it('should settle everyone greedily when given multiple debtors and creditors with no exact pairs', () => {
        // largest debt goes to largest credit first; leftovers roll over to the next creditor
        expect(calculateSettlements(toBalanceMap([
            memberBalance('alice', -700),
            memberBalance('bob', -300),
            memberBalance('clara', 600),
            memberBalance('david', 400)
        ]))).toEqual([
            { fromMemberId: 'alice', toMemberId: 'clara', amountCents: 600 },
            { fromMemberId: 'alice', toMemberId: 'david', amountCents: 100 },
            { fromMemberId: 'bob', toMemberId: 'david', amountCents: 300 }
        ]);
    });

    it('should combine exact pairs with greedy settlement of the remaining balances', () => {
        // alice <-> clara is an exact pair; bob is settled greedily against erin and david
        expect(calculateSettlements(toBalanceMap([
            memberBalance('alice', -500),
            memberBalance('bob', -700),
            memberBalance('clara', 500),
            memberBalance('david', 300),
            memberBalance('erin', 400)
        ]))).toEqual([
            { fromMemberId: 'alice', toMemberId: 'clara', amountCents: 500 },
            { fromMemberId: 'bob', toMemberId: 'erin', amountCents: 400 },
            { fromMemberId: 'bob', toMemberId: 'david', amountCents: 300 }
        ]);
    });

    it('should throw error if balances do not sum to zero', () => {
        expect(() => calculateSettlements(toBalanceMap([
            memberBalance('alice', -500),
            memberBalance('bob', 400)
        ]))).toThrow();
    });

    it('should throw error if a balance is fractional', () => {
        expect(() => calculateSettlements(toBalanceMap([
            memberBalance('alice', -100.5),
            memberBalance('bob', 100.5)
        ]))).toThrow();
    });

    it('should throw error if a balance is not a safe integer', () => {
        expect(() => calculateSettlements(toBalanceMap([
            memberBalance('alice', -(Number.MAX_SAFE_INTEGER + 1)),
            memberBalance('bob', Number.MAX_SAFE_INTEGER + 1)
        ]))).toThrow();
    });

    it('should not mutate the input map or its balances', () => {
        // unsorted on purpose, and the greedy phase decrements remaining amounts internally
        const balances = toBalanceMap([
            memberBalance('david', 400),
            memberBalance('bob', -300),
            memberBalance('carol', 0),
            memberBalance('alice', -700),
            memberBalance('clara', 600)
        ]);
        const original = structuredClone(balances);
        calculateSettlements(balances);
        expect(balances).toEqual(original);
    });

    it('should bring every balance to zero when all propositions are applied', () => {
        const balances = toBalanceMap([
            memberBalance('alice', -1234),
            memberBalance('bob', -333),
            memberBalance('carol', 0),
            memberBalance('david', 567),
            memberBalance('erin', 1000),
            memberBalance('frank', -1000),
            memberBalance('gina', 1000)
        ]);
        const propositions = calculateSettlements(balances);

        propositions.forEach(p => expect(p.amountCents).toBeGreaterThan(0));
        applyPropositions(balances, propositions).forEach(balanceCents => {
            expect(balanceCents).toBe(0);
        });
    });

    it('should minimize transfers using exact pairs', () => {
        const balances = toBalanceMap([
            memberBalance('alice', 500),
            memberBalance('bob', 1000),
            memberBalance('clara', -1000),
            memberBalance('david', -500)
        ]);

        const propositions = calculateSettlements(balances);

        expect(propositions).toHaveLength(2);

        applyPropositions(balances, propositions)
            .forEach(value => expect(value).toBe(0));
    });

    it('should order debtors with equal balances by member ID, regardless of map insertion order', () => {
        // alice and bob owe the same amount; no exact pairs, so both go through the greedy phase
        const balances = [
            memberBalance('alice', -500),
            memberBalance('bob', -500),
            memberBalance('carol', 600),
            memberBalance('dave', 400)
        ];
        const expected = [
            { fromMemberId: 'alice', toMemberId: 'carol', amountCents: 500 },
            { fromMemberId: 'bob', toMemberId: 'carol', amountCents: 100 },
            { fromMemberId: 'bob', toMemberId: 'dave', amountCents: 400 }
        ];

        expect(calculateSettlements(toBalanceMap(balances))).toEqual(expected);
        expect(calculateSettlements(toBalanceMap([...balances].reverse()))).toEqual(expected);
    });

    it('should order creditors with equal balances by member ID, regardless of map insertion order', () => {
        // carol and dave are owed the same amount; no exact pairs, so both go through the greedy phase
        const balances = [
            memberBalance('alice', -600),
            memberBalance('bob', -400),
            memberBalance('carol', 500),
            memberBalance('dave', 500)
        ];
        const expected = [
            { fromMemberId: 'alice', toMemberId: 'carol', amountCents: 500 },
            { fromMemberId: 'alice', toMemberId: 'dave', amountCents: 100 },
            { fromMemberId: 'bob', toMemberId: 'dave', amountCents: 400 }
        ];

        expect(calculateSettlements(toBalanceMap(balances))).toEqual(expected);
        expect(calculateSettlements(toBalanceMap([...balances].reverse()))).toEqual(expected);
    });
});