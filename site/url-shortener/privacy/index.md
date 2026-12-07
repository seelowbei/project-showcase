---
title: "Privacy policy — URL Shortener"
description: "Privacy policy for URL Shortener by cellow.space."
url: "https://cellow.space/url-shortener/privacy/"
---

[← URL Shortener](https://cellow.space/url-shortener/)

# Privacy policy

**Effective 7 December 2026**

## 1. Who this policy covers

URL Shortener is a free hobby project operated by [@seelowbei](https://github.com/seelowbei), an individual in Singapore (“the operator”). It runs the dashboard at console.cellow.space and the short links at go.cellow.space. This policy covers people with an account, people who create links without one, and people who follow a short link. Accounts are for individuals aged 18 or over. This policy explains how the operator handles personal data, with the aim of meeting the Singapore Personal Data Protection Act 2012 (PDPA) to the extent that it applies.

## 2. Data protection contact

The operator is responsible for data protection questions, requests and complaints: [cellowspaceadmin@gmail.com](mailto:cellowspaceadmin@gmail.com).

Do not send personal data through [GitHub Issues](https://github.com/seelowbei/url-shortener/issues). Issues are public.

## 3. Personal data collected

- **Account:** your email address, your password stored only as a one-way hash, the time you created your account and agreed to these terms, and, if you use Google login, your Google account identifier. The app does not store your name or profile picture from Google.
- **Sessions:** a record of each signed-in session, with the browser’s user agent and a hashed session token.
- **Links:** the destination address, the code or alias, whether click stats are on, status, Safe Browsing results, the click count, and when each was created and changed. A destination address can itself contain personal data.
- **Clicks on tracked links:** when someone follows a link whose click stats are on, the app records the time, the link, the referring page, browser, operating system and device type, an approximate country, and a one-way hash of the visitor’s IP address and user agent that changes every day. Clicks on links without click stats, including every link made without an account, are not recorded.
- **Emails:** the account emails sent to you, such as the welcome email, password reset links and password change notices.
- **Technical data:** IP addresses are used to apply rate limits, and are held only as keyed hashes for up to an hour. The app’s server logs do not record IP addresses. The web hosting provider processes request details such as your IP address and the address requested.

## 4. Purposes and consent

Personal data is collected, used and disclosed only to:

- create and redirect short links, and keep your account and links working;
- show a link’s owner statistics about clicks on it;
- check destinations for malware and phishing;
- send account emails;
- enforce limits, prevent abuse, and keep the app secure and working;
- answer your requests; and
- meet legal obligations, or establish or defend legal claims.

You give consent for these purposes when you create an account after being shown this policy. The app does not sell personal data, use it for advertising, or send marketing emails.

## 5. If you follow a short link

Following a short link sets no cookies. If the owner has turned on click stats, the click is recorded as section 3 describes. The owner sees only totals and breakdowns, such as clicks per day, referrers, countries, devices and browsers, not individual visits. The one-way hash cannot be linked across days, and the app cannot use it to identify you.

## 6. Google login

Google login requests only your basic profile and email address. The app verifies the token Google issues and keeps your email address and Google account identifier. It does not access any other Google data and sends Google nothing about you. The use and transfer of information received from Google APIs adheres to the [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy), including its Limited Use requirements.

## 7. Safe Browsing checks

Each destination address is sent to the Google Safe Browsing Lookup API when a link is created or its destination is changed, and again regularly. Only the address is sent, not who created the link. Google handles it under its own terms and [privacy policy](https://policies.google.com/privacy).

## 8. Who receives data

- **Amazon Web Services**, which hosts the app’s server, database and backups in Singapore.
- **Vercel**, which hosts the dashboard at console.cellow.space.
- **Google**, for Google login and Safe Browsing checks.
- **PostHog**, which stores clicks on tracked links and computes their statistics. The app sends the visitor’s IP address only so that PostHog can estimate the country, and PostHog is set to discard it.
- **Mailjet**, which delivers account emails, with open and click tracking turned off.
- **Sentry**, which receives error reports. These are set up to leave out user details, IP addresses, cookies and request contents.
- **The operator**, who administers the app and can technically reach its database, backups and logs. The operator does not look at your links or account data unless it is needed to run the app, for security, to investigate a fault or abuse, or because the law requires it.
- **Authorities, courts or advisers**, only where the law requires or permits it.

Anyone with a short link can follow it to its destination. Click stats are shown only to the link’s owner.

## 9. Transfers outside Singapore

The app’s database and backups are in Singapore. PostHog stores click data in the United States, and Vercel, Google, Mailjet and Sentry operate worldwide, so your data may be stored or processed outside Singapore. It is handled there under their own security measures, privacy commitments and terms. Those terms may not refer to the PDPA, and the law in some places may protect personal data less than the PDPA does. By agreeing to this policy you consent to these transfers for the purposes above. If you do not agree, do not use the app.

## 10. Retention and deletion

- **Account and links** are kept until you delete them or your account. Links in an account have no expiry date. The operator may delete data that is no longer needed for the purposes above, and may give notice first.
- **Links made without an account** are deleted within about an hour after they expire, 7 days after they were created.
- **Deleting a link** stops it working and hides it from your account. Its record, including the destination, is kept until you delete your account.
- **Deleting your account** (Account, Delete account) removes your email address, password hash, Google account identifier and sessions, and removes the destination from all your links. The link codes are kept, without any destination, so that nobody else can reuse a link you shared.
- **Sessions** end 30 days after you log in, and their records are deleted daily after that. A device cookie stays in your browser for up to a year.
- **Click records** stay in PostHog for the period its plan sets, and are not deleted when you delete a link or your account. They hold the link’s identifier and the daily visitor hash, not your account details.
- **Backups:** the database is backed up nightly, and each backup is deleted after 14 days.
- **Emails, error reports and hosting logs** are kept by Mailjet, Sentry and Vercel for limited periods that they set.

Data may be kept longer where needed for a legal obligation, a legal claim, an abuse investigation, or an unresolved security incident.

## 11. Your choices and rights

- **Access:** ask what personal data is held about you and how it was used or disclosed in the past year.
- **Correction:** edit your links in the app, or ask for other errors, such as your email address, to be corrected.
- **Withdrawal of consent:** delete your account, or write to the contact above with reasonable notice. The app cannot keep your links without this data, so withdrawal ends your use of an account.
- **Click stats:** turn them off for any link in its settings. Clicks already recorded stay visible to you.

Requests go to the [data protection contact](https://cellow.space/url-shortener/privacy/#contact). The operator may need to verify your identity, and will respond as soon as reasonably possible. If an access or correction request cannot be answered within 30 days, you will be told by then when to expect a response. Some requests may be refused where the law requires or allows it. Because clicks are recorded without raw IP addresses or names, the operator usually cannot find the visits of a particular person.

## 12. Security and data breaches

The app uses HTTPS, hashed passwords and session tokens, cookies that scripts cannot read, rate limits, and checks that limit each signed-in request to its own account. Backups are private and encrypted. No system is completely secure.

A suspected data breach will be assessed without undue delay. Where the PDPA requires it, the operator will notify the Personal Data Protection Commission within 3 calendar days of assessing the breach as notifiable, and affected individuals as soon as practicable.

## 13. Cookies and this website

The dashboard sets two cookies needed for signing in: `__Host-session_id` (30 days) and `__Host-device_id` (one year, encrypted, kept after you log out, used so that rate limits do not lock you out on a device you have used before). Your light or dark theme choice is stored in your browser. The login and sign-up pages load Google’s sign-in script, and Google may set its own cookies. Short links on go.cellow.space set no cookies. This information website has no analytics scripts, tracking cookies or signup forms. Its hosting provider processes ordinary web request data.

## 14. Status of this policy

This policy explains how personal data is handled. To the fullest extent permitted by law, it creates no contractual promise, and the [limitation of liability](https://cellow.space/url-shortener/terms/#liability) in the terms of use applies to it. Your rights under the PDPA are not affected.

## 15. Complaints and changes

Please raise concerns with the contact above first. You may also complain to the [Personal Data Protection Commission](https://www.pdpc.gov.sg/). The effective date is shown at the top of this page. Material changes will be brought to users’ attention, and consent sought where required, before they apply.
