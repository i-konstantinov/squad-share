/** Which way a member's net balance points. */
export type BalanceStatus = 'receives' | 'owes' | 'settled';

export const BALANCE_STATUS_LABELS: Record<BalanceStatus, string> = {
  receives: 'Receives',
  owes: 'Owes',
  settled: 'Settled',
};

// Bound as a string: Angular's [class] object syntax treats each key as a single class name
export const BALANCE_STATUS_CLASSES: Record<BalanceStatus, string> = {
  receives: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
  owes: 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300',
  settled: 'bg-app-bg text-app-muted',
};

export function balanceStatus(balanceCents: number): BalanceStatus {
  return balanceCents > 0 ? 'receives' : balanceCents < 0 ? 'owes' : 'settled';
}
