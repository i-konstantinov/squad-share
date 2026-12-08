import { Expense } from "../../features/expenses/models/expense.models";
import { Member } from "../../features/members/models/member.models";

export const DEMO_MEMBERS: Member[] = [
  { id: 'memb-1', name: 'Anna' },
  { id: 'memb-2', name: 'Ben' },
  { id: 'memb-3', name: 'Clara' },
  { id: 'memb-4', name: 'John' },
  { id: 'memb-5', name: 'Emma' } //LOG to be removed
];

export const DEMO_EXPENSES: Expense[] = [
  {
    // Everyone splits evenly: 4 x 2100
    id: 'exp-1',
    title: 'Groceries',
    amountCents: 8400,
    dateAdded: '2026-12-01T18:30:00Z',
    payerId: 'memb-1',
    creatorId: 'memb-1',
    participantIds: ['memb-1', 'memb-2', 'memb-3', 'memb-4']
  },
  {
    // Payer is not a participant: Ben paid for Clara and John.
    // Anna logged it, so the creator is neither payer nor participant.
    id: 'exp-2',
    title: 'Concert tickets',
    amountCents: 5000,
    dateAdded: '2026-12-03T20:00:00Z',
    payerId: 'memb-2',
    creatorId: 'memb-1',
    participantIds: ['memb-3', 'memb-4']
  },
  {
    // Not evenly divisible: 334 / 333 / 333
    id: 'exp-3',
    title: 'Taxi',
    amountCents: 1000,
    dateAdded: '2026-12-05T23:15:00Z',
    payerId: 'memb-3',
    creatorId: 'memb-3',
    participantIds: ['memb-1', 'memb-2', 'memb-3']
  }
];