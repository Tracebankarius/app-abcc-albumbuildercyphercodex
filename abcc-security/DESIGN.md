# ABCC Security Design: "The Cypher Seal", with Spearfish Refraction at its core
Source: ABCC-portable-source-3ce0b21 · Based on REPORT.md defects · Design only: no code changed, nothing deployed, Stripe untouched.

## CORE CONCEPT: Double-Layer Spearfish Refraction Defense (robbinicus de bankarius)

> A spearfisher doesn't aim where the fish appears, because water bends the light. Unauthenticated or hostile visitors see ABCC's surface **just off true**. A second mesh rotates on its own clock on top of the first, so the offset shimmers like moiré or a thin film. Without **both** angles, the real path can't be seen.

**Honesty first:** this is **moving-target defence (MTD) and obscurity layered ON TOP of** Mechanisms A–I (passkeys, signatures, validation, the ledger). It is never a replacement for them. Every real endpoint still authenticates, authorises, validates and rate-limits as if the refraction did not exist. If the refraction were removed tomorrow, ABCC would still be secure, just noisier to attack.

### R1. The two layers
| | Layer A, the "surface angle" | Layer B, the "deep angle" |
|---|---|---|
| Key | `K_A` (env, separate from `ABCC_ROOT_KEY`) | `K_B` (env, independent) |
| Scope | per session (`sid`) | per time epoch `e` |
| Rotation | on login, refresh and step-up; at most 12 h | every 15 min ± random jitter (0–4 min) published only to the server |
| Derivation | `a = HMAC(K_A, sid)` | `b_e = HMAC(K_B, e ‖ jitterSeed_e)` |

**Real route resolution:** for each logical procedure `p` (e.g. `releases.publish`) and each parameter name `n`:
```
alias(p)   = base32( HMAC( a ⊕ b_e , "route:" ‖ p ) )[0..10]     // e.g. /api/x/k7qm2vd9ra
alias(n)   = base32( HMAC( a ⊕ b_e , "param:" ‖ p ‖ n ) )[0..6]
real(p)    = f(A,B)^-1 (alias)  // server-side lookup table rebuilt per (sid, e)
```
The server holds a reverse map per session and epoch. It accepts `e` and `e-1` (a grace window) so requests in flight survive a rotation. Knowing `a` without `b_e`, or the reverse, gives nothing.

### R2. Who sees what
- **Signed-in builder clients** (after Mechanism A passkey login) get a **refraction table** from `GET /api/lens`. The table is signed, short-lived and contains `{epoch, validUntil, nextEpochHint, aliases{}}`. It is fetched over the authenticated session. The tRPC client link (`client/src/lib/trpc.ts`) rewrites procedure paths and input keys through the table. Because the tRPC router itself is untouched (a middleware in `server/_core/index.ts` maps alias → real procedure before tRPC sees it), the business code doesn't change.
- **Anonymous visitors** get the plain public surface needed to work (`/r/:slug`, `/abcc`, `publicBySlug`, unlock). Refraction applies only to the **builder/admin API** and to probing patterns. Public fan pages stay stable (see R6).
- **Raw canonical routes** (`/api/trpc/releases.publish`) are **not served** to the outside. They answer as decoys (R3). Internally they remain reachable on a private port and service network for tests and ops.

### R3. Near-miss decoys (the "missed spear")
An unknown, stale or forged alias, or a hit on a canonical path from outside, does **not** return a clean 404. Instead:
- **Plausible near-miss response:** a correctly shaped tRPC envelope with an empty or benign result, or a realistic validation error naming a **wrong** field, built from the alias hash so it is consistent on repeat. The attacker can't tell "wrong path" from "no data".
- **Honeytokens:** decoy responses carry fake IDs (`albumId: 9xxxx`), fake presigned URLs and fake API keys that are **canaries**. Any later use of one is proof of a probe, triggers an alert, and pins the IP, session or device to the attacker score.
- **Tarpit:** latency grows with the score (100 ms → 8 s), capped so it cannot DoS the server itself (async timers, connection cap per IP).
- **Attacker score** (`refractionScore`, sliding 1 h per IP/24, ASN, session and device): stale alias +1, canonical path +3, honeytoken reuse +50. At thresholds: proof-of-work challenge, then step-up passkey, then a block plus an alert written to `independentAuthSecurityEvents`.

