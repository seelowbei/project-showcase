---
title: "Privacy policy — Simple POS"
description: "Privacy policy for Simple POS by cellow.space."
url: "https://cellow.space/pos/privacy/"
---

[← Simple POS](https://cellow.space/pos/)

# Privacy policy

**Effective 30 December 2026**

## 1. Who this policy covers

Simple POS is a free hobby project operated by [@seelowbei](https://github.com/seelowbei), an individual in Singapore (“the operator”). It runs at pos.cellow.space. This policy covers shop owners who sign in, people who try the demo shop, and customers who open or email an invoice. Accounts are for individuals aged 18 or over. This policy explains how the operator handles personal data, with the aim of meeting the Singapore Personal Data Protection Act 2012 (PDPA) to the extent that it applies.

## 2. Data protection contact

The operator is responsible for data protection questions, requests and complaints: [cellowspaceadmin@gmail.com](mailto:cellowspaceadmin@gmail.com).

Do not send personal data through [GitHub Issues](https://github.com/seelowbei/simple-pos/issues). Issues are public.

## 3. Personal data collected

- **Account:** your Google email address and Google account identifier, when your shop was created, and when you last signed in and so agreed to the terms of use and this policy. The app does not ask Google for your name or profile picture.
- **Sessions:** a hashed session token and its expiry time.
- **Shop details:** shop name, and, if you add them, address, GST number and rate, and the largest discount allowed. A new shop is named after your email address until you change it.
- **PayNow details:** if you add them, your mobile number or UEN and a display name.
- **Items and promo codes:** names, prices, product codes, photos and code limits. The app’s photo tool redraws each photo before upload, which removes its location and camera details.
- **Sales:** orders, amounts, discounts, payment method, cash received, payment status, invoices, and refunds with the reason you type.
- **Customer email addresses:** an address entered to email an invoice is used to send it and is not saved in the app’s database. The app does not ask for customers’ names, phone numbers or bank details.
- **Technical data:** when someone opens the demo shop, their IP address is used to apply a daily limit and is held only as a keyed hash. The app’s own log messages leave out IP addresses, email addresses and invoice links. The hosting provider processes request details such as your IP address and the address requested.

## 4. Purposes and consent

Personal data is collected, used and disclosed only to:

- run your shop: sign you in, record sales, make PayNow QR codes and reports, and issue and send invoices;
- send one welcome email when your account is created;
- enforce limits, prevent abuse, and keep the app secure and working;
- answer your requests; and
- meet legal obligations, or establish or defend legal claims.

You give consent for these purposes when you continue with Google after being shown this policy, or when you enter an address to email an invoice. The app does not sell personal data, use it for advertising, or send marketing emails.

## 5. If you are a shop’s customer

The shop decides what to sell you, what its invoice says and what it records about the sale. For that data, the operator acts for the shop, so please ask the shop first. An invoice shows the shop’s details, the items, amounts, payment method and any refunds, but not your name.

Anyone who has an invoice’s link can open it and email a copy, up to 3 times in total. Treat the link as private. It works until the shop deletes its account. Demo shop links stop working when the demo is reset, normally each night.

## 6. If you own a shop

You are responsible for the personal data you put in the app, including in item names, photos and refund reasons, and for having your customers’ consent where the PDPA requires it. Keep customers’ personal details out of these fields. Your shop name, address and GST number appear on every invoice, and your PayNow number is contained in your own PayNow QR, so customers can see them.

## 7. The demo shop

The demo shop is shared. Items, promo codes, orders and refund reasons that you enter can be seen by every other visitor until it resets, normally at 4:00 am Singapore time each day. Do not enter personal data there. The demo does not ask for an email address and cannot send email.

## 8. Google login

Google login requests only your account identifier and email address. The app uses them to sign you in, and to send the welcome email. It does not access any other Google data and does not keep Google access tokens. The use and transfer of information received from Google APIs adheres to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including its Limited Use requirements.

## 9. Who receives data

- **Cloudflare**, which hosts the app, its database, photos and backups.
- **Google**, for Google login.
- **Stripe**, only for Stripe PayNow in the demo shop. The app sends the amount and internal order references, not item names or customer details. Stripe runs in test mode, so these are not real payments. Nothing from your own shop is sent to Stripe.
- **Mailjet**, which delivers invoice and welcome emails, with open and click tracking turned off. It receives the recipient’s address and the content of the email.
- **The operator**, who administers the app and can technically reach its database, photos, backups and logs. The operator does not look at your shop’s data unless it is needed to run the app, for security, to investigate a fault or abuse, or because the law requires it.
- **Authorities, courts or advisers**, only where the law requires or permits it.

When a customer pays your own PayNow QR, the banks handle the payment. The app receives nothing from them.

## 10. Transfers outside Singapore

The app asks Cloudflare to keep its database in the Asia-Pacific region, which is not limited to Singapore. Cloudflare stores photos and handles requests on its worldwide network, and Google, Stripe and Mailjet operate worldwide, so your data may be stored or processed outside Singapore. It is handled there under their own security measures, privacy commitments and terms. Those terms may not refer to the PDPA, and the law in some places may protect personal data less than the PDPA does. By agreeing to this policy you consent to these transfers for the purposes above. If you do not agree, do not use the app.

## 11. Retention and deletion

- **Your shop’s data** is kept until you delete your account. Orders, invoices and refunds cannot be deleted one by one. Removing an item or promo code hides it or turns it off, but its record stays, because past orders refer to it. The operator may delete data that is no longer needed for the purposes above, and may give notice first.
- **Photos** are deleted when you remove or replace them. If that fails, an unused copy can remain in storage.
- **Deleting your account** (Settings, Account, Delete account) removes your email address, Google account identifier, shop details, PayNow details, items, photos, promo codes, orders, refunds, invoices and sessions from the app at once. Invoice links that customers have stop working. A count of that day’s photo uploads, which holds an internal shop identifier, is deleted within about a day.
- **Sessions** end 14 days after you sign in, or 24 hours for the demo shop. Their records are deleted nightly after that.
- **Hashed IP addresses** from the demo shop are deleted the night after the day they were recorded.
- **Backups:** the database can be restored to any point in the last 30 days, so deleted data can remain in backups for up to 30 days.
- **Emails, demo shop test payments and hosting logs** are kept by Mailjet, Stripe and Cloudflare for periods that they set.

Data may be kept longer where needed for a legal obligation, a legal claim, an abuse investigation, or an unresolved security incident.

If your business must keep records, for example for tax, save your own copies before you delete your account. The operator keeps none for you.

## 12. Your choices and rights

- **Access:** ask what personal data is held about you and how it was used or disclosed in the past year.
- **Correction:** edit your shop, PayNow details and items in the app, or ask for other errors to be corrected. Paid orders and invoices keep the details used at the time of sale.
- **Withdrawal of consent:** delete your account, or write to the contact above with reasonable notice. The app cannot run your shop without this data, so withdrawal ends your use of an account.

Requests go to the [data protection contact](https://cellow.space/pos/privacy/#contact). The operator may need to verify your identity, and will respond as soon as reasonably possible. If an access or correction request cannot be answered within 30 days, you will be told by then when to expect a response. Some requests may be refused where the law requires or allows it. Because invoices hold no customer names or addresses, the operator usually cannot find a particular customer’s purchases.

## 13. Security and data breaches

The app uses HTTPS, hashed session tokens, cookies that scripts cannot read, long random invoice links, and checks that limit each signed-in request to its own shop. No system is completely secure.

A suspected data breach will be assessed without undue delay. Where the PDPA requires it, the operator will notify the Personal Data Protection Commission within 3 calendar days of assessing the breach as notifiable, and affected individuals as soon as practicable. Where the affected data is handled for a shop, the operator will tell the shop without undue delay.

## 14. Cookies and this website

The app sets two cookies, both needed for signing in: `__Host-session` (14 days, or 24 hours for the demo shop) and `__Host-google_login` (10 minutes, only while you sign in with Google). The current sale is kept in your browser tab until you finish it, sign out or close the tab. Opening an invoice sets no cookies. The app has no analytics or advertising. Google may set its own cookies on its login page, and so may Stripe on the test page that a demo shop Stripe QR opens.

This information website has no analytics scripts, tracking cookies or signup forms. Its hosting provider processes ordinary web request data.

## 15. Status of this policy

This policy explains how personal data is handled. To the fullest extent permitted by law, it creates no contractual promise, and the [limitation of liability](https://cellow.space/pos/terms/#liability) in the terms of use applies to it. Your rights under the PDPA are not affected.

## 16. Complaints and changes

Please raise concerns with the contact above first. You may also complain to the [Personal Data Protection Commission](https://www.pdpc.gov.sg/). The effective date is shown at the top of this page. Material changes will be brought to users’ attention, and consent sought where required, before they apply.
