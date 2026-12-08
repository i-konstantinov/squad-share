# SquadShare

SquadShare is an expense-sharing application for small groups. Its domain layer calculates equal expense shares, derives each member's net balance, and proposes transfers that settle the group.

The financial calculations are implemented as pure TypeScript functions and have no Angular dependencies. This keeps the core rules deterministic and independently testable. An Angular Signals store builds on them to hold the group's data and expose computed balances and settlement propositions.

## Quick start

Requires Node.js `^22.22.3`, `^24.15.0` or `>=26.0.0` (the range Angular 22 supports) and npm.

```bash
# Install the exact dependency versions from package-lock.json
npm ci

# Start the development server, then open http://localhost:4200
npm start

# Run the unit tests once
npm test -- --watch=false
```

The application currently renders the default Angular placeholder page; the UI is not built yet. The implemented behavior lives in the domain functions and the store, and the unit tests are the way to exercise it.

State is held in memory only: refreshing the browser restores the demo data. See [Persistence](#persistence).

## Project status

### Implemented and tested

- Equal expense-share calculation, including deterministic remainder-cent distribution.
- Member balance calculation from expenses and allocated shares.
- Exact debtor-creditor pair detection.
- Exact-pair-first greedy settlement propositions.
- Validation of financial inputs and preservation of input data.
- Application state in a Signals-based store (`SquadShareStore`), preloaded with demo data:
  - adding and removing members;
  - adding and deleting expenses, with expense-ownership rules;
  - selecting and clearing the active member; and
  - demo-management actions to clear expenses or restore the demo data.
- Unit tests for the domain functions, the store and the app shell.

### Planned

- UI flows for managing members and expenses and viewing balances and settlement propositions. The app shell still renders the default Angular placeholder page.
- Optional persistence, such as Local Storage.
- Optional payment tracking for partial or completed repayments. A `Payment` model is defined but not yet used.

Planned features are not represented as implemented functionality in this README.

## Core financial model

All monetary values are represented as integer cents rather than fractional currency values. This avoids common rounding errors and makes the domain invariants explicit.

A member's balance is calculated as:

```text
balance = total paid - total owed share
```

- A positive balance means the member should receive money.
- A negative balance means the member owes money.
- A zero balance means the member is settled.

For a valid group calculation, all member balances sum to zero.

## Implemented domain functions

### Equal expense shares

`calculateExpenseShares()` splits an expense equally among its selected participants.

When an amount cannot be divided exactly, the function distributes the remaining cents deterministically so that:

- every share is an integer number of cents;
- allocated shares add up exactly to the original expense amount;
- the payer is prioritized for a remainder cent when the payer participates in the expense; and
- the remaining participants are processed in a stable order by member ID, independent of UI selection order.

### Member balances

`calculateBalances()` derives each member's net balance from the group's expenses and calculated shares. Balances are derived data; they are not intended to be stored as an independent source of truth.

This design prevents the expense data and displayed balances from drifting out of sync.

### Exact debtor-creditor pairs

`findZeroSumPairs()` identifies debtors and creditors whose outstanding amounts match exactly. Debtors and creditors are sorted by member ID before matching, which makes the result deterministic regardless of input order.

Each member can be used in at most one exact pair, and the input collection is not mutated.

### Settlement propositions

`calculateSettlements()` produces propositions in the form:

```text
who pays -> who receives: amount
```

The calculation works in two phases:

1. Settle exact debtor-creditor pairs first.
2. Greedily match the remaining debtors and creditors until every balance reaches zero. The largest debts are matched with the largest credits first; members with equal balances are ordered by member ID, so the result does not depend on input order.

Settlements belong to the group balance, not to an individual expense. A proposition answers who should pay whom and how much; it does not claim that a payment has already occurred.

#### Optimization scope

For valid zero-sum inputs with **five or fewer members who have non-zero balances**, the exact-pair-first approach guarantees the minimum number of transfers.

For larger groups, the same algorithm remains a deterministic and correct settlement heuristic: it settles all valid balances, but it does not guarantee the globally smallest possible number of transfers. A globally optimal solution for arbitrary group sizes would require a more exhaustive optimization strategy and is outside the current project scope.

## Domain design decisions

- **Integer cents:** all financial calculations operate on integer-cent values instead of fractional currency values. JavaScript numbers are still floating-point internally. Monetary amounts are represented in integer cents. Individual amounts and accumulated member totals are validated to remain within JavaScript's safe integer range, preventing precision loss during financial calculations.
- **Pure functions:** domain calculations do not depend on Angular or modify their inputs.
- **Deterministic results:** stable member-ID ordering prevents incidental input or checkbox order from changing the output.
- **Derived balances:** members and expenses are the intended source state; balances and settlement propositions are computed from them.
- **Group-level settlements:** repayments resolve net group balances rather than individual expense records.
- **Separate payment tracking:** if partial repayments are added, they should be modeled explicitly instead of changing a proposition into proof of payment.

## Application state

`SquadShareStore` (`src/app/core/state/squad-share.store.ts`) is a root-provided Angular service built with Signals. Only source data is writable:

- members;
- expenses; and
- the active member.

Balances, settlement propositions and the active member's details are `computed` signals backed by the pure domain functions, so they always reflect the current members and expenses and are never stored separately. Every action validates its input before changing state; an action that throws leaves the store unchanged.

The store starts with the demo members and expenses from `src/app/shared/data/demo-data.ts`, copied so the demo constants are never modified.

### Persistence

The store keeps its state in memory only; nothing is saved to the browser or a server. Refreshing or reopening the page creates a new store, which:

- restores the original demo members and expenses, discarding any members or expenses added since; and
- clears the active member, so no one is selected.

This matches what `resetDemoData()` does. Persisting state, for example in Local Storage, is planned but not implemented.

## Member actions and demo-management actions

The application state distinguishes between two kinds of actions: those a member takes on their own behalf, which follow ownership rules, and demo-management actions, which act on the whole group's data and deliberately bypass those rules.

The active member is chosen with `selectMember()` and cleared with `logout()`. This is a demo "acting as" selection, not authentication.

### Member actions

| Action | Rule |
| --- | --- |
| Add an expense | Requires an active member. That member is recorded as the expense's `creatorId`, whether or not they paid for or take part in it. |
| Delete an expense | Allowed only for the expense's payer or its creator. A participant who is neither cannot delete it. |
| Remove a member | Allowed only if the member has no expense history: they are not the payer, a participant or the creator of any expense. |

### Demo-management actions

| Action | Effect |
| --- | --- |
| `clearExpenses()` | Removes every expense and keeps all members. |
| `resetDemoData()` | Restores the original demo members and expenses and clears the active member. |

These actions do not require an active member and do not check who created or paid for any expense. They exist so the demo can be emptied or restored during evaluation; they are not permissions that ordinary members hold.

The UI should present them as demo controls, kept apart from per-expense actions such as delete, so they are not mistaken for a way around the ownership rules. If the application gains real accounts or persistence, these actions should be removed or restricted to an administrator rather than offered to every member.

## Testing

Run the suite once with:

```bash
npm test -- --watch=false
```

`npm test` on its own starts watch mode. The run reports the current number of tests and whether they pass.

### Domain functions

- equal division and indivisible-cent rounding;
- deterministic remainder allocation and payer priority;
- balance calculation and zero-sum invariants;
- empty, zero, invalid, fractional, and unsafe-value inputs;
- exact-pair detection and one-to-one matching;
- deterministic pair selection by member ID;
- settlement of one or many debtors and creditors;
- combinations of exact pairs and greedy remainder settlement;
- cases where exact pairing reduces the number of transfers;
- applying every proposition and verifying that all final balances are zero; and
- input immutability.

### Application state

- initial demo state, and computed balances and settlements;
- adding members, and rejecting empty, blank or duplicate names;
- adding expenses, with the active member recorded as creator;
- rejecting invalid expenses while leaving the store unchanged;
- expense deletion by payer or creator only;
- removing members only when they have no expense history as payer, participant or creator;
- selecting a member, logging out, and clearing the selection when the active member is removed or the demo is reset; and
- clearing expenses and restoring the demo data without modifying the demo constants.

### App shell

- the root component is created and renders the placeholder title.
