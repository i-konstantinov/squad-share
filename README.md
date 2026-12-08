# SquadShare

SquadShare is an expense-sharing application for small groups. Its domain layer calculates equal expense shares, derives each member's net balance, and proposes transfers that settle the group.

The financial calculations are implemented as pure TypeScript functions and have no Angular dependencies. This keeps the core rules deterministic, independently testable, and reusable by the planned Angular state and UI layers.

## Project status

### Implemented and tested

- Equal expense-share calculation, including deterministic remainder-cent distribution.
- Member balance calculation from expenses and allocated shares.
- Exact debtor-creditor pair detection.
- Exact-pair-first greedy settlement propositions.
- Validation of financial inputs and preservation of input data.
- Pure TypeScript domain unit tests: **54 tests reported passing**.

### Planned

- Angular application state built with Signals.
- UI flows for managing members and expenses and viewing balances and settlement propositions.
- Optional persistence, such as Local Storage.
- Optional payment tracking for partial or completed repayments.

Planned features are not represented as implemented functionality in this README.

## Core financial model

All monetary values are represented as integer cents rather than floating-point currency values. This avoids common rounding errors and makes the domain invariants explicit.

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
2. Greedily match the remaining debtors and creditors until every balance reaches zero.

Settlements belong to the group balance, not to an individual expense. A proposition answers who should pay whom and how much; it does not claim that a payment has already occurred.

#### Optimization scope

For valid zero-sum inputs with **five or fewer members who have non-zero balances**, the exact-pair-first approach guarantees the minimum number of transfers.

For larger groups, the same algorithm remains a deterministic and correct settlement heuristic: it settles all valid balances, but it does not guarantee the globally smallest possible number of transfers. A globally optimal solution for arbitrary group sizes would require a more exhaustive optimization strategy and is outside the current project scope.

## Domain design decisions

- **Integer cents:** all financial calculations avoid floating-point arithmetic.
- **Pure functions:** domain calculations do not depend on Angular or modify their inputs.
- **Deterministic results:** stable member-ID ordering prevents incidental input or checkbox order from changing the output.
- **Derived balances:** members and expenses are the intended source state; balances and settlement propositions are computed from them.
- **Group-level settlements:** repayments resolve net group balances rather than individual expense records.
- **Separate payment tracking:** if partial repayments are added, they should be modeled explicitly instead of changing a proposition into proof of payment.

## Testing

The domain test suite is reported to contain **54 passing tests**. Coverage includes:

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

The test count is reported from the current project work. This README update did not independently execute the suite because the complete project repository was not part of the supplied file.

## Planned Angular architecture

The Angular layer is intended to keep only source data writable:

- members;
- expenses; and
- later, payment records if repayment tracking is implemented.

Angular Signals can expose balances, totals, and settlement propositions as computed state backed by the pure domain functions. This keeps the UI thin and preserves a single source of truth.

Potential actions include adding or removing members, adding expenses, and—if the optional feature is implemented—recording repayments. The UI and Signals-based state layer remain planned work.