### R4. Response-shape jitter
For refracted responses only: key order is shuffled per epoch, a random-length padding field (`_r`) of 0–256 bytes is added, and timing is smoothed to a bucket (±20 ms). This blunts fingerprinting, length-based enumeration (e.g. "secret track exists" leaking through response size) and diffing between epochs. **It never changes semantics.** The client strips `_r` and ignores order.

### R5. The moiré in practice (interference)
Because `a` changes per session and `b_e` changes on a jittered clock, the alias space looks different for every visitor at every moment. Recorded traffic, scraped JS bundles and leaked HAR files go stale within ≤ 2 epochs. Scanners such as nuclei, ffuf and sqlmap find no stable path to fingerprint, and replaying a captured request after ~30 min lands in the decoy field.

### R6. Interplay with caching, CDN, exports, logs, debugging and SEO
- **CDN and caching:** refracted builder API responses are already `Cache-Control: private, no-store`, so there is no loss. **Public release pages, artwork and audio are NOT refracted.** They stay cacheable on stable URLs, because refracting them would destroy the cache hit rate and the share links.
- **Static exported sites (ZIP):** no server, so **no refraction**. Their protection is the Seal (Mechanism C signatures, `verify.html`) and the fact that secret tracks are sealed or left out (D). This should be stated plainly in the docs.
- **SEO:** crawlers only ever see the public, unrefracted pages, and the sitemap lists canonical `/r/:slug` URLs. No cloaking: humans and Googlebot get the same public content.
- **Logs:** the middleware logs the **canonical** procedure next to the alias, epoch and score, so the logs stay readable. Raw IPs are salted and hashed (§13).
- **Debugging:** `ABCC_REFRACTION=off` in dev and staging; ops uses the private canonical port; `abcc lens decode <alias> --sid --epoch` is an operator CLI. Error IDs are canonical in the server logs and opaque to the client.
- **Monitoring:** dashboards for decoy hit rate, honeytoken trips, resync rate and false-positive scores on paying users.

### R7. Failure modes and resync
| Failure | Behaviour |
|---|---|
| Client clock or epoch drift, a tab asleep for hours | the server accepts `e-1`; otherwise it returns a **signed** `409 {lens:"stale"}` that only a valid session cookie can see (anonymous visitors get a decoy). The client refetches `/api/lens` and retries once. |
| Key rotation of `K_A`/`K_B` | dual-key overlap window (old + new for 2 epochs) |
| Server restart or multiple instances | aliases are **derived, not stored**. Any instance recomputes from `K_A`, `K_B`, `sid` and `e`, so no sticky sessions are needed. `jitterSeed_e` = `HMAC(K_B,"jitter"‖floor(t/15min))`, so it is deterministic across nodes. |
| Refraction bug locking out users | a feature flag (`featureFlags.ts`) kill switch drops back to canonical routes, and every other mechanism still holds |
| Legit user scored as attacker (shared NAT) | a valid passkey session caps the score and step-up clears it; scores are never tied to payment state |

### R8. Diagram
```mermaid
flowchart LR
  subgraph Client
    U[Signed-in builder] -->|passkey session| L[GET /api/lens]
    L -->|signed table: aliases for A⊕B_e| T[tRPC link rewrites paths & params]
    X[Scanner / bot / stale replay]
  end
  subgraph Edge["Refraction middleware (_core/index.ts)"]
    R{alias valid for sid & e or e-1?}
    D[Near-miss decoy + honeytokens + tarpit]
    S[(refractionScore)]
  end
  subgraph Core["Real ABCC (unchanged security)"]
    P[tRPC router: auth, ownership, zod, rate limit, ledger]
  end
  KA[[K_A per session]] --> R
  KB[[K_B per epoch ± jitter]] --> R
  T --> R
  X --> R
  R -->|yes: map to canonical| P
  R -->|no| D --> S
  S -->|thresholds| PoW[PoW → step-up → block/alert]
  Pub[Public /r/:slug, media, ZIP] -.not refracted, protected by Seal C/D.-> Fan[Fans & crawlers]
```

