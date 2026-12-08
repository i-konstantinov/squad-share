import { Member, MemberBalance } from "../models/member.models";
import { Expense } from "../../expenses/models/expense.models";
import { calculateExpenseShares } from "../../expenses/utils/calculate-expense-shares";

export function calculateBalances(members: Member[], expenses: Expense[]): Map<string, MemberBalance> {
    if (new Set(members.map(m => m.id)).size !== members.length) {
        throw new Error('Duplicate member IDs');
    }

    const result: Map<string, MemberBalance> = new Map();
    members.forEach((m) => result.set(m.id, {
        memberId: m.id,
        paidCents: 0,
        shareCents: 0,
        balanceCents: 0
    }));

    expenses.forEach((e) => {
        const payer = result.get(e.payerId);
        if (!payer) {
            throw new Error(`Missing payer for expense: ${e.id}`);
        }
        payer.paidCents += e.amountCents;

        const shares = calculateExpenseShares(e);

        for (const [participantId, share] of Object.entries(shares)) {
            const member = result.get(participantId);
            if (!member) {
                throw new Error(
                    `Missing participant ${participantId} for expense: ${e.id}`
                );
            }
            member.shareCents += share;
        }
    });

    result.forEach((memberBalance) => {
        memberBalance.balanceCents = memberBalance.paidCents - memberBalance.shareCents
    });

    return result;
}