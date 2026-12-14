# HAP Authority Profiles

Authorization templates for the [Human Agency Protocol](https://humanagencyprotocol.org). Each profile defines what an AI agent is allowed to do within a specific domain — the bounds a person sets. The Gatekeeper checks each call against them; the Authority Server enforces the cumulative ones (per day, week, month).

---

## What Profiles Define

A profile is a complete authorization schema. It specifies:

- **Action types** — the consequential acts the profile covers (e.g., `charge`, `manage`); each one needs a limit (see below)
- **Bounds schema** — the limits a human commits to (e.g., max amount, daily caps, on/off switches)
- **Scope schema** — local constraints that partition the action space (e.g., allowed recipients, currency)
- **Execution context** — the values each call declares; the Gatekeeper checks them, and the Authority Server adds the running totals for cumulative limits
- **Lifetime** — a default and a maximum lifetime for a mandate (`ttl`, in seconds)
- **Required gates** — what a person settles before signing: the bounds, the intent, the commitment mode and the Mandate Owner

Profiles are referenced by ID (e.g., `charge@0.7`) and are immutable once published. Each profile has its own version line; older versions stay in the folder.

---

## Profiles

The newest version of each profile on `main`. The JSON file is the source of truth; the tables below summarise it.

| Profile | Newest | Name | Governs |
|---------|--------|------|---------|
| [`calendar`](calendar/) | 0.7 | Calendar | Reading, drafting and booking calendar events |
| [`charge`](charge/) | 0.7 | Payments | Payment links and payments, payment customers |
| [`customers`](customers/) | 0.12 | Customers | CRM: contacts, activities, deals, tasks |
| [`delegation`](delegation/) | 0.6 | Setup | The agent proposing its own brief and new mandates |
| [`deploy`](deploy/) | 0.12 | Deployments | Making an already-built version live |
| [`email`](email/) | 0.12 | Email | Reading and sending email |
| [`files`](files/) | 0.1 | Files | Saving files on this computer and looking them up |
| [`invoicing`](invoicing/) | 0.1 | Invoicing | Issuing invoices and credit notes |
| [`master-data`](master-data/) | 0.1 | Master data | Customer records and catalogue items |
| [`publish`](publish/) | 0.10 | Publishing | Posting public content |
| [`purchase`](purchase/) | 0.8 | Purchasing | Spending company money |
| [`records`](records/) | 0.6 | Records | Personal structured data |
| [`reporting`](reporting/) | 0.4 | Reports | Reading the gateway's evidence and writing one report |
| [`sales`](sales/) | 0.4 | Sales | Quote-to-order in an ERP |

A **switch** is an on/off bound (e.g., `unlimited` / `none`). A **per-transaction** bound limits one call. A **cumulative** bound limits a running total over a window; the Authority Server enforces it.

---

### calendar@0.7 — Calendar

Governs calendar access: reading, drafting, and booking events. Action types: `booking`, `delete`.

| Bound | Type | Purpose |
|-------|------|---------|
| `booking_daily_max` | cumulative, daily count | New events booked per day |
| `delete_daily_max` | cumulative, daily count | Events deleted per day (default 0) |
| `booking_duration_max` | per-transaction | Max event duration (minutes) |
| `lookahead_days_max` | per-transaction | Max days into the future |

| Scope | Type | Purpose |
|-------|------|---------|
| `allowed_calendars` | subset | Permitted calendar names |
| `allowed_attendees` | subset | Permitted attendee emails |
| `allowed_domains` | subset | Permitted attendee domains |

---

### charge@0.7 — Payments

Governs collecting money from customers through a payment provider: payment links and payments, seeing whether money came in, and managing payment customers. Invoices and credit notes are `invoicing`; refunds, subscriptions and outgoing money are not covered. Action types: `charge`, `manage`.

| Bound | Type | Purpose |
|-------|------|---------|
| `read_access` | switch: unlimited, none | Look up payments, payment links, payment customers and balances |
| `amount_max` | per-transaction | Max amount of one payment or payment link; a call without an amount is refused |
| `amount_daily_max` | cumulative, daily sum | Amount collected per day |
| `amount_monthly_max` | cumulative, monthly sum | Amount collected per month |
| `charge_daily_max` | cumulative, daily count | Payments and payment links per day |
| `manage_daily_max` | cumulative, daily count | Payment customers created or changed per day |

| Scope | Type | Purpose |
|-------|------|---------|
| `currency` | enum | EUR, CHF, USD, GBP |

---

### customers@0.12 — Customers

Governs CRM operations: contacts, activities, deals, tasks. Action types: `write`, `delete`, `setup`.

| Bound | Type | Purpose |
|-------|------|---------|
| `read_access` | switch: unlimited, none | Browse contacts, timelines, pipeline and tasks |
| `export_access` | switch: allowed, none | Export the entire CRM in one call (default none) |
| `write_daily_max` | cumulative, daily count | Creates and updates per day |
| `delete_daily_max` | cumulative, daily count | Deletes per day (default 0) |
| `setup_daily_max` | cumulative, daily count | Test-data loads per day, simulation only (default 0) |

| Scope | Type | Purpose |
|-------|------|---------|
| `contact_type` | subset | customer, lead, partner, vendor; restricts writes, not reads |

---

### delegation@0.6 — Setup

Lets an agent propose changes to its own setup: the agent brief and new mandates. Every proposal waits for a person's approval. Also lets the agent read the setup guides. Commitment mode: review only. Action types: `brief`, `mandate`.

| Bound | Type | Purpose |
|-------|------|---------|
| `read_access` | switch: unlimited, none | Read the setup guides |
| `brief_daily_max` | cumulative, daily count | Brief proposals per day (default 5) |
| `mandate_daily_max` | cumulative, daily count | Mandate proposals per day (default 30) |

| Scope | Type | Purpose |
|-------|------|---------|
| `allowed_profiles` | subset | Profiles the agent may propose mandates for |
| `allowed_modes` | subset | review, automatic |

---

### deploy@0.12 — Deployments

Authority to make an already-built version live (a release of an existing artifact, not a build). Host-agnostic: the connector manifest names the artifact identifier. Action type: `release`.

| Bound | Type | Purpose |
|-------|------|---------|
| `release_daily_max` | cumulative, daily count | Times per day something may go live |
| `rollback_allowed` | switch: yes, no | Put a previous version back live; declared but not enforced yet |

| Scope | Type | Purpose |
|-------|------|---------|
| `allowed_repos` | subset | Repositories the agent may deploy from |
| `allowed_environments` | subset | Deployment targets |
| `allowed_workflows` | subset | Named pipelines the agent may run |
| `allowed_branches` | subset | Branches a deployable commit may come from (optional) |

---

### email@0.12 — Email

Governs reading and sending email. Action types: `send`, `delete`, `setup`. The content binding covers `to`, `cc`, `subject`, `body` and `attachments` of a sent message.

| Bound | Type | Purpose |
|-------|------|---------|
| `read_access` | switch: unlimited, none | List and read messages |
| `recipient_max` | per-transaction | Max recipients per email |
| `send_daily_max` | cumulative, daily count | Emails sent or drafted per day (required, default 20, from 0.12) |
| `send_weekly_max` | cumulative, weekly count | Emails sent or drafted in the last 7 days (from 0.11) |
| `read_max_age_days` | per-transaction | Max email age for search; checked locally by the Gatekeeper |
| `setup_daily_max` | cumulative, daily count | Test-data loads per day, simulation only (default 0) |

| Scope | Type | Purpose |
|-------|------|---------|
| `allowed_recipients` | subset | Permitted email addresses |
| `allowed_domains` | subset | Permitted recipient domains |
| `allowed_attachment_sources` | subset | Document sources a message may attach, as `connector:kind`; empty = no attachments |

---

### files@0.1 — Files

Governs saving files into the Files connector on this computer and looking them up. Saving keeps an unchangeable copy; nothing leaves the computer. Sending a saved file is governed by `email`. Action type: `save`.

| Bound | Type | Purpose |
|-------|------|---------|
| `read_access` | switch: unlimited, none | List the saved files |
| `save_daily_max` | cumulative, daily count | Files saved per day |

---

### invoicing@0.1 — Invoicing

Governs issuing invoices and credit notes in an ERP. An issued invoice is never changed or deleted; a correction is a credit note. No payments, reminders or master data. Action types: `invoice`, `credit`.

| Bound | Type | Purpose |
|-------|------|---------|
| `read_access` | switch: unlimited, none | Look up invoices, credit notes, and the orders and customers behind them |
| `invoice_net_max` | per-transaction | Max net total of one invoice |
| `credit_net_max` | per-transaction | Max net total of one credit note |
| `invoice_net_monthly_max` | cumulative, monthly sum | Net invoiced per month |
| `credit_net_monthly_max` | cumulative, monthly sum | Net credited per month |
| `invoice_daily_max` | cumulative, daily count | Invoices per day |
| `credit_daily_max` | cumulative, daily count | Credit notes per day |

| Scope | Type | Purpose |
|-------|------|---------|
| `currency` | enum | EUR, CHF, USD, GBP |

---

### master-data@0.1 — Master data

Governs the customer records and the catalogue that quotes and invoices are built from. A change to a customer's tax data, a customer's payment data, or an item's price or VAT rate is each its own decision. Commitment mode: review only. Action types: `customer_create`, `customer_update`, `customer_tax`, `customer_payment`, `item_create`, `item_update`, `item_price`.

| Bound | Type | Purpose |
|-------|------|---------|
| `read_access` | switch: unlimited, none | Look up customers and catalogue items |
| `customer_create_daily_max` | cumulative, daily count | New customers per day |
| `customer_update_daily_max` | cumulative, daily count | Customer contact-data changes per day |
| `customer_tax_daily_max` | cumulative, daily count | Customer tax-data changes per day (name, address, country, VAT ID) |
| `customer_payment_daily_max` | cumulative, daily count | Customer payment-data changes per day (bank account, terms, credit limit) |
| `item_create_daily_max` | cumulative, daily count | New catalogue items per day |
| `item_update_daily_max` | cumulative, daily count | Item changes other than price and VAT rate per day |
| `item_price_daily_max` | cumulative, daily count | Price or VAT-rate changes per day |
| `list_price_max` | per-transaction | Max net list price when an item is created or repriced |
| `credit_limit_max` | per-transaction | Max credit limit set in one payment-data change |

---

### publish@0.10 — Publishing

Governs posting public content. Action types: `post`, `delete`. The content binding covers the post's text, image, article link and their descriptions.

| Bound | Type | Purpose |
|-------|------|---------|
| `post_daily_max` | cumulative, daily count | Posts per day |
| `post_weekly_max` | cumulative, weekly count | Posts in the last 7 days (from 0.9) |
| `post_monthly_max` | cumulative, monthly count | Posts per month |
| `delete_daily_max` | cumulative, daily count | Posts deleted per day (default 0, from 0.10) |

| Scope | Type | Purpose |
|-------|------|---------|
| `allowed_platforms` | subset | linkedin |
| `content_type` | subset | text, image, article |
| `audience` | subset | public, connections |

---

### purchase@0.8 — Purchasing

Governs spending company money: subscriptions, supplies, services, advertising. Action type: `purchase`.

| Bound | Type | Purpose |
|-------|------|---------|
| `spend_max` | per-transaction | Max spend per transaction |
| `spend_daily_max` | cumulative, daily sum | Spend per day |
| `spend_monthly_max` | cumulative, monthly sum | Spend per month |
| `transaction_count_daily_max` | cumulative, daily count | Purchases per day |

| Scope | Type | Purpose |
|-------|------|---------|
| `currency` | enum | USD, EUR, GBP, CHF, JPY, CAD, AUD |
| `category` | enum | subscription, supply, service, advertising |
| `allowed_vendors` | subset | Approved vendor names |

---

### records@0.6 — Records

Governs accessing and managing personal structured data. Action types: `write`, `delete`, `archive`. No scope.

| Bound | Type | Purpose |
|-------|------|---------|
| `read_access` | switch: unlimited, none | List, view and search records |
| `write_daily_max` | cumulative, daily count | New records per day |
| `delete_access` | switch: allowed, none | Permanently delete records (default none) |
| `archive_access` | switch: allowed, none | Archive records (default none) |

---

### reporting@0.4 — Reports

Lets an agent read the evidence a gateway holds (tickets, approvals, mandates, records in the connected systems) and write one report stored on that machine. Changes no system. Action type: `report`.

| Bound | Type | Purpose |
|-------|------|---------|
| `read_access` | switch: unlimited, none | Read the evidence for a report |
| `read_max_age_days` | per-transaction | How far back the agent may read (default 30, at most 366 days); checked locally by the gateway |
| `report_daily_max` | cumulative, daily count | Report writes per day |

---

### sales@0.4 — Sales

Governs quote-to-order in an ERP: draft quotes, send quotes to customers (a binding offer), convert quotes to orders (reserves stock, commits a delivery date). No invoicing, delivery, payments or master data. Reference connector: `@humanagencyp/erp-mcp`, which re-derives the declared value and discount from the document and refuses a mismatch. Action types: `quote`, `send`, `order`, `setup`.

| Bound | Type | Purpose |
|-------|------|---------|
| `read_access` | switch: unlimited, none | Look up items, stock, prices, customers, quotes, orders |
| `value_max` | per-transaction | Maximum net value of one quote or order |
| `discount_max` | per-transaction | Maximum discount against list price (percent) |
| `order_value_daily_max` | cumulative, daily sum | Daily order value cap (orders only) |
| `quote_daily_max` | cumulative, daily count | Draft quotes per day |
| `send_daily_max` | cumulative, daily count | Quotes sent per day |
| `order_daily_max` | cumulative, daily count | Orders per day |
| `setup_daily_max` | cumulative, daily count | Test-data loads per day, simulation only (default 0) |

| Scope | Type | Purpose |
|-------|------|---------|
| `currency` | enum | EUR, CHF, USD, GBP |

---

## How Profiles Work

A person picks a profile, sets the bounds and answers the questions, and signs a **mandate**. On every call the Gatekeeper checks the call against the bounds; for a consequential action it asks the Authority Server for a ticket, and the Authority Server checks the cumulative limits before signing it:

```
Mandate sets               Call declares                 Checked by
amount_max: 80 EUR    ->   amount: 5 EUR            ->   Gatekeeper: 5 <= 80
currency: [EUR]            currency: "EUR"               Gatekeeper: allowed
amount_daily_max: 500      amount: 5 EUR                 Authority Server: 423 so far + 5 <= 500, ticket signed
```

If any bound is exceeded, nothing runs.

Before a mandate is signed, every profile requires the same four things: the bounds, the intent, the commitment mode, and an identifiable Mandate Owner, the person who grants it.

---

## Every Action Type Needs a Limit

Each action type in `actionTypes` must be limited by at least one of these:

- a cumulative bound whose `appliesTo` lists it;
- a per-transaction bound whose `requiredFor` lists it;
- an on/off switch (enum bound) named `<actionType>_…` or listing it in `appliesTo`, which the connector's manifest declares on its tool.

If nothing limits an action type, the Authority Server refuses every ticket for it and the gateway refuses the call. A per-transaction bound without `requiredFor` does not count: a call without the value would pass unchecked. The gateway also needs the mandate to set the bound, so mark at least one such bound `required`.

---

## Community Profiles

Anyone can write a profile and propose it to this repository. Published profiles are immutable and versioned; whether to trust one is decided locally.

---

See [humanagencyprotocol.org](https://humanagencyprotocol.org) for the full protocol specification.