### R9. Files (when built)
New `server/refraction/{lens.ts,middleware.ts,decoys.ts,score.ts,honeytokens.ts}` · `server/_core/index.ts` (mount before tRPC), `_core/env.ts` (`K_A`, `K_B`, which refuse to boot if equal or too short) · `server/featureFlags.ts` (kill switch) · `client/src/lib/trpc.ts` (link rewriter + resync) · `drizzle/schema.ts` (`honeytokens`, `refractionEvents`) · operator CLI script.

### R10. Costs, and when it is worth it
**Costs:** extra code in the hottest request path, harder debugging, about 1–3 ms per request for HMAC, the risk of false positives on real users, larger client JS, and ongoing key management. It also has to be explained to every future developer.

**Real value against:** untargeted scanners and bots, endpoint and ID enumeration, credential-stuffing tooling that hard-codes paths, replay of scraped or leaked requests, and recon cost. Honeytokens give **high-signal early warning**, which is probably the best thing in this layer.

**Little or no value against:** an attacker with a **real session**, who gets the lens legitimately (the real defences are A, F, H and ownership checks); a malicious insider; XSS running inside a legit client, which inherits the lens; attacks on public pages and media (not refracted); and anything that works through the static ZIP. **Never** count it in a risk assessment as a control that prevents a breach. It is a detection and cost-raising layer.

**Build order:** after Mechanisms G, C, A and H (§12). Start with **honeytokens + decoys + scoring** (cheapest, highest signal), then Layer A, and add Layer B last.

---

## 0. Principles
1. **The server is the only place secrets exist in plaintext.** The public manifest is published as a ciphertext envelope plus signatures and contains nothing it would hurt to leak.
2. **Every published thing is signed and chained.** Releases form a tamper-evident log, so tampering can be detected and proved.
3. **Money state comes from Stripe events, never from client claims.** Entitlements are an append-only ledger.
4. Cypher features have to *do* something. Anything that only looks secure is listed in §12 and removed.

## 1. Threat model (from the report)
| # | Threat | Where today |
|---|---|---|
| T1 | PIN brute force or credential spray | `independentAuth.ts:5,54-56`, no IP limit in `_core/index.ts` |
| T2 | Secret tracks leaked through the public manifest | `releases.ts:69-74, 93-104`, `standaloneExport.ts:96` |
| T3 | Hostile media URLs (phishing, tracking pixels, hot-linking) | `routers.ts:230,244,262,265`, `PublicRelease.tsx:120,140` |
| T4 | Referral and share counter inflation | `routers.ts:291-293`, `releases.ts:107+` |
| T5 | Paid access kept after refund or cancel, Lifetime downgrade, unpaid async checkout | `stripeWebhook.ts:38-126`, `entitlements.ts` |
| T6 | Memory DoS from 50 MB JSON and base64 uploads | `index.ts:42-43`, `routers.ts:306` |
| T7 | Tampering with or forging a published release or exported ZIP | `albumReleases.manifestHash` is unsigned |
| T8 | Pre-release leaks of audio | nothing in place |
| T9 | Junk input (blank or megabyte titles) | `routers.ts:218,221` |
| T10 | Debug collector shipped | `client/public/__manus__/` |

## 2. Mechanism A: Passkey-first identity ("Keybearer")  · stops T1
- Replace the 4-digit PIN with **WebAuthn passkeys** (`@simplewebauthn/server` + `/browser`). The fallback is an **email magic link** (single use, 15 min, SHA-256 hashed in the DB). Remove the PIN entirely; do not keep it as an option.
- New table `passkeyCredentials(id, userId, credentialId UNIQUE, publicKey, signCount, transports, createdAt, lastUsedAt)`. Reuse `independentEmailVerificationTokens` for magic links. Delete `independentPinResetTokens`.
- **Sensitive actions need step-up**: publishing, export, changing payout or email, and deleting an album require a fresh passkey assertion (<5 min) bound to the action (`challenge = H(action‖albumId‖nonce)`). A stolen session cookie therefore cannot publish.
- Rate limits are layered: per IP (token bucket, 10 auth attempts/min), per email (5/15 min), and a global circuit breaker (raise to a proof-of-work challenge when sitewide failures exceed 5× baseline). Middleware: new `server/_core/rateLimit.ts`, mounted in `_core/index.ts`.
- Sessions use rotating, `HttpOnly; Secure; SameSite=Lax` cookies (`_core/cookies.ts`) and are stored hashed in `independentAuthSessions` with idle and absolute expiry. Every login, new passkey and step-up writes to `independentAuthSecurityEvents` and sends an email notice.
- Files: `server/independentAuth.ts` (rewrite), `server/independentEmail.ts`, `_core/context.ts`, `drizzle/schema.ts` + migration, client auth pages.

