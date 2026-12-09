# SquadShare

SquadShare is an expense-sharing application for small groups. Members record shared expenses, and the app splits each one equally, shows every member's net balance, and suggests the transfers that would settle the group.

The financial calculations are implemented as pure TypeScript functions and have no Angular dependencies. This keeps the core rules deterministic and independently testable. An Angular Signals store builds on them to hold the group's data and expose computed balances and settlement propositions, and the Angular UI reads from and writes to that store.

## Quick start

Requires Node.js `^22.22.3`, `^24.15.0` or `>=26.0.0` (the range Angular 22 supports) and npm.

```bash
# Install the exact dependency versions from package-lock.json
npm ci

# Start the development server, then open http://localhost:4200
npm start

# Run the unit tests once
npm test -- --watch=false

# Production build, written to dist/
npm run build
```

The app opens on the member selection page. Pick a demo member and continue to the overview.

Group data is held in memory only: refreshing the browser restores the demo data and returns you to member selection. The light or dark theme choice is the only thing saved between visits. See [Persistence](#persistence).

## Tech stack

- **Angular 22** with standalone components, Signals and lazy-loaded routes.
- **Angular CDK** for modal dialogs (`@angular/cdk/dialog`) and the header's pop-up menu (`@angular/cdk/overlay`).
- **Angular reactive forms** for the expense form.
- **Tailwind CSS 4**, through PostCSS, with light and dark theme colors defined as CSS variables in `src/styles.css`.
- **Vitest** with jsdom for unit tests, run through the Angular CLI (`ng test`).

## Using the app

### Routes

| Path | Page | Notes |
| --- | --- | --- |
| `/select-member` | Member selection | Choose which demo member you are acting as. |
| `/dashboard` | Overview | Requires an active member. |
| `/expenses` | Expense history | Requires an active member. |
| `/` | | Redirects to `/dashboard`. |
| anything else | | Redirects to `/`. |

`memberSessionGuard` protects the overview and expense pages: with no active member it redirects to `/select-member`. Because state is in memory, a page reload always clears the active member and ends up there.

### Member selection

A drop-down lists the group's members. **Continue** is disabled until a member is chosen; it then makes that member active and opens the overview.

This is a demo "acting as" selection, not authentication.

### Overview

The overview shows:

- **Group spending:** the total of all expenses.
- **Recent expenses:** the five newest expenses, with payer, date and amount, and a link to the full history.
- **Member balances:** each member's signed balance, labelled *Receives*, *Owes* or *Settled*, with the active member highlighted. When nobody has an outstanding balance, the card says so.
- **Suggested settlements:** who should pay whom, and how much, to settle the group. These are propositions, not recorded payments, so the card offers no actions on them.

### Expense history

The expenses page lists every expense, newest first, with its title, amount, payer and date. When someone other than the payer logged an expense, the row also names who added it.

**Add expense** opens a modal form:

| Field | Rules |
| --- | --- |
| Title | Required; up to 80 characters; surrounding whitespace is trimmed. |
| Amount | Required; in euros, with `.` or `,` as the decimal separator and at most two decimals (for example `12.50` or `12,50`); must be greater than zero. |
| Paid by | Defaults to the active member. |
| Split between | Every member is selected at first; at least one must remain selected. |

The active member is recorded as the expense's creator. A failed submit shows an error summary at the top of the form, whose entries move focus to the field to fix, and moves focus to the first problem. **Cancel**, **Close** and Escape discard the form; clicking outside it does not.

The entered amount is converted to integer cents by `parseEuroAmountToCents()`, which validates the text and combines the euro and cent digits with integer arithmetic, so no floating-point value is involved.

A delete button appears only on expenses the active member paid for or created, mirroring the store's rule. Deleting asks for confirmation first.

### Header menu

The menu in the header of the overview and expense pages offers:

- **Expenses:** opens the expense history.
- **Switch Member:** after confirmation, clears the active member and returns to member selection. Expenses and balances are unchanged.
- **Clear Expenses:** after a confirmation marked as destructive, removes every expense. Members and the active member are kept, so you stay on the current page and every balance becomes zero.
- **Reset App State:** after a confirmation marked as destructive, restores the demo members and expenses and returns to member selection.
- **Dark theme / Light theme:** toggles the color theme.

The menu closes on an item click, an outside click, Escape or navigation, and returns focus to the menu button.

### Theme

`ThemeService` holds the theme as a signal and writes it to `<html data-theme="…">` and to Local Storage (`squad-share-theme`). With nothing stored, the system's `prefers-color-scheme` setting decides. A small inline script in `src/index.html` applies the same choice before the first paint, so the page does not flash the wrong theme. Tailwind's `dark:` variant follows `data-theme` rather than the operating-system setting.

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
- UI:
  - member selection, with a route guard on the other pages;
  - an overview with group spending, recent expenses, member balances and suggested settlements;
  - an expense history with adding (through a validated, accessible modal form) and deleting (with confirmation);
  - a header menu for switching member, clearing all expenses and resetting the demo data; and
  - light and dark themes, with the choice saved between visits.
- Unit tests for the domain functions, the store, the utilities and the UI components.

### Planned

- UI for adding and removing members. The store supports both, but no page offers them yet; the group is always the demo members.
- Optional persistence of group data, such as Local Storage.
- Optional payment tracking for partial or completed repayments. A `Payment` model is defined but not yet used.

Planned features are not represented as implemented functionality in this README.

## Project structure

```text
src/app/
├── core/
│   ├── guards/        memberSessionGuard
│   ├── state/         SquadShareStore
│   └── theme/         ThemeService
├── features/
│   ├── dashboard/                 overview page and its cards
│   ├── expenses/                  expense history, expense form, models and utilities
│   ├── members/                   member model and calculateBalances()
│   ├── payments/                  Payment model (not yet used)
│   ├── select-member/             member selection page
│   └── settlement-propositions/   model and calculateSettlements()
├── layouts/
│   └── home/          header, menu and outlet for the member pages
└── shared/
    ├── components/    confirmation dialog
    ├── data/          demo members and expenses
    ├── pipes/         money pipe
    └── services/      confirmation dialog and pop-up menu services
```

## Core financial model

All monetary values are represented as integer cents rather than fractional currency values. This avoids common rounding errors and makes the domain invariants explicit. The UI shows amounts in euros: the `money` pipe formats cents as currency (`1234 | money` gives `€12.34`, and `'signed'` mode adds a sign to non-zero amounts).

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

- **Integer cents:** all financial calculations operate on integer-cent values instead of fractional currency values. JavaScript numbers are still floating-point internally, so individual amounts and accumulated member totals are validated to remain within JavaScript's safe integer range, preventing precision loss during financial calculations.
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

Balances, settlement propositions and the active member's details are `computed` signals backed by the pure domain functions, so they always reflect the current members and expenses and are never stored separately. Every action validates its input before changing state; an action that throws leaves the store unchanged. The UI shows the error message when the store refuses an action.

The store starts with the demo members and expenses from `src/app/shared/data/demo-data.ts`, copied so the demo constants are never modified.

### Persistence

The store keeps its state in memory only; nothing is saved to the browser or a server. Refreshing or reopening the page creates a new store, which:

- restores the original demo members and expenses, discarding any members or expenses added since; and
- clears the active member, so the app returns to member selection.

This matches what `resetDemoData()` does. Persisting group data, for example in Local Storage, is planned but not implemented.

The color theme is the exception: `ThemeService` saves it in Local Storage, so it survives a reload. If storage is unavailable, the theme still applies for the current visit.

## Member actions and demo-management actions

The application state distinguishes between two kinds of actions: those a member takes on their own behalf, which follow ownership rules, and demo-management actions, which act on the whole group's data and deliberately bypass those rules.

The active member is chosen with `selectMember()` and cleared with `logout()`. In the UI, these are the member selection page and **Switch Member** in the header menu.

### Member actions

| Action | Rule |
| --- | --- |
| Add an expense | Requires an active member. That member is recorded as the expense's `creatorId`, whether or not they paid for or take part in it. |
| Delete an expense | Allowed only for the expense's payer or its creator. A participant who is neither cannot delete it, and the UI shows no delete button for them. |
| Remove a member | Allowed only if the member has no expense history: they are not the payer, a participant or the creator of any expense. Not yet available in the UI. |

### Demo-management actions

| Action | Effect | In the UI |
| --- | --- | --- |
| `clearExpenses()` | Removes every expense and keeps all members. | **Clear Expenses** in the header menu. |
| `resetDemoData()` | Restores the original demo members and expenses and clears the active member. | **Reset App State** in the header menu. |

These actions do not require an active member and do not check who created or paid for any expense. They exist so the demo can be emptied or restored during evaluation; they are not permissions that ordinary members hold.

The UI keeps **Clear Expenses** and **Reset App State** in the header menu, apart from per-expense actions such as delete, and asks for a destructive confirmation before either, so it is not mistaken for a way around the ownership rules. If the application gains real accounts or persistence, these actions should be removed or restricted to an administrator rather than offered to every member.

## Testing

Run the suite once with:

```bash
npm test -- --watch=false
```

`npm test` on its own starts watch mode. The run reports the current number of tests and whether they pass. Component tests render into jsdom.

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

### Utilities and services

- parsing euro amounts into integer cents, and rejecting malformed amounts;
- sorting expenses newest first without modifying the input;
- formatting cents as plain and signed currency;
- choosing, toggling and saving the theme, and ignoring invalid stored values; and
- the confirmation dialog resolving only on Confirm, and not on Cancel, Escape or a backdrop click.

### UI components

- member selection: listing members, disabling Continue until a choice is made, and showing a refused selection's error;
- the header menu: confirming before switching member or resetting the demo data, and doing nothing on cancel;
- the overview cards: recent expenses (newest first, at most five), balance labels and highlighting, settlement propositions without actions, and their empty states;
- the expense history: ordering, creator display, delete confirmation, store errors and the empty state;
- the expense form: conversion to cents, defaults, validation messages, focus on the first problem, the error summary, labels and ARIA attributes, and closing without emitting.
