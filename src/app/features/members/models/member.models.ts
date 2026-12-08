export interface Member {
    id: string;
    name: string;
}

export interface MemberBalance {
    memberId: string;
    paidCents: number;
    shareCents: number;
    balanceCents: number;
}