# ABCC Independent Email-and-PIN Authentication Migration

## Purpose

ABCC currently uses the managed development identity session only as a temporary bridge. Its independent release must authenticate creators by **verified email address and a creator-selected four-digit PIN**, with a reset path delivered to that verified email address. The migration must preserve the existing numeric ABCC user IDs, drafts, releases, entitlements, access-code history, and owner role; it must not create duplicate creator libraries.

> A four-digit PIN has only 10,000 possible values. It can be a deliberately simple ABCC sign-in experience, but it is not equivalent to a strong standalone password. ABCC therefore needs strict online throttling, a server-held secret pepper, email verification, secure recovery, and optional stronger authentication later. OWASP recommends login throttling and generic authentication responses, while NIST recommends secure protected channels and treats stronger multi-factor options as the appropriate route for higher assurance.[1][2]

| Area | Independent ABCC decision | Reason |
|---|---|---|
| Creator identity | One normalized, verified email address per account | It is the visible account identifier and trusted recovery channel. |
| Daily sign-in | Email plus four-digit numeric PIN | Preserves the approved low-friction ABCC interaction. |
| PIN storage | Server-side scrypt hash of `PIN + ABCC_AUTH_PIN_PEPPER`, with a unique random salt | The raw PIN is never written to the database or logs. |
| Login protection | Per-email and per-network throttling, progressive delay, generic failure message, and structured security events | Reduces guessing and prevents account enumeration. |
| Recovery | Single-use, cryptographically random email URL token, valid for 20 minutes, followed by PIN replacement | OWASP recommends a side-channel, random, secure, single-use, expiring recovery token.[3] |
| Sessions | Opaque, random, hashed server-side session records; `HttpOnly`, `Secure`, `SameSite=Lax` cookies; rotation after sign-in/reset | The browser never receives a reusable user or credential secret. |
| Sensitive changes | Require current PIN plus a recent authentication timestamp before changing email, payment ownership, or owner controls | Limits damage from a borrowed or stolen active session. |
| Future hardening | Optional passkey or email confirmation for new devices; no Google or Apple sign-in | Adds a stronger path without changing the approved base login. |

## User journeys

The registration flow accepts an email and four-digit PIN, creates an unverified identity record, and sends a verification link to the supplied address. The account remains unable to publish, buy, redeem a code, or access owner functions until the verification link is completed. This makes the email address a real recovery channel rather than unverified text.

The ordinary sign-in flow asks for email and PIN. The response uses the same wording whether the email does not exist, the account is not verified, the PIN is wrong, or a throttling rule is active. The application records a minimal security event category and timestamp without recording a raw PIN, a reset token, or full request data. Successful authentication rotates the session identifier.

The **Forgot PIN** flow always says that instructions will be sent if the address is eligible. When an eligible verified account is found, ABCC creates a 32-byte random token, stores only its SHA-256 hash and expiry, and sends the corresponding fixed-origin HTTPS link. The reset screen has a `Referrer-Policy: no-referrer`, asks for a new four-digit PIN twice, invalidates the reset token, and revokes all prior sessions once complete. This follows the OWASP recovery guidance on consistent responses, side-channel delivery, secure random single-use expiry, and post-reset session invalidation.[3]

## Required tables and records

| Table | Key fields | Retention/use |
|---|---|---|
| `independentCredentials` | `userId` unique, `emailNormalized` unique, `emailVerifiedAt`, `pinHash`, `pinSalt`, `pinChangedAt`, `failedAttemptCount`, `nextAttemptAt` | One independent identity per existing ABCC user. |
| `independentAuthSessions` | `userId`, `sessionHash`, `expiresAt`, `lastSeenAt`, `revokedAt`, `createdAt` | Opaque, hashed session references; keep only active and recently revoked records. |
| `independentPinResetTokens` | `userId`, `tokenHash`, `expiresAt`, `usedAt`, `requestedAt` | One live reset per creator; never store the raw URL token. |
| `independentAuthSecurityEvents` | `userId` nullable, `eventType`, `occurredAt`, `metadataJson` minimal | Security diagnosis and throttling evidence; no raw credentials or full IP addresses. |

Existing `users` rows and all album/entitlement foreign keys stay in place. A one-time owner migration links each verified independent email to the existing account, rather than copying albums into a new account.

## Environment boundary

The independent host, not source control, must supply these values through its secure secret manager:

| Variable | Purpose |
|---|---|
| `ABCC_AUTH_SECRET` | 32-byte-or-longer secret used to authenticate and rotate opaque session values. |
| `ABCC_AUTH_PIN_PEPPER` | Separate 32-byte-or-longer secret mixed into the PIN hash; it must not be stored in the database. |
| `PUBLIC_APP_ORIGIN` | Fixed canonical HTTPS ABCC origin used to build reset links; never infer it from a request host header. |
| `ABCC_EMAIL_PROVIDER_KEY` | Credential for the owner-selected transactional email provider. |
| `ABCC_EMAIL_FROM` | Verified sender address, for example `access@your-domain.example`. |
| `ABCC_INDEPENDENT_AUTH_ENABLED` | Set to `true` only after the full migration rehearsal, sender-domain verification, and reset-email test pass. |

ABCC must not activate independent login until the sender domain and the canonical HTTPS origin are verified. The deployed foundation also requires `ABCC_INDEPENDENT_AUTH_ENABLED=true`, a 32-byte-or-longer PIN pepper, and configured sender credentials before it accepts independent credentials. The email provider and domain remain owner-controlled accounts; no managed development email sender is part of the independent design.

## Implementation sequence and acceptance criteria

1. Add the independent identity, session, reset-token, and security-event schema with a non-destructive migration. Existing owner and creator records remain linked by their existing `users.id`.
2. Add server-side credential hashing, verification, throttling, reset-token generation, session rotation, and session revocation. Unit tests cover raw-secret non-persistence, generic responses, token expiry, one-time token use, and session revocation.
3. Add simple ABCC registration, verification, sign-in, forgot-PIN, reset-PIN, and sign-out screens. **Completed as a migration-gated foundation:** the existing managed sign-in remains available until independent sign-in has passed an owner-domain production cutover rehearsal.
4. Configure the owner-controlled email account and secret manager. Send test messages only to owner-controlled test addresses before enabling public registration.
5. Migrate the owner account first, verify the Control Centre, albums, entitlements, access codes, and Stripe mapping, then migrate the remaining accounts in a staged release.
6. Remove the managed identity bridge only after independent sign-in, recovery, payment return URLs, and public/private route checks pass on the owner-controlled domain.

## Non-negotiable protections

The UI may say **“four-digit PIN”** and remain simple. The service must not describe it as unbreakable or “bank-grade.” It must use HTTPS, no raw PIN/token persistence, generic error messages, throttling, verified email, fixed-origin recovery URLs, single-use expiring reset tokens, and session revocation after a reset. These are concrete safeguards derived from OWASP and NIST guidance, rather than marketing claims.[1][2][3]

## References

[1]: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html "OWASP Authentication Cheat Sheet"
[2]: https://pages.nist.gov/800-63-4/sp800-63b.html "NIST SP 800-63B: Digital Identity Guidelines"
[3]: https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html "OWASP Forgot Password Cheat Sheet"