## 3. Mechanism B: Per-release key hierarchy ("The Codex Keys")  · enables C, D, G
```
ABCC_ROOT_KEY (env/KMS, never in DB)
 └─ HKDF(root, "artist:"+artistId)       → artist key        (signing seed)
     └─ HKDF(artistKey, "release:"+albumId+":"+version) → release key
         ├─ Ed25519 signing key   (signs manifest)
         └─ per-track content key K_t = HKDF(releaseKey, "track:"+trackId)  (AES-256-GCM)
```
- Nothing derived is stored. Keys are re-derived on demand, so a database dump on its own yields **no keys**. Root rotation uses a `keyEpoch` column on `albumReleases`.
- **Per-artist Ed25519 public keys are published** at `/.well-known/abcc-keys.json` (with `epoch`), so anyone can verify a release without trusting the page.
- Files: new `server/cypher/keys.ts` (Node `crypto` only: `hkdfSync`, `generateKeyPairSync('ed25519')` seeded via a deterministic ed25519 lib such as `@noble/ed25519`), `_core/env.ts` (adds `ABCC_ROOT_KEY`, at least 32 bytes, and refuses to boot without it).

## 4. Mechanism C: Sealed, signed, chained manifests ("The Seal")  · stops T2, T7
At publish (`releases.ts` publish mutation):
1. Build `publicManifest`: the album fields, **non-secret** tracks only, and for each secret track only `{ slot, lockId, hint, ciphertextUrl, durationBucket }`. The bucketed duration (e.g. "3-4 min") avoids leaking the exact length.
2. Canonicalise with RFC 8785 JCS so the hash is stable, and compute `manifestHash = SHA-256(jcs)`.
3. **Chain it**: `chainHash = SHA-256(prevChainHash ‖ manifestHash ‖ version ‖ publishedAt)`. The genesis is `SHA-256("ABCC:"+albumId)`.
4. Sign `{slug, version, manifestHash, chainHash, keyEpoch}` with the release Ed25519 key.
5. Store `manifestJson` (public only), `manifestHash`, `chainHash`, `signature`, `keyEpoch`. **The private secret-track data lives only in `tracks` and is never serialised into `manifestJson`.**
- `publicBySlug` returns the signed public manifest and nothing else, through an explicit allow-list serializer (`shared/releaseManifest.ts → toPublicManifest()`). Contract test: serialising a manifest that has `isSecret` tracks must contain no `audioUrl` or `lyrics` for them. This test checks **behaviour**, not source text.
- **Merkle history:** each album keeps a Merkle tree over all `chainHash` values. `/r/:slug/proof` returns the inclusion proof, and the public page shows "Version 4 of 4 · sealed · ✓ verified". The client verifies in the browser with WebCrypto Ed25519 (with a noble fallback). A changed earlier version breaks every later hash, so silently rewriting history becomes visible.
- **Daily anchor (optional, cheap):** publish the daily Merkle root of *all* releases on a static page and in the git repo. Third parties can hold you to it.
- Files: `server/releases.ts`, `shared/releaseManifest.ts`, new `server/cypher/seal.ts`, `drizzle/schema.ts` (`albumReleases` adds `chainHash`, `signature`, `keyEpoch`, `merkleRoot`), `client/src/pages/PublicRelease.tsx` (verify badge).

