# SquadShare

SquadShare is an expense-sharing application for small groups. Members record shared expenses, and the app splits each one equally, shows every member's net balance, and suggests the transfers that would settle the group.

## Architecture at a glance

The app has three layers:

- **Domain functions:** pure TypeScript with no Angular dependencies, so the financial rules are deterministic and tested on their own. Money is integer cents; each expense is split equally with remainder cents handed out in a fixed order; balances are derived from the expenses; and settlements match exact debtor-creditor pairs before settling the rest greedily, which gives the fewest transfers for up to five members with non-zero balances. See [Core financial model](#core-financial-model), [Implemented domain functions](#implemented-domain-functions) and [Optimization scope](#optimization-scope).
- **State:** `SquadShareStore`, built with Angular Signals. Only members, expenses and the active member are writable; balances and settlement propositions are `computed` from the domain functions, so they never drift from the data. The store enforces the ownership rules, and keeps everything in memory. See [Application state](#application-state) and [Member actions and demo-management actions](#member-actions-and-demo-management-actions).
- **UI:** standalone, lazy-loaded Angular components that read from the store and call its actions, mirroring its rules so they offer only what the store allows. Where a page needs a calculation the store does not expose, such as one expense's shares, it calls the same domain function. See [Using the app](#using-the-app) and [Accessibility](#accessibility).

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
- **Angular CDK** for modal dialogs (`@angular/cdk/dialog`) and the header menu (`@angular/cdk/menu`).
- **Angular reactive forms** for the expense and member forms.
- **Tailwind CSS 4**, through PostCSS, with light and dark theme colors defined as CSS variables in `src/styles.css`.
- **Vitest** with jsdom for unit tests, run through the Angular CLI (`ng test`).

## Using the app

### Routes

| Path | Page | Notes |
| --- | --- | --- |
| `/select-member` | Member selection | Choose which demo member you are acting as. |
| `/dashboard` | Overview | Requires an active member. |
| `/expenses` | Expense history | Requires an active member. |
| `/expenses/:id` | Expense details | Requires an active member. |
| `/members` | Members | Requires an active member. |
| `/members/:id` | Member details | Requires an active member. |
| `/` | | Redirects to `/dashboard`. |
| anything else | | Redirects to `/`. |

`memberSessionGuard` protects every page except member selection: with no active member it redirects to `/select-member`. Because state is in memory, a page reload always clears the active member and ends up there.

### Theme

`ThemeService` holds the theme as a signal and writes it to `<html data-theme="…">` and to Local Storage (`squad-share-theme`). With nothing stored, the system's `prefers-color-scheme` setting decides. A small inline script in `src/index.html` applies the same choice before the first paint, so the page does not flash the wrong theme. Tailwind's `dark:` variant follows `data-theme` rather than the operating-system setting.

### Accessibility

The app aims to work from the keyboard and with a screen reader:

- **Page titles:** every route sets its own browser title, such as "Expenses · SquadShare".
- **Focus after navigation:** after moving to another page, focus goes to the new page's heading, so screen readers announce it. The first page of a visit is left alone, so reading starts at the top.
- **Focus after a delete:** after deleting an expense or removing a member from a list, focus moves to the page heading instead of being lost with the removed row.
- **Confirmations:** after an add, delete or removal on the expenses and members pages, a toast at the bottom of the screen confirms it, for example "Emma removed from the group.". It floats over the page without moving the content, fades and slides in, and fades out after three seconds (it only fades when the system asks for reduced motion). It is a `role="status"` region, so screen readers announce it. The `statusNotice()` helper handles the timing, and `<app-status-toast>` shows it.
- **Header menu:** built with the CDK menu, so the arrow keys, Home, End and typeahead move between items, and Escape or Tab closes it and returns focus to the menu button. Items that ask for confirmation open the dialog only after the menu has closed.
- **Dialogs:** confirmations are alert dialogs named by their title and described by their message, with focus starting on **Cancel**. Forms use visible labels, inline errors linked to their fields, and an error summary on the expense form.
- **Sticky header:** a scroll padding keeps elements that receive focus from being hidden under the header.
- **Contrast:** text and link colors were chosen to meet the WCAG AA contrast ratio for normal text (4.5:1) in both themes.

To try it with VoiceOver on macOS, press Cmd+F5. In Safari, links are reached with Tab only when **Settings → Advanced → Press Tab to highlight each item on a webpage** is on; otherwise use Option+Tab.

## Project status

### Implemented and tested

- Equal expense-share calculation, including deterministic remainder-cent distribution.
- Member balance calculation from expenses and allocated shares.
- Exact debtor-creditor pair detection.
- Exact-pair-first greedy settlement propositions.
- Validation of financial inputs and preservation of input data.
- Application state in a Signals-based store (`SquadShareStore`), preloaded with demo data:
  - adding, renaming and removing members, with each member able to rename only themselves;
  - adding and deleting expenses, with expense-ownership rules;
  - selecting and clearing the active member; and
  - demo-management actions to clear expenses or restore the demo data.
- UI:
  - member selection, with a route guard on the other pages;
  - an overview with group spending, recent expenses, member balances and suggested settlements;
  - an expense history with adding (through a validated, accessible modal form) and deleting (with confirmation);
  - an expense details page with payer, creator, each participant's share, and a delete action for the payer or creator;
  - a members page with balances, adding (through a modal form) and removing (with confirmation);
  - a member details page with the member's balance, their expenses labelled by role, editing your own name, and removing a member without expense history;
  - a header menu for navigating, switching member, clearing all expenses and resetting the demo data;
  - accessibility support: page titles, focus management, announced confirmations and keyboard-operable menus and dialogs; and
  - light and dark themes, with the choice saved between visits.
- Unit tests for the domain functions, the store, the utilities and the UI components.

### Planned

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
│   ├── expenses/                  expense history, expense form, expense details page,
│   │                              models and utilities
│   ├── members/                   members page, member form and details page, member model,
│   │                              MemberRemovalService, calculateBalances(), balance status
│   │                              and name validation
│   ├── payments/                  Payment model (not yet used)
│   ├── select-member/             member selection page
│   └── settlement-propositions/   model and calculateSettlements()
├── layouts/
│   └── home/          header, menu and outlet for the member pages
└── shared/
    ├── components/    confirmation dialog and status toast
    ├── data/          demo members and expenses
    ├── pipes/         money pipe
    ├── services/      confirmation dialog service
    └── utils/         focus helper and status notice
```

## Core financial model

All monetary values are represented as integer cents rather than fractional currency values. This avoids common rounding errors and makes the domain invariants explicit. The UI shows amounts in euros: the `money` pipe formats cents as currency (`1234 | money` gives `€12.34`, and `'signed'` mode adds a sign to non-zero amounts).

Amounts typed into the expense form are converted to integer cents by `parseEuroAmountToCents()`, which accepts `.` or `,` as the decimal separator and at most two decimals, and validates the text first. Euro and cent digits are parsed separately and combined using exact integer arithmetic, avoiding fractional monetary calculations and rounding errors.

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
| Delete an expense | Allowed only for the expense's payer or its creator. A participant who is neither cannot delete it, and neither the expenses page nor the expense details page offers them a delete button. |
| Add a member | Any active member can add one. The name must not be empty, blank or taken by another member. |
| Rename a member | Only the member themselves, as the active member, can change their name; other members see it read-only. The new name must not be empty, blank or taken by another member. |
| Remove a member | Any active member can remove a member, but only one with no expense history: they are not the payer, a participant or the creator of any expense. |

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

- remainder cents are distributed deterministically, and shares always add up to the expense amount;
- balances always sum to zero;
- applying every settlement proposition brings every balance to zero;
- invalid, fractional and unsafe amounts are rejected; and
- inputs are never modified.

### Application state

- every ownership rule in [Member actions](#member-actions) is enforced;
- a refused action leaves the store unchanged; and
- clearing expenses and resetting the demo leave the demo constants untouched.

### Utilities and services

The euro amount parser, the `money` pipe, the theme service, the confirmation dialog and the status notice's timing.

### UI components

Besides rendering, the component specs focus on two things:

- **The UI mirrors the store's rules:** delete, remove and rename actions appear only for the members allowed to use them, destructive actions ask for confirmation first, and errors the store raises are shown on the page.
- **Accessibility behaviour:** labels and ARIA attributes, focus on the first invalid field, focus after navigation and after a delete, and announced confirmations.
