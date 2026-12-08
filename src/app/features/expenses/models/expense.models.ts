export interface Expense {
    id: string;
    title: string;
    amountCents: number;
    dateAdded: string;
    payerId: string;
    creatorId: string;
    participantIds: string[];
}