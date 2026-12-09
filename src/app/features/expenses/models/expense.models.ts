export interface Expense {
    id: string;
    title: string;
    amountCents: number;
    dateAdded: string;
    payerId: string;
    creatorId: string;
    participantIds: string[];
}

/** What a user provides when adding an expense; the store assigns id, dateAdded and creatorId. */
export type NewExpense = Omit<Expense, 'id' | 'dateAdded' | 'creatorId'>;