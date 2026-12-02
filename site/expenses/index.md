---
title: "Expenses Tracker by cellow.space"
description: "Upload receipts, extract expense details with AI, and review your ledger. Now in public beta."
url: "https://cellow.space/expenses/"
---

Public beta

# Expenses Tracker

A free hobby project by cellow.space

Receipts in. Clarity out. Upload a receipt, extract the details, and review your expenses in one place.

Limited places · 5 receipts per user daily

Each user’s daily allowance resets at midnight Singapore time (UTC+8).

[Join the beta](https://expenses.cellow.space/) · [Already joined? Sign in](https://expenses.cellow.space/)

The beta is for people aged 18 or over. Read the [privacy policy](https://cellow.space/expenses/privacy/) and [terms of use](https://cellow.space/expenses/terms/) before you join. [How it works](https://cellow.space/expenses/#how-it-works) · [View source](https://github.com/seelowbei/expenses-tracker)

![Expenses Tracker on a phone: an area to add receipts, a recent receipt marked Done, an SGD total split by category, and grocery entries in the ledger.](https://cellow.space/assets/expenses-preview.svg)

## A simpler receipt routine

01 / UPLOAD

### Start with a receipt.

Sign in with Google and upload a receipt image or a supported PDF. Your receipt is saved in the Expense Receipts folder in your Google Drive.

02 / EXTRACT

### Let AI do the typing.

Cloudflare Workers AI extracts details such as the merchant, date, currency, and amount, then the app creates a ledger entry.

03 / REVIEW

### Keep the final say.

Browse your ledger, correct entries, and check receipts flagged for review. AI can make mistakes, so verify details before relying on them.

Your data, explained

## A clear path from receipt to record.

**Your own ledger.** The app is designed so that each user sees only their own expenses.

**Google Drive** stores your receipt files. The app requests access to files it creates or that you explicitly share with it—not unrestricted access to your entire Drive.

**Cloudflare** processes receipt content with Workers AI and stores your extracted details and expense records in the app’s database. Receipt content is sent to Cloudflare for processing.

[Read the privacy policy](https://cellow.space/expenses/privacy/) · [Read the terms of use](https://cellow.space/expenses/terms/) · [Get support](https://cellow.space/expenses/support/)

## A few things to know.

### Who is the beta for?

The public beta is open to a limited number of people aged 18 or over, with an allowance of 5 receipts per user each day. The allowance resets at midnight Singapore time (UTC+8). [Join the beta](https://expenses.cellow.space/).

### Why does it need Google access?

Google sign-in identifies your account. The Drive permission lets the app create and access receipt files associated with the app. It does not request the broad permission to read every file in your Drive.

### Does deleting an entry delete the original receipt?

No. Deleting a ledger entry leaves the original receipt in your Google Drive. You can manage or delete the receipt directly in Drive. See the [support page](https://cellow.space/expenses/support/) for information about account deletion.

### Are the AI results always correct?

No. Review extracted amounts, dates, and categories against the original receipt. Some PDFs may not contain extractable text, and processing can be delayed by service limits.
