export interface Expense {
    id: string;
    title: string;
    amountCents: number;
    dateAdded: string;
    payerId: string;
    participantIds: string[];
}