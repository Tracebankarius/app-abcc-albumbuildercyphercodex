# ABCC — Your Personal Launch Checklist

> **This list contains only actions that require you as the account owner.**
>
> I will handle the ABCC dashboard, code, payment logic, grace-period rules, watermark rules, sharing controls, hosting configuration, testing, and deployment setup after these accounts and approvals are available.

---

## 1. Rotate Your Stripe Secret Key

- [ ] **Rotate the Stripe secret key that has previously been shown in conversation.**

Open: [Stripe API Keys](https://dashboard.stripe.com/apikeys)

**How to do it:** In Stripe, create or roll a replacement live secret key. Store it somewhere private. Do **not** paste it into chat or a document. Once the replacement exists, provide it only through a secure secret-entry prompt when I ask for it. I will then update the ABCC deployment configuration.

**Why this must be first:** A secret key controls your Stripe account. Rotating it prevents an old exposed key from being used.

---

## 2. Confirm Stripe Can Accept Payments and Send You Payouts

- [ ] **Finish Stripe business verification, bank payout setup, and any tax details Stripe requests.**

Open: [Stripe Business Details](https://dashboard.stripe.com/settings/business)  
Open: [Stripe Payout Settings](https://dashboard.stripe.com/settings/payouts)

**How to do it:** Follow Stripe’s requested identity/business steps, add the bank account that should receive your money, and make sure the account shows that charges and payouts are enabled. You are the only person who can confirm your identity, bank account, and Stripe terms.

---

## 3. Check Your Existing ABCC Prices Are Correct

- [ ] **Open Stripe Products and confirm the three existing ABCC price records are live and correctly configured.**

Open: [Stripe Products](https://dashboard.stripe.com/products)

**Check the following:**

| ABCC Plan | Correct price | Billing type |
|---|---:|---|
| Creator | USD $3.33 | Recurring, every 12 months |
| Master | USD $44.00 | Recurring, every 12 months |
| Lifetime | USD $111.11 | One-time payment |

**How to do it:** Open the existing ABCC product and verify the amount, currency, live mode, and billing interval. Do not recreate prices unless one of these details is wrong; the existing price records can be reused.

---

## 4. Choose and Purchase the ABCC Domain in Your Own Name

- [ ] **Choose and buy the domain that will be the public home of ABCC.**

Open: [Cloudflare — create an account or add a domain](https://dash.cloudflare.com/sign-up)

**How to do it:** Create a Cloudflare account using an email you control. Search for and buy the domain you want, or transfer an existing domain into Cloudflare. Make sure you are the account owner and use an email you will keep long-term.

**Suggested structure:** Use one main domain for the public product, for example `your-abcc-domain.com`, with `app.your-abcc-domain.com` for the builder and `albums.your-abcc-domain.com` for shared album pages. You choose the actual name; I will configure the technical records after the purchase.

---

## 5. Create the Independent Hosting Account

- [ ] **Create a Railway account and add a payment method. Do not create any services yourself.**

Open: [Railway — create account](https://railway.com/new)

**How to do it:** Sign up with an email you control and complete the account/billing prompts. Railway will hold the independently hosted ABCC application and database. Once the account exists, I can create and configure the application services, database, environment variables, and deployment pipeline.

---

## 6. Create the Independent Email-Sending Account

- [ ] **Create a Resend account for ABCC transactional emails.**

Open: [Resend — create account](https://resend.com/signup)

**How to do it:** Sign up using your owner email. Resend will send the ABCC emails for PIN resets, payment reminders, annual renewal notices, and support messages. Do not worry about code or DNS records yet; I will configure these after the account and domain are available.

---

## 7. Confirm You Own or Are Allowed to Use the Launch Assets

- [ ] **Confirm that you own, created, licensed, or have permission to use the ABCC name, artwork, logos, fonts, sacred-geometry assets, music, and any launch videos.**

**How to do it:** Keep the original files, licence receipts, creator permissions, or source links together in one folder. If an asset belongs to somebody else, do not publish it until you have written permission or a suitable licence.

---

## 8. Give the Final Approval for Public Terms and Policies

- [ ] **Review and approve the ABCC public wording before launch.**

**What I will prepare for you:** Privacy Policy, Terms of Use, cancellation policy, annual-renewal wording, watermark/removal terms, creator-content rules, and a short refund policy.

**What you need to do:** Read the final drafts and explicitly approve or change them. You are the publisher, so this approval must come from you. If you want professional legal review, arrange it before publishing.

---

## 9. Confirm the ABCC Owner Details Shown to Customers

- [ ] **Provide and approve the customer-facing business details.**

**Reply with:**

```text
Public business / creator name:
Support email address:
Public contact country or city (optional):
Refund contact email:
Whether you are trading as an individual or business entity:
```

**Why this is needed:** Customers need a real contact point for receipts, support, cancellations, and policy notices. I will place the details in the dashboard, receipts, emails, and policy pages.

---

## 10. Approve the First Live Charge Test

- [ ] **Approve and complete one real launch payment after the system is deployed.**

Open: [Stripe Dashboard](https://dashboard.stripe.com/)

**How to do it:** When I provide the final live checkout link, use a payment method you control to complete one purchase at the selected plan price. This confirms the full route works: checkout, receipt, account entitlement, renewal date, and dashboard access.

> I will not initiate a live payment or use a card without your explicit approval in the conversation at that time.

---

## 11. Approve the Domain Connection and Public Release

- [ ] **Approve the final domain connection and public launch.**

Open: [Cloudflare Dashboard](https://dash.cloudflare.com/)

**How to do it:** Once ABCC is deployed and tested, I will show you the exact domain connection to review. You confirm that the selected ABCC domain should point to the live product. This is the final public-release approval.

---

## What You Do **Not** Need To Do

You do **not** need to build the dashboard, configure the Stripe checkout, write payment code, create renewal-grace rules, implement watermark controls, build the album page, make sharing buttons, create the persistent **Share Album** and **Build Your Own Album** controls, configure hosting services, or write database code. Those are implementation tasks.

## Renewal Policy Already Agreed for Implementation

The annual Creator plan renews automatically every 12 months unless cancelled. If a renewal payment fails, ABCC will keep the user fully functional for three months with only a subtle footer reminder. During months four through six, access continues but a persistent renewal panel takes up approximately half the screen. If payment is made during either grace period, the next 12-month term is anchored to the original renewal date. Paid watermark removal remains a plan entitlement.

