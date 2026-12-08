import { Expense } from "../models/expense.models";

export function calculateExpenseShares(
  expense: Expense
): Record<string, number> {
  const participantsRaw = [...expense.participantIds];
    if (participantsRaw.length === 0) {
    throw new Error('At least one participant is required');
  }
  if (new Set(participantsRaw).size !== participantsRaw.length) {
    throw new Error('Duplicate participants are not allowed');
  }
  const amount = expense.amountCents;
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error('Invalid amount');
  }

  const payerParticipantId: string|undefined = participantsRaw.find((p) => p === expense.payerId);
  const participants: string[] = participantsRaw.filter((p) => p !== payerParticipantId).sort();
  if (payerParticipantId) {
    participants.unshift(payerParticipantId)
  }
  const remainder = amount % participants.length;
  const baseShare = Math.floor(amount / participants.length);
  const result: Record<string, number> = {};
  for (let i = 0; i < participants.length; i++) {
    const share = i < remainder ? baseShare + 1 : baseShare;
    result[participants[i]] = share;
  }
  return result;
}

export function isValidExpense(expense: Expense): boolean {
  const participants = expense.participantIds;
  if (participants.length === 0) {
    return false;
  }
  if (new Set(participants).size !== participants.length) {
    return false;
  }
  const amount = expense.amountCents;
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return false;
  }
  return true;
}