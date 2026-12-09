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

### Member selection

A drop-down lists the group's members. **Continue** is disabled until a member is chosen; it then makes that member active and opens the overview.

This is a demo "acting as" selection, not authentication.

### Overview

The overview shows:

- **Group spending:** the total of all expenses.
- **Recent expenses:** the five newest expenses, with payer, date and amount, and a link to the full history. Each title links to that expense's details page.
- **Member balances:** each member's signed balance, labelled *Receives*, *Owes* or *Settled*, with the active member highlighted. Each name links to that member's details page. When nobody has an outstanding balance, the card says so.
- **Suggested settlements:** who should pay whom, and how much, to settle the group. These are propositions, not recorded payments, so the card offers no actions on them.

### Expense history

The expenses page lists every expense, newest first, with its title, amount, payer and date. When someone other than the payer logged an expense, the row also names who added it. Each title links to the expense's details page.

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

After an expense is added or deleted, a short confirmation such as "'Pizza' added." appears at the bottom of the screen. See [Accessibility](#accessibility).

### Expense details

The details page shows one expense in a single card:

- **Header:** the title, with the date underneath, on the left, and the amount on the right.
- **Paid by** and **Created by:** two small boxes, each linking to that member's details page.
- **Breakdown:** each participant's calculated share, with the payer marked, and a total equal to the amount.
  - The shares come from `calculateExpenseShares()`, the same function the balances use, so they always match.
  - When the amount does not divide evenly, a note explains that the leftover cents go to the payer first, then to the other participants in a fixed order.
  - When the payer is not one of the participants, the page says so.
- **Delete:** only the payer or the creator sees **Delete expense**; everyone else sees who can delete it. Deleting asks for the same confirmation as on the expenses page, then returns to the expenses page.

A URL with an unknown or deleted expense ID shows "Expense not found".

### Members

The members page lists every member in group order, with their signed net balance and its *Receives*, *Owes* or *Settled* label; the label is hidden on narrow screens, where the sign shows the direction. The active member is marked "(you)", and each name links to that member's details page.

Each row also says whether the member can be removed. A member who has paid for, takes part in or created any expense cannot be removed, and the row gives the number of such expenses. A member without expense history has a remove button, which asks for confirmation first. Removing yourself returns you to member selection.

After a member is added or removed, a short confirmation appears at the bottom of the screen, as on the expenses page.

**Add member** opens a modal form with a single **Name** field, which follows the same modal behaviour as the expense form. The name:

- is required and cannot be blank;
- has at most 20 characters;
- has surrounding whitespace trimmed; and
- must not belong to another member. This check is case-sensitive, as in the store.

The add form and the details page share these rules from `member-name-validation.ts`. The new member is added at the end of the list.

### Member details

The details page, titled **Member Details**, shows:

- **Name:** the active member can edit their own name here, with the same rules as when adding a member, except that keeping their current name is allowed. **Save** stores the trimmed name and confirms it. **Cancel** appears while the name has changed and restores it. On any other member's page, the name is shown read-only.
- **Balance:** the signed net balance with its label, what the member paid, and their share of expenses.
- **Expenses:** every expense the member paid for, takes part in or created, newest first, with the payer, date and amount. Each row is labelled with the member's roles in that expense (*Payer*, *Participant*, *Creator*), and a member can hold several. Each title links to the expense's details page.

When the member has no expense history, the page also offers **Remove member from group**, to any active member, as the members page does. It asks for the same confirmation and uses the same logic: both pages remove members through `MemberRemovalService`. After someone else is removed, the app returns to the members page; after you remove yourself, it returns to member selection.

A URL with an unknown member ID shows "Member not found".

### Header menu

The header stays at the top of the screen while the page scrolls. Its **SquadShare** title links to the overview, and its menu, on every page except member selection, offers:

- **Expenses:** a link to the expense history.
- **Members:** a link to the members page.
- **Switch Member:** after confirmation, clears the active member and returns to member selection. Expenses and balances are unchanged.
- **Clear Expenses:** after a confirmation marked as destructive, removes every expense. Members and the active member are kept, so you stay on the current page and every balance becomes zero.
- **Reset App State:** after a confirmation marked as destructive, restores the demo members and expenses and returns to member selection.
- **Dark theme / Light theme:** toggles the color theme.

The menu is built with the CDK menu, so it behaves like a standard menu: the arrow keys, Home and End move between items, typing a letter jumps to an item, and Enter or Space activates one. Choosing an item, Escape or Tab closes it and returns focus to the menu button; clicking outside also closes it. Items that ask for confirmation open the dialog only after the menu has closed, so the dialog returns focus to the menu button too.

### Theme

`ThemeService` holds the theme as a signal and writes it to `<html data-theme="…">` and to Local Storage (`squad-share-theme`). With nothing stored, the system's `prefers-color-scheme` setting decides. A small inline script in `src/index.html` applies the same choice before the first paint, so the page does not flash the wrong theme. Tailwind's `dark:` variant follows `data-theme` rather than the operating-system setting.

### Accessibility

The app aims to work from the keyboard and with a screen reader:

- **Page titles:** every route sets its own browser title, such as "Expenses · SquadShare".
- **Focus after navigation:** after moving to another page, focus goes to the new page's heading, so screen readers announce it. The first page of a visit is left alone, so reading starts at the top.
- **Focus after a delete:** after deleting an expense or removing a member from a list, focus moves to the page heading instead of being lost with the removed row.
- **Confirmations:** after an add, delete or removal on the expenses and members pages, a toast at the bottom of the screen confirms it, for example "Emma removed from the group.". It floats over the page without moving the content, fades and slides in, and fades out after three seconds (it only fades when the system asks for reduced motion). It is a `role="status"` region, so screen readers announce it. The `statusNotice()` helper handles the timing, and `<app-status-toast>` shows it.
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
- renaming members: only the active member can rename themselves, keeping their own name is allowed, and empty, blank or taken names are rejected;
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
- choosing, toggling and saving the theme, and ignoring invalid stored values;
- the confirmation dialog resolving only on Confirm, and not on Cancel, Escape or a backdrop click, and being named and described by its title and message; and
- the status notice hiding after its duration, then clearing once faded, and restarting for a new message.

### UI components

- member selection: listing members, disabling Continue until a choice is made, and showing a refused selection's error;
- the header menu: its menu items and links, closing before a confirmation opens, confirming before switching member or resetting the demo data, and doing nothing on cancel;
- focus moving to the new page's heading after navigation, but not on the first page of a visit;
- the overview cards: recent expenses (newest first, at most five), balance labels and highlighting, settlement propositions without actions, and their empty states;
- the expense history: ordering, creator display, delete confirmation, the confirmation toast and focus after a delete, store errors and the empty state;
- the expense details page: title, date, amount, payer and creator, each participant's share (including leftover cents and a payer outside the split), Delete only for the payer or creator, deleting after confirmation, and an unknown expense;
- the expense form: conversion to cents, defaults, validation messages, focus on the first problem, the error summary, labels and ARIA attributes, and closing without emitting;
- the members page: balances, links to the details pages, which members can be removed and why, removal with confirmation (including removing yourself), the confirmation toast and focus after a removal, adding through the modal, and store errors;
- the member form: trimming, the name rules, focus on a failed submit, labels and ARIA attributes, and closing without emitting; and
- the member details page: balance, expenses with role labels, the read-only name for other members, saving, validating and cancelling your own name, removal only without expense history (confirming, cancelling, removing yourself and store errors), and an unknown member.
