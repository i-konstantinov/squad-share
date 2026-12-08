export interface Payment {
    id: string;
    fromMemberId: string;
    toMemberId: string;
    amountCents: number;
    dateAdded: string;
}