## 5. Mechanism D: Encrypted secret tracks with riddle or code unlock ("Cypher Locks")  · stops T2 and is the product's hook
- On publish, every secret track's audio and lyrics are **encrypted server-side** with `K_t` (AES-256-GCM, random 96-bit IV) and uploaded as an opaque blob under a random key (`sealed/<uuid>.bin`). The plaintext object is kept private (no public ACL).
- The artist picks a lock type per track:
  - **Riddle lock**: the answer is normalised (NFKC, lowercase, trimmed, punctuation stripped). The server stores `scrypt(answer, salt, N=2^15)` and **never derives the key from the answer**, because a short answer is guessable offline. A correct answer earns a short-lived unwrap token.
  - **Code lock**: single-use or N-use codes (reuse the `accessCodes` + `accessCodeRedemptions` tables, scoped `release:<id>`), e.g. printed on merch or vinyl inserts, or given to fans at a show.
  - **Time lock**: auto-reveals at a chosen time. The server simply starts handing out the key; no fake "time-lock crypto".
  - **Share-key lock**: needs one *verified* share (see F).
- Unlock flow: `POST /api/unlock {lockId, answer|code}` → rate-limited (5/min per IP + lock, 50/day per lock per /24) → returns `{ wrappedKey: K_t, exp: 10min, watermarkId }`. The browser decrypts with WebCrypto and plays from a Blob URL.
- **Be honest:** once a fan unlocks it they hold the plaintext, and they can share it. That is why E (watermarking) exists. The point of the lock is that **nothing is in the public manifest, the HTML or the ZIP**, unlike today.
- Standalone ZIP export: secret tracks are either left out, or kept as ciphertext with a code lock that calls back to the hosted unlock endpoint. The `hidden` attribute trick in `standaloneExport.ts:96` is deleted.
- Files: new `server/cypher/locks.ts`, `server/mediaStorage.ts`, `server/standaloneExport.ts`, `server/portableReleaseZip.ts`, `tracks` (+`lockType`, `lockHint`, `lockSecretHash`, `sealedObjectKey`), `PublicRelease.tsx` (unlock UI).

## 6. Mechanism E: Leak tracing through watermarks and canaries ("The Tell")  · stops T8 (deters and attributes)
- **Pre-release review links**: each recipient (label, press, collaborator) gets a unique link → a unique **forensic audio watermark** (low-amplitude spread-spectrum or echo-hiding payload of a 32-bit recipient ID, encoded once per recipient by `ffmpeg` + a small DSP script in a job queue) plus a **canary track variant**, with an inaudible difference in fade length, silence padding or edit point per recipient. When a leak turns up, `abcc trace leaked.mp3` correlates it against the variants and names the recipient.
- **Unlocked secret tracks** get a per-unlock `watermarkId` in the same way for paid or Master tiers. Free tiers use a lighter metadata tag plus a variant fingerprint.
- **Text canaries**: lyrics sheets in review links carry per-recipient zero-width or homoglyph variations. These break if retyped, which is why they are only a *secondary* signal.
- Table `leakTraceRecipients(id, albumId, label, watermarkId, variantSeed, createdAt, revokedAt)`.
- Be honest: robust watermarks can be removed by a determined attacker with heavy re-encoding. They catch casual leakers, who are the usual ones. Say so in the UI.

