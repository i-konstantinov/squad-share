import { SettlementProposition } from "../models/settlement-proposition.models";
import { MemberBalance } from "../../members/models/member.models";

export function findZeroSumPairs(balances: MemberBalance[]): SettlementProposition[] {
    const result: SettlementProposition[] = [];
    const pairedCreditors = new Set<string>();

    const debtors = balances
    .filter(b => b.balanceCents < 0)
    .sort((a, b) => a.memberId.localeCompare(b.memberId))
    .map(b => ({
        memberId: b.memberId,
        remainingCents: -b.balanceCents
    }));

    const creditors = balances
    .filter(b => b.balanceCents > 0)
    .sort((a, b) => a.memberId.localeCompare(b.memberId))
    .map(b => ({
        memberId: b.memberId,
        remainingCents: b.balanceCents
    }));

    for (const d of debtors) {
        for (const c of creditors) {
            if (pairedCreditors.has(c.memberId)) {
                continue;
            }
            const matchingCents = d.remainingCents === c.remainingCents;
            if (matchingCents) {

                pairedCreditors.add(c.memberId);

                result.push({
                    fromMemberId: d.memberId,
                    toMemberId: c.memberId,
                    amountCents: c.remainingCents
                });

                break;
            }
        }
    };
    return result;
}

export function calculateSettlements(inputBalances: Map<string, MemberBalance>): SettlementProposition[] {
    const balances = [...inputBalances.values()];
    
    let totalBalance = 0;
    balances.forEach(b => {
        if (!Number.isSafeInteger(b.balanceCents)) {
            throw new Error("Balances should be safe integers");
        }

        totalBalance += b.balanceCents;
        if (!Number.isSafeInteger(totalBalance)) {
            throw new Error("Total balance should be a safe integer");
        }
    });
    if (totalBalance !== 0) {
        throw new Error("Cannot settle everyone");
    }

    const result: SettlementProposition[] = findZeroSumPairs(balances);

    const debtors = balances
    .filter(b => b.balanceCents < 0)
    .filter(b => !result.some(proposition => proposition.fromMemberId === b.memberId))
    .sort((a, b) =>
        a.balanceCents - b.balanceCents ||
        a.memberId.localeCompare(b.memberId)
    )
    .map(b => ({
        memberId: b.memberId,
        remainingCents: -b.balanceCents
    }));

    const creditors = balances
    .filter(b => b.balanceCents > 0)
    .filter(b => !result.some(proposition => proposition.toMemberId === b.memberId))
    .sort((a, b) =>
        b.balanceCents - a.balanceCents ||
        a.memberId.localeCompare(b.memberId)
    )
    .map(b => ({
        memberId: b.memberId,
        remainingCents: b.balanceCents
    }));

    let debtorIndex = 0;
    let creditorIndex = 0;
    while (
        debtorIndex < debtors.length && 
        creditorIndex < creditors.length
    ) {
        const debtor = debtors[debtorIndex];
        const creditor = creditors[creditorIndex];

        const amount = Math.min(
            debtor.remainingCents,
            creditor.remainingCents
        );

        debtor.remainingCents -= amount;
        creditor.remainingCents -= amount;

        result.push({
            fromMemberId: debtor.memberId,
            toMemberId: creditor.memberId,
            amountCents: amount
        });

        if (debtor.remainingCents === 0) {
            debtorIndex++;
        }

        if (creditor.remainingCents === 0) {
            creditorIndex++;
        }
    }

    return result;
}