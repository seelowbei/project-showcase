---
title: "Privacy policy — Expenses Tracker"
description: "Privacy policy for Expenses Tracker by cellow.space."
url: "https://cellow.space/expenses/privacy/"
---

[← Expenses Tracker](https://cellow.space/expenses/)

# Privacy policy

**Effective 30 December 2026**

## 1. Who this policy covers

Expenses Tracker is a free hobby project operated by [@seelowbei](https://github.com/seelowbei), an individual in Singapore (“the operator”). The beta is for individuals aged 18 or over. This policy explains how the operator handles personal data, with the aim of meeting the Singapore Personal Data Protection Act 2012 (PDPA) to the extent that it applies.

## 2. Data protection contact

The operator is responsible for data protection questions, requests and complaints: [cellowspaceadmin@gmail.com](mailto:cellowspaceadmin@gmail.com).

Do not send personal data through [GitHub Issues](https://github.com/seelowbei/expenses-tracker/issues). Issues are public.

## 3. Personal data collected

- **Google account:** account identifier, verified email address, and name when supplied. The app does not store your profile picture.
- **Google authorisation:** a refresh token, encrypted by the app before it is stored.
- **Receipts:** file type, size, a fingerprint used to detect duplicates, the Drive file’s identifier and link, processing status and errors, and what the AI read. Receipt files are stored in your Google Drive, not in the app’s database, but pass through the app when uploaded, read or viewed.
- **Expense records:** merchant, date, time, amounts, currency, tax, category, payment method, line items, notes and your edits, and the format-rule contributions recorded from your corrections (section 7). These can reveal sensitive details, such as where and when you shop, or health purchases.
- **Manual and recurring expenses:** expenses you enter yourself, and recurring expenses you set up: merchant, amount, currency, category, payment method, notes, how often it repeats, and its start, end and next due dates. The app adds an entry to your ledger on each due date.
- **Account and usage:** Drive folder identifier and connection status, default currency, account creation time, the time you last signed in and agreed to this policy and the terms, categories you create, sign-in session records, counts of review flags you found unnecessary for each kind of receipt (section 7), and records of uploads, retries and AI calls.
- **Technical data:** the hosting provider processes request details such as your IP address and the address requested.

## 4. Purposes and consent

Personal data is collected, used and disclosed only to:

- sign you in and keep your account working;
- save receipts to your Drive, read them with AI, record the expenses you enter or schedule, and show your expense records;
- improve extraction for all users with format rules learned from corrections (section 7);
- enforce usage limits, prevent abuse, and keep the app secure and working;
- answer your requests; and
- meet legal obligations, or establish or defend legal claims.

You give consent for these purposes when you choose to sign in after being shown this policy. The app does not sell personal data, use it for advertising or marketing, or use your receipts to train AI models.

## 5. Other people’s data

A receipt can name other people. Upload it only if you are entitled to do so, and cover or remove details the app does not need. Do not upload NRIC or passport numbers, full payment card numbers, or medical documents.

## 6. Google user data

The app requests basic sign-in details and the `drive.file` permission. That permission covers files the app creates or that you share with it, not the rest of your Drive. The app creates a receipts folder, saves your receipts there, and reads them back. It does not edit or delete the original files.

The use and transfer of information received from Google APIs adheres to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including its Limited Use requirements. Your Google user data will not be used in a new way unless you are told and agree first.

## 7. AI processing

Receipt images and PDF files are sent to Cloudflare Workers AI. A PDF is first converted to text there. Your category identifiers and default currency are sent too, and if the first answer is unusable, one more request also includes that answer. [Cloudflare states](https://developers.cloudflare.com/workers-ai/platform/data-usage/) that it does not use this content to train AI models and, for standard requests, keeps it only as long as needed to provide the service, subject to the exceptions it documents. The operator relies on those statements and cannot independently verify them. No automated decision is made about you beyond extracting and categorising expenses, and you can correct the results.

When you first save a reviewed entry the AI extracted, the app compares your values with what the AI read. A recurring kind of correction, such as which printed amount is the total, is recorded against a format rule for that kind of receipt: a normalised merchant name, the file type, the currency, the kind of fix and a short normalised label or currency code. Whether you kept or changed a fix a rule made is recorded too. Format rules are shared, so your corrections improve extraction for all users: once enough users make the same correction, or the operator approves the rule, it fixes that value on other users’ receipts of the same format, using amounts read from their own receipt, and sends those receipts to review. Your own repeated corrections also apply to your later receipts. A rule never holds your amounts, dates or other receipt text, and users cannot see rules or who contributed to them.

The app also counts, for you alone, how often a review flag on a kind of receipt turned out to be unnecessary because you kept the AI’s total, date and currency. After 3 such reviews in a row, that flag is no longer raised on your receipts of that kind. Correcting one of those values resets the count.

## 8. Who receives data

- **Google**, for sign-in and for receipt files in your Drive.
- **Cloudflare**, for hosting, database, queue, AI processing and logs.
- **The operator**, who administers the app and can technically reach its database and logs. The operator does not read your receipts or expense records unless you agree to it for specific data, it is needed for security or to investigate a fault or abuse, or the law requires it.
- **Authorities, courts or advisers**, only where the law requires or permits it.

The app is designed so that other users cannot see your expense records.

## 9. Transfers outside Singapore

Google and Cloudflare operate worldwide, so your data may be stored or processed outside Singapore. It is handled there under their own security measures, privacy commitments and terms. Those terms may not refer to the PDPA, and the law in some places may protect personal data less than the PDPA does. By agreeing to this policy you consent to these transfers for the purposes above. If you do not agree, do not use the app.

## 10. Retention and deletion

- **Account and expense records** are kept until you delete your account. There is no automatic expiry. The operator may delete data that is no longer needed for the purposes above, and may give notice first.
- **Deleting an entry** removes that entry. The receipt’s processing record, including what the AI read, your format-rule contributions and usage records remain until you delete your account.
- **Deleting your account** (account menu, Delete account) removes your profile, sign-ins, receipt records, ledger, recurring expenses, categories, format-rule contributions, review-flag counts and usage records from the live database, and any format rule only you contributed to, and asks Google to revoke the app’s access.
- **Receipt files** stay in your Google Drive until you delete them.
- **Recovery history:** deleted records can remain recoverable for up to 30 days through [Cloudflare D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/).
- **Same-day sign-up block:** a keyed hash of your Google account identifier is kept after deletion to enforce daily limits. It blocks signing up again until midnight Singapore time and is removed by a later daily clean-up, or remains longer if that clean-up fails.
- **Blocked accounts:** the email address is kept in the app’s database while the block is needed, even after the account is deleted.
- **Queued messages and logs:** queue messages hold identifiers for up to 24 hours in each of two queues. Logs are kept for a limited period set by Cloudflare.

Data may be kept longer where needed for a legal obligation, a legal claim, or an unresolved security incident.

## 11. Your choices and rights

- **Access:** ask what personal data is held about you and how it was used or disclosed in the past year.
- **Correction:** edit entries in the app, or ask for other errors to be corrected.
- **Withdrawal of consent:** delete your account, or write to the contact above with reasonable notice. The app cannot work without this data, so withdrawal ends your use of it. Removing access in your [Google Account](https://myaccount.google.com/connections) does not delete app records.

Requests go to the [data protection contact](https://cellow.space/expenses/privacy/#contact). The operator may need to verify your identity, and will respond as soon as reasonably possible. If an access or correction request cannot be answered within 30 days, you will be told by then when to expect a response. Some requests may be refused where the law requires or allows it.

## 12. Security and data breaches

The app uses HTTPS, encrypted refresh tokens, hashed session tokens, and checks that limit each signed-in request to its own account. Ledger contents are not separately encrypted by the app. No system is completely secure.

A suspected data breach will be assessed without undue delay. Where the PDPA requires it, the operator will notify the Personal Data Protection Commission within 3 calendar days of assessing the breach as notifiable, and affected individuals as soon as practicable.

## 13. Cookies and this website

The app sets two cookies needed for sign-in: `__Host-session` (up to 30 days, renewed with use) and `__Host-oauth_state` (10 minutes). Cloudflare may set security cookies. This information website has no analytics scripts, tracking cookies or signup forms. Its hosting provider processes ordinary web request data.

## 14. Status of this policy

This policy explains how personal data is handled. To the fullest extent permitted by law, it creates no contractual promise, and the [limitation of liability](https://cellow.space/expenses/terms/#liability) in the terms of use applies to it. Your rights under the PDPA are not affected.

## 15. Complaints and changes

Please raise concerns with the contact above first. You may also complain to the [Personal Data Protection Commission](https://www.pdpc.gov.sg/). The effective date is shown at the top of this page. Material changes will be brought to users’ attention, and consent sought where required, before they apply.