## 7. Mechanism F: Signed share tokens and proof-of-referral ("Cipher Chain")  · stops T4
- Remove `referredUserId` from client input entirely (`routers.ts:291-293`).
- A share link carries `?s=<token>` where `token = base64url(sharerId ‖ releaseId ‖ issuedAt ‖ HMAC(serverKey, …)[0..12])`. It is server-minted and cannot be forged.
- **A referral only counts when** the token verifies, the visitor is a *different, verified* account (passkey or email confirmed), the account is older than 24 h or has published, there is at most one credit per new user, and there are no more than 20 credits per sharer per day. Credits are held for 14 days before any reward vests, and any refund or chargeback in that window cancels the credit.
- `recordShareEvent` stays public but becomes **analytics only**, never tied to rewards. It is rate-limited per IP and slug, deduped per (ipHash/24, slug, eventType, hour), and ignores bots by UA plus a missing JS proof (a tiny HMAC'd nonce from page load).
- Files: `server/routers.ts`, `server/releases.ts`, new `server/cypher/shareTokens.ts`, `releaseShareEvents` (+`ipHash` salted daily, `dedupeKey UNIQUE`).

## 8. Mechanism G: Media gate with an allow-list and owned storage  · stops T3, T6
- New `shared/mediaUrl.ts` holds one zod schema: `https:` only, host must be **ABCC storage**, the deployed origin, or an allow-list of embed hosts (youtube.com, youtu.be, vimeo.com, soundcloud.com, bandcamp.com) for film clips. No IP literals, no userinfo, no ports, max 2048 characters. It is applied in `routers.ts:230,244,262,265` **and again at publish** (defence in depth).
- Audio and artwork must live in ABCC storage through **presigned S3 PUT** (AWS SDK already present): the client asks for `{key, url, maxBytes, contentType}`, uploads directly, then the server `HEAD`s the object, checks magic bytes (ID3/fLaC/OggS/RIFF; PNG/JPEG/WebP) and size, and then marks it `verified`. Delete the 28 MB base64 path at `routers.ts:306` and cut `index.ts:42-43` to a 1 MB JSON limit.
- Public pages send a strict **CSP**: `default-src 'self'; img-src 'self' <storage>; media-src 'self' <storage> blob:; frame-src <embed allow-list>; script-src 'self' 'sha256-…'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'`, plus `Referrer-Policy: strict-origin-when-cross-origin` and `X-Content-Type-Options: nosniff`. Outbound artist links go through `rel="noopener noreferrer ugc"` and an interstitial for non-allow-listed hosts.
- Input limits: titles 1–120 characters after trim, descriptions ≤ 5,000, lyrics ≤ 20,000; strip control and bidi-override characters (homoglyph and RTL spoofing in titles) (T9).

## 9. Mechanism H: Entitlement ledger driven by Stripe events ("The Ledger")  · stops T5
- New append-only table `entitlementEvents(id, userId, source, stripeEventId UNIQUE, kind, plan, effectiveFrom, effectiveUntil, createdAt)`. The current entitlement is a **pure fold** over the events: `maxRank(active grants) − revocations`, where Lifetime outranks Master, Master outranks Creator, and Creator outranks Free. Overwriting the current plan is no longer possible, so Lifetime can never be downgraded (fixes T5 #3).
- Webhook (`stripeWebhook.ts`):
  - **Idempotent**: insert `stripeEventId` first, and if the duplicate key exists return 200.
  - Grant on `checkout.session.completed` **only if** `payment_status === 'paid'`, otherwise on `checkout.session.async_payment_succeeded`. Handle `async_payment_failed`.
  - Revoke on `charge.refunded` (full refund), `charge.dispute.created` (suspend) and `customer.subscription.deleted`. Mark `invoice.payment_failed` as past_due with a short grace period (product decision; 14 days suggested instead of 6 months).
  - Return 200 for unknown or foreign events (no ABCC metadata) after logging them. Never echo error text (fixes `:71`, `:123-126`).
  - **Re-fetch** the object from the Stripe API before granting, and never trust payload amounts.
- In-app cancel only sets a `pendingCancelAt` and leaves access until the event arrives (fixes T5 #4). Checkout uses the **session user's verified email** and reuses one Stripe customer per user (`stripe.ts:49-56`).
- **Nightly reconciler**: list active Stripe subscriptions, charges and refunds from the last 48 h, diff against the ledger, and alert on any mismatch. Read-only against Stripe.
- *Building this needs Damien's explicit go before any Stripe dashboard or webhook config change.*

## 10. Mechanism I: Builder hardening (supporting)
- Delete `client/public/__manus__/debug-collector.js` and the dead `_core` modules (map, llm, imageGeneration, voiceTranscription, dataApi, heartbeat) to shrink the attack surface (T10).
- **Owner checks in one place**: every album, track or release mutation goes through `requireOwnedAlbum(ctx, albumId)` with a lint test that fails if a mutation in `routers.ts` touches `albumId` without it (IDOR guard).
- Signed **export ZIPs**: `portableReleaseZip.ts` adds `ABCC-SEAL.json` (manifest hash, chainHash, signature, keyEpoch) and `SHA256SUMS`. The bundled `verify.html` checks them offline against the embedded public key and the `.well-known` key, so forged "official" ZIPs can be spotted.
- **CSRF**: tRPC mutations require `Content-Type: application/json` plus an `Origin` check, alongside the SameSite cookies.
- **Audit trail**: a hash-chained admin and owner action log (same chain construction as C), so even an insider edit leaves a trace.
- Dependencies: `pnpm audit` in CI, a lockfile-enforced install, and `SOURCE_SHA256SUMS.txt` already exists, so sign it as well.

## 11. Data flow summary
```
Builder (passkey) ──step-up──► publish
   │                              │
   │ presigned PUT ─► S3 private   ├─ toPublicManifest() ─► JCS ─► hash ─► chain ─► Ed25519 sign ─► albumReleases
   │                              ├─ secret tracks ─► AES-GCM(K_t) ─► sealed/<uuid>.bin
   ▼                              └─ Merkle root update
Fan ─► /r/:slug ─► signed public manifest + proof ─► browser verifies ✓
    ─► unlock (riddle/code) ─rate-limit─► short-lived K_t + watermarkId ─► WebCrypto decrypt ─► play
Stripe ─► webhook (sig + idempotent + refetch) ─► entitlementEvents ─► fold ─► access
```

## 12. Rollout order (risk-first)
1. G (URL gate, presign, body limits, CSP) and I (debug removal). These are pure fixes.
2. C plus D-lite (secret tracks out of the public manifest). This closes the worst leak in one day.
3. A (passkeys + rate limiting) before independent auth goes live.
4. H (ledger + webhook). Needs Damien's go for Stripe config.
5. F (signed referrals) before any referral reward exists.
6. B/C full signing, Merkle and verify badge.
7. D riddle and code locks plus E watermarking, as Master-tier features.

## 13. What NOT to do (security theatre)
- **Do not treat the refraction layer as authentication**, skip validation "because the path is secret", or refract public, SEO or cached pages.
- **No right-click blocking, drag blocking, "interference shimmer" or devtools detection.** It stops nobody and punishes users. Delete `standaloneExport.ts:97`.
- **No `hidden` attributes, CSS hiding or base64 "encoding" of secrets.** If it is in the HTML, it is public.
- **No client-side-only riddle checks and no keys derived from riddle answers.** Short answers can be brute-forced offline in seconds.
- **No invented ciphers and no "cypher" naming used as a substitute for AES-GCM or Ed25519.** The theme is for the UX; the primitives are standard.
- **No claim that the encryption is DRM.** Once a fan unlocks a track they have it. Promise attribution (watermarks), not prevention.
- **No blockchain or NFT anchoring.** A static published Merkle root gives the same tamper evidence at no cost.
- **No longer PINs ("6 digits is fine").** A PIN is still the whole password. Use passkeys or magic links.
- **No "security through obscure slugs" for unreleased albums.** Use real review tokens.
- **No trust in client-sent prices, emails, user IDs or entitlement flags.** Ever.
- **No "military-grade" or "unhackable" marketing copy.** It invites attack and breaches consumer law.
- **No CAPTCHA on every page.** Use one only at circuit-breaker thresholds.
- **No logging of raw IPs or unlock answers.** Store salted hashes only (privacy law, and breach blast radius).

## 14. Files touched (when built)
`drizzle/schema.ts` + new migration · `server/_core/index.ts`, `env.ts`, `cookies.ts`, `context.ts`, new `rateLimit.ts` · `server/independentAuth.ts`, `independentEmail.ts` · `server/releases.ts`, `routers.ts`, `stripeWebhook.ts`, `stripe.ts`, `entitlements.ts`, `mediaStorage.ts`, `standaloneExport.ts`, `portableReleaseZip.ts`, `accessCodes.ts` · new `server/cypher/{keys,seal,locks,shareTokens,trace}.ts` · `shared/releaseManifest.ts`, new `shared/mediaUrl.ts` · `client/src/pages/PublicRelease.tsx` + auth pages · delete `client/public/__manus__/`. The tests are behaviour tests, replacing the source-text contract tests.
