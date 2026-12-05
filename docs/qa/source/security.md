# Security review

Scope: the controls actually implemented in `twines/` (Next.js 16, Prisma 7 + SQLite) at repository HEAD `93724f1` (2026-12-04, includes the root-page redirect fix `1682b68`). Method: reading the source and the tests; nothing was executed, no HTTP response was inspected at runtime, `npm audit` was not run (it is run separately; its result is `unknown` here). Line numbers refer to the files as they are on disk on 2026-12-04. Paths are under `twines/` unless stated.

## 1. Controls implemented

| Area | Control as implemented | Evidence (file:line) | Verified by (tests, case names) |
|------|------------------------|----------------------|---------------------------------|
| Password hashing | bcrypt through `bcryptjs` 3.0.3 (pure JS), cost 12 by default, per-hash random salt. Unknown emails are verified against a fixed cost-12 dummy hash so timing does not reveal accounts. | `src/infrastructure/auth/bcrypt-hasher.ts:4,10-12`; `src/application/auth/sign-in.ts:24,60-61`; `package.json` (`bcryptjs` 3.0.3) | `tests/unit/infrastructure/auth/bcrypt-hasher.test.ts:8` (`AUTH-05 produces a salted bcrypt hash that differs from the plain password`), `:15` (`uses a fresh salt on every call`), `:26` (`uses cost 12 by default`); `tests/unit/application/auth/sign-up.test.ts` (`stores the hash from the password hasher and never the plain password`); `tests/unit/application/auth/sign-in.test.ts:87` (`gives the same error for a wrong password and for an unknown email`), `:100` (`still verifies a password against a dummy hash when the email is unknown`) |
| Password policy | Sign-up: at least 8 characters, a letter and a digit, at most 72 bytes (bcrypt limit, measured in bytes). Sign-in refuses over-limit passwords as an ordinary failure without hashing them. | `src/application/validation/auth.ts:4-9,17-24,27`; `src/application/auth/sign-in.ts:60-61` | `tests/unit/application/auth/sign-up.test.ts` (`AUTH-03 rejects a password without a digit and explains the rule`, `rejects a password longer than bcrypt can hash without truncating`); `tests/unit/application/auth/sign-in.test.ts:233,239` (`measures bytes, not characters...`, `still checks a password of exactly 72 bytes`); `tests/component/forms/sign-up-form.test.tsx` (AUTH-03) |
| Session token | 32 random bytes (`randomBytes`), base64url; only the SHA-256 hex digest is stored as the session id, so a database read does not yield usable tokens. | `src/infrastructure/auth/session-token.ts:4,9,13`; `src/application/auth/start-session.ts:26-28`; `prisma/schema.prisma:21-30` | `tests/unit/infrastructure/auth/session-token.test.ts:7` (`generates a 32-byte token encoded as unpadded base64url`), `:14` (`never repeats`), `:20` (`hashes with SHA-256 as lowercase hex, deterministically`), `:26` (`does not contain the raw token in its hash`); `tests/unit/application/auth/sign-in.test.ts:59` (`stores only the hash of the token, valid for 7 days`) |
| Session cookie | Name `twines_session`; `HttpOnly`; `SameSite=Lax`; `Path=/`; `Secure` when `NODE_ENV === "production"`; `Max-Age` 7 days. Cleared with the same attributes and `Max-Age=0` on sign-out. | `src/infrastructure/auth/session-cookie.ts:14,36,40`; `src/infrastructure/http/auth-handlers.ts:15-17` | `tests/unit/infrastructure/auth/session-cookie.test.ts:69` (`sets an httpOnly, SameSite=Lax cookie on the whole site for 7 days (AUTH-09)`), `:83` (`adds Secure when asked, which production does`), `:93` (`expires the cookie immediately with the same attributes`); `tests/e2e/api-security.spec.ts:125` (`AUTH-09 the session cookie is HttpOnly and SameSite=Lax`, checks the raw `Set-Cookie` and the browser's stored cookie) |
| Session expiry and revocation | Absolute 7-day expiry checked on every lookup (`expiresAt > now`); sign-out deletes the session row; the cookie from a signed-out session is rejected. No rotation and no idle timeout (see SEC-07). | `src/application/auth/start-session.ts:3`; `src/infrastructure/repositories/session-repository.ts:14-24`; `src/application/auth/sign-out.ts` | `tests/unit/application/auth/sign-in.test.ts:300` (`deletes the session on sign-out so the old token is unauthenticated`), `:328` (`returns null once the session has expired`); `tests/e2e/auth.spec.ts:78` (`AUTH-12 after sign-out the old session cookie is treated as unauthenticated at page level`); `tests/integration/identity-repositories.test.ts` (`does not return a session that is expired or unknown`, `invalidates a session on delete and ignores unknown hashes`) |
| Brute-force protection | Per normalized email (case and spacing folded), whether or not the account exists: 5 consecutive failures lock the email for 15 minutes; the correct password is refused while locked and is not even checked; a successful sign-in resets the counter. Failures are counted atomically (transaction plus database-side increment). Not per IP (see SEC-01, SEC-02). | `src/application/auth/sign-in.ts:15-16,52-57,64`; `src/infrastructure/repositories/login-throttle-repository.ts:21-42`; `prisma/schema.prisma:32-36` | `tests/unit/application/auth/sign-in.test.ts:125,143,157,166,176,193,247-280` (`locks the email for 15 minutes at the 5th consecutive failure`, `refuses even the correct password while locked...`, `locks an unknown email too, so the lockout does not reveal which accounts exist`, `keys the throttle by normalized email...`, `counts every parallel failure...`, lock expiry cases); `tests/integration/identity-repositories.test.ts` (`does not lose any of 10 concurrent failures for one email`); `tests/unit/infrastructure/http/auth-handlers.test.ts:178,189` (`AUTH-08 answers 401 with the same generic message...`, `AUTH-10 answers 429 once the email is locked, even for the correct password`); `tests/e2e/auth.spec.ts:63` (`AUTH-10 the sixth sign-in is locked out after five failures, even with the correct password`) |
| CSRF defense | Every mutating method (anything but GET/HEAD/OPTIONS) must carry an `Origin` header equal to the app origin: `APP_ORIGIN` when set (a malformed value matches nothing, so writes are refused), else the request URL's origin. Applied to sign-up, sign-in, sign-out and every guarded mutating API route, before the session is resolved. Complemented by `SameSite=Lax`. | `src/infrastructure/http/origin-check.ts:3,11-19,26-31`; `src/infrastructure/http/auth-handlers.ts:34,45,56`; `src/infrastructure/http/guard.ts:32` | `tests/unit/infrastructure/http/origin-check.test.ts:16-80` (`rejects a %s without an Origin header`, `rejects a foreign origin`, `compares the whole origin: scheme, host and port`, `rejects the opaque origin...`, `compares against APP_ORIGIN...`, `refuses mutating requests when APP_ORIGIN is not a valid URL instead of guessing`); `tests/unit/infrastructure/http/auth-handlers.test.ts:130,140,208,244,254`; `tests/unit/infrastructure/http/vehicle-handlers.test.ts:111,127` (`refuses a foreign Origin with 403 on every mutating endpoint and changes nothing`); `tests/e2e/api-security.spec.ts:99` (`origin check: a foreign or missing Origin on a mutating call is refused with 403 and changes nothing`, covers `https://evil.example`, `null` and no header, including sign-in) |
| Authentication on every endpoint | The guard resolves the session first and answers 401 for no cookie or an unknown/forged/expired cookie. | `src/infrastructure/http/guard.ts:19-23,26-36` | `tests/unit/infrastructure/http/vehicle-handlers.test.ts:88,96` (`%s answers 401 without a session cookie`, `%s answers 401 for a cookie that matches no session`); `tests/unit/infrastructure/http/technician-handlers.test.ts` (AUTH-14); `tests/e2e/api-security.spec.ts:8` (`AUTH-14 anonymous calls to the vehicle and technician APIs are answered with 401`) |
| Page protection | `proxy.ts` redirects page requests without any session cookie to `/sign-in` (fast path; matcher `/vehicles/:path*`, `/technician/:path*`). The real check is `requireUser()` in the `vehicles` and `technician` layouts and in every page, which rejects forged or expired cookies. | `src/proxy.ts:9-17`; `src/infrastructure/auth/current-user.ts:19-23`; `src/app/vehicles/layout.tsx:6`; `src/app/technician/layout.tsx:6` | `tests/unit/proxy.test.ts:12,22,27,37` (`AUTH-13` redirect cases and matcher scope); `tests/e2e/auth.spec.ts:97` (`AUTH-13 an anonymous visitor is redirected to sign-in`), `:78` (forged/expired cookie at page level) |
| Authorization by role | Owner-only use cases (`loadOwnedVehicle`: technician gets `Forbidden`) and technician-only use cases (plate search, record service: owner gets `Forbidden`); owner-only and technician-only pages call `forbidden()` and answer a real HTTP 403. | `src/application/vehicles/owned-vehicle.ts:15`; `src/application/technician/find-vehicle-by-plate.ts:20`; `src/application/technician/record-service.ts:22`; `src/app/technician/page.tsx:12`; `src/app/vehicles/new/page.tsx` and `[id]/edit/page.tsx` (`if (user.role !== "owner") forbidden()`); `next.config.ts:6` (`authInterrupts`) | `tests/unit/application/technician/find-vehicle-by-plate.test.ts:49` (`AUTH-15 refuses an owner with Forbidden, even for a plate that exists`); `tests/unit/application/technician/record-service.test.ts:190`; `tests/unit/application/vehicles/delete-vehicle.test.ts:50`, `update-vehicle.test.ts:162` (`VEH-17 refuses a technician with Forbidden...`); `tests/unit/infrastructure/http/vehicle-handlers.test.ts:207,321,354,397` (VEH-17); `tests/component/pages/role-pages.test.tsx` (`AUTH-15 forbids an owner with a real 403`, `VEH-17 forbids a technician on the register page with a real 403`, `...on the edit page...`); `tests/component/forbidden.test.tsx`; `tests/unit/next-config.test.ts`; `tests/e2e/api-security.spec.ts:26` (AUTH-15), `:74` (VEH-17) |
| Ownership isolation (no IDOR) | An owner reads, edits, deletes and sets baselines only through `findByIdForOwner(id, actor.id)`; someone else's vehicle gives the same `NotFound` (404) as a nonexistent id, so existence is not disclosed; ownership is checked before validation so invalid input cannot probe for existence. Registration ignores an `ownerId` in the body; the DTO never returns `ownerId`. | `src/application/vehicles/owned-vehicle.ts:16`; `src/application/vehicles/get-vehicle-health.ts:36-40`; `src/infrastructure/http/vehicle-dto.ts:7-19`; `src/application/validation/vehicle.ts` (`vehicleSchema` drops unknown keys) | `tests/unit/application/vehicles/get-vehicle-health.test.ts:89` (`VEH-12 answers NotFound for another owner's vehicle and for an id that does not exist`); `tests/unit/application/vehicles/update-vehicle.test.ts:152,158` (`VEH-13 ...`, `checks ownership before validating, so invalid input cannot probe for existence`); `tests/unit/application/vehicles/delete-vehicle.test.ts:39`; `tests/unit/infrastructure/http/vehicle-handlers.test.ts:161,261,312,345,389` (`ignores ownerId`, VEH-12/13); `tests/e2e/api-security.spec.ts:48` (`VEH-12 and VEH-13 an owner cannot read, edit or delete another owner's vehicle (404) and it stays unchanged`); `tests/component/vehicles/vehicle-list.test.tsx` and `tests/e2e/vehicles.spec.ts` (`VEH-08 an owner sees only their own vehicles`) |
| Role cannot be injected | Sign-up fixes `role: "owner"`; the schema drops unknown keys such as `role`. Technician accounts exist only through the seed. | `src/application/auth/sign-up.ts:26` (`role: "owner"`); `src/application/validation/auth.ts:27`; technician accounts: `prisma/seed-database.ts:51` | `tests/unit/application/auth/sign-up.test.ts` (`AUTH-06 ignores a role supplied in the input`); `tests/unit/infrastructure/http/auth-handlers.test.ts:94` (`AUTH-06 ignores a role in the request`) |
| Input validation | zod 4.6.7 schemas on every body: email trimmed, lower-cased and checked with `z.email`; plate `^[A-Z0-9-]+$`, 1-8 characters; make/model at most 50; year 1990 to next year; mileage integers 0 to 1,000,000; dates must be real calendar dates not in the future; `bodyType` and `partId` enums; unreadable JSON becomes `undefined` and a 400. No length cap on the email and no request-body size cap in the handlers (see SEC-10). | `src/application/validation/auth.ts:12-27`; `src/application/validation/vehicle.ts:6-135`; `src/infrastructure/http/guard.ts:9-11` | `tests/unit/application/validation/vehicle.test.ts` (47 cases, including `rejects ... AB C, AB_1, ABC%, A*B, ABC;--, <b>, ÁBC-1`); `tests/unit/application/auth/sign-up.test.ts` (`reports every invalid field at once`, `rejects missing or non-object input as a form-level error`); `tests/unit/infrastructure/http/technician-handlers.test.ts` (`ignores extra body keys...`, negative and infinite mileage); component forms tests |
| SQL injection | All data access uses the Prisma query API (parameterized). No `$queryRaw`, `$executeRaw` or their `Unsafe` variants appear anywhere in `src/` (only the generated client declares them: `src/generated/prisma/internal/class.ts`) or in `prisma/`. | repository files in `src/infrastructure/repositories/*.ts` (grep result: no raw query use) | No test sends SQL metacharacters to the database. Plate validation rejects `ABC;--` (`tests/unit/application/validation/vehicle.test.ts`). Dedicated injection test: none. |
| XSS | React escaping; the only `dangerouslySetInnerHTML` is the theme boot script, a constant string with no interpolated data. | `src/app/layout.tsx:18`; `src/components/brand/theme/theme-boot-script.ts:1-25` | `tests/unit/brand/theme-boot-script.test.ts` (runs the exact script bytes against fake browser objects). No CSP in place (see SEC-05). |
| Error leakage | Application errors carry their own safe message; any other error is logged server-side with `console.error` and answered with a generic `Internal server error` 500. The 429 body does not include the lock end time. Password hash never leaves the application layer (`PublicUser`). | `src/infrastructure/http/handle.ts:25-30`; `src/application/auth/public-user.ts:4`; `src/application/errors.ts:48-52` | `tests/unit/infrastructure/http/handle.test.ts:78` (`maps unknown failures to a generic 500 that leaks nothing and logs the cause`), `:71` (429); `tests/unit/application/auth/sign-in.test.ts:67`, `tests/unit/application/auth/sign-up.test.ts` (`never exposes / returns only the public fields, never the password hash`) |
| Secrets handling | `.env` and `.env.*` are git-ignored (only `.env.example` is tracked), as are `*.db` files; the seed accounts' passwords come from `SEED_TECH_PASSWORD` and `SEED_OWNER_PASSWORD` (8 to 72 bytes, never echoed in errors); no password or secret is in the repository; the e2e run generates random passwords per run, held only in the environment. `TWINES_FIXED_TODAY` is honored only when `NODE_ENV` is `development` or `test`. | `.gitignore` (`.env`, `.env.*`, `!.env.example`, `*.db`); `prisma/seed-database.ts:22-37`; `playwright.config.ts:13-18,46-50`; `src/infrastructure/auth/clock.ts:34`; `src/infrastructure/db.ts:9-11` | `tests/unit/seed/seed-passwords.test.ts` (7 cases: missing, empty, under 8, over 72 bytes, `never puts a password in the error message`); `tests/unit/infrastructure/auth/clock.test.ts` (`ignores TWINES_FIXED_TODAY unless NODE_ENV is exactly development or test`); `tests/integration/seed.test.ts` (`hashes the passwords with the real hasher and never stores them`). `twines/.env.example` was not read (access denied by the session permissions): its content is `unknown`. |
| Third-party requests | No model, decoder or font is fetched from another origin. | `src/components/vehicle-health/assets/load-vehicle-assets.ts` (meshopt only, no remote decoder) | `tests/e2e/health-view.spec.ts` (`ASSET-38 ... every model and decoder request of the Corolla page goes to the application's own origin`); `tests/unit/vehicle-assets/load-vehicle-assets.test.ts`; `tests/component/vehicle-health/scene-lighting.test.tsx` |
| Security headers | None configured (see SEC-05). | `next.config.ts:3-9` holds only `experimental.authInterrupts`; no `headers()` anywhere in `src/` | No test. |
| Logging and monitoring | Only `console.error` for unexpected 500s. No log of failed sign-ins, lockouts, 401/403 or origin refusals (see SEC-09). | `src/infrastructure/http/handle.ts:28` (the only `console.*` call in `src/` outside generated code) | `tests/unit/infrastructure/http/handle.test.ts:78` (logs the cause). |

## 2. Findings (vulnerabilities and weaknesses)

Rating rule used: risk = impact x likelihood on the MVP as described in the README (local or small deployment, demo data). Ratings are my assessment; no penetration test was run.

### SEC-01 No rate limiting beyond the per-email lockout

- OWASP Top 10 2021: A07 Identification and Authentication Failures (also A04 Insecure Design).
- Evidence: the throttle is keyed only by the email (`prisma/schema.prisma:32-36`, `src/application/auth/sign-in.ts:52-64`). There is no per-IP, per-session or global limit on sign-in, sign-up, the plate search or any other API route; there is no rate-limit code anywhere in `src/` or `next.config.ts`.
- Impact: a password-spraying attacker can try 4 passwords on each of many emails without ever being slowed (each email has its own counter); sign-up and plate search can be called at any rate.
- Likelihood: Media (the endpoints are public once deployed).
- Risk rating: Media.
- Recommendation: add an IP-based (and global) limit at the reverse proxy or in `proxy.ts`/handlers, with exponential backoff and a CAPTCHA after repeated failures; keep the per-email lock.
- Status: accepted for the MVP (spec AUTH-10 only requires the per-email lock; documented in the README as MVP scope).

### SEC-02 Lockout can be abused to deny service to a victim

- OWASP: A04 Insecure Design.
- Evidence: five wrong attempts for any email, with no authentication, lock that email for 15 minutes, and a locked email refuses even the correct password (`src/application/auth/sign-in.ts:52-57`; test `refuses even the correct password while locked`). The same behavior applies to emails with no account, so `LoginThrottle` rows can also be created for arbitrary emails without bound (`login-throttle-repository.ts:21-42`, `prisma/schema.prisma:32-36`; no cleanup code found).
- Impact: a legitimate owner or the technician can be kept out of the app by repeating the attempts every 15 minutes; unbounded growth of the throttle table.
- Likelihood: Media (needs only the victim's email; the seed accounts use predictable emails such as `tech@twines.test`).
- Risk rating: Media.
- Recommendation: key the counter by email plus IP, use progressive delays instead of a hard lock, expire or purge old throttle rows, and add a user notification or unlock path.
- Status: accepted for the MVP (this is the specified behavior of AUTH-10/AUTH-11).

### SEC-03 Account enumeration through sign-up

- OWASP: A07 Identification and Authentication Failures.
- Evidence: sign-up answers 409 `An account with this email already exists` for a registered email (`src/application/auth/sign-up.ts:12,21-23`; spec AUTH-02; tests `AUTH-02 rejects a duplicate email regardless of letter case`). The lookup also skips the bcrypt hash for a duplicate, so response time differs too. Sign-in itself is protected: same generic message `Invalid email or password` and a dummy-hash verification (`sign-in.ts:24,60-61`, e2e `AUTH-08 a wrong password and an unknown email give the identical generic message`, `tests/e2e/auth.spec.ts:46`).
- Impact: an attacker can learn which emails are registered, at an unlimited rate (see SEC-01).
- Likelihood: Alta (trivial to do), but the impact is limited to email disclosure.
- Risk rating: Baja.
- Recommendation: answer sign-up identically and send a confirmation email (needs email infrastructure), or limit the rate.
- Status: accepted for the MVP (required by AUTH-02; sign-in enumeration is mitigated).

### SEC-04 No limit on expensive work: bcrypt cost 12 on public endpoints

- OWASP: A04 Insecure Design (resource exhaustion).
- Evidence: sign-up hashes a password with cost 12 on every valid request (`src/infrastructure/auth/bcrypt-hasher.ts:4,10-12`, `sign-up.ts:26`); sign-in also runs a cost-12 verification per attempt, including for unknown emails. `bcryptjs` is pure JavaScript, so hashing is CPU work inside the application's own Node.js process; no concurrency or rate control exists. The cost of one hash on this hardware was not measured: unknown.
- Impact: a flood of valid sign-up or sign-in requests can saturate the CPU and slow every user.
- Likelihood: Baja to Media.
- Risk rating: Media.
- Recommendation: rate limiting (SEC-01) and, if load grows, the native `bcrypt` or `argon2` implementation.
- Status: open.

### SEC-05 No HTTP security headers

- OWASP: A05 Security Misconfiguration.
- Evidence: `next.config.ts:3-9` sets only `experimental.authInterrupts`; no `headers()` function or middleware adds `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options` / `frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy` or `Permissions-Policy` (grep of `src/` and `next.config.ts` found none). `poweredByHeader` is left at the Next.js default (the `X-Powered-By` header is probably sent; not verified at runtime). The inline theme boot script (`src/app/layout.tsx:18`) would need a nonce or hash when a CSP is added.
- Impact: the app can be framed; no browser-side defense in depth against XSS; no HSTS downgrade protection. In practice `SameSite=Lax` cookies are not sent inside cross-site frames, which largely neutralizes clickjacking of signed-in actions (the delete, sign-out and part-service buttons); the public sign-in and sign-up forms can still be framed. React escaping covers XSS today.
- Likelihood: Baja to Media.
- Risk rating: Baja (an automated scanner would flag the missing headers as Media).
- Recommendation: add the headers in `next.config.ts` `headers()` (or `proxy.ts`), with a CSP using a nonce for the boot script, `frame-ancestors 'none'`, HSTS in production, `X-Content-Type-Options: nosniff`, `Referrer-Policy`; set `poweredByHeader: false`.
- Status: open.

### SEC-06 `Secure` cookie flag depends only on `NODE_ENV`

- OWASP: A02 Cryptographic Failures / A05 Security Misconfiguration.
- Evidence: `secure: process.env.NODE_ENV === "production"` (`src/infrastructure/http/auth-handlers.ts:16`). The flag is unit-tested (`session-cookie.test.ts:83`) but the e2e test asserts only `HttpOnly` and `SameSite=Lax` (`tests/e2e/api-security.spec.ts:125-140`); the production build served over plain `http://localhost:3200` in the e2e run therefore sets `Secure` and works only because browsers treat localhost as a secure context. No HTTPS redirect or HSTS exists in the app.
- Impact: if a deployment runs `NODE_ENV=production` over HTTP, or HTTPS is not enforced, the cookie travels or is accepted insecurely; the opposite misconfiguration breaks sign-in for non-localhost HTTP.
- Likelihood: Baja.
- Risk rating: Baja.
- Recommendation: decide the flag from the effective scheme or an explicit setting, enforce HTTPS and HSTS at the proxy, and add an e2e assertion for `Secure`.
- Status: accepted for the MVP (local use).

### SEC-07 Session management is minimal

- OWASP: A07 Identification and Authentication Failures.
- Evidence: fixed absolute 7-day expiry (`src/application/auth/start-session.ts:3`), no sliding or idle timeout and no rotation of an existing session; sign-in creates an additional session without revoking the others; sign-out deletes only the current session (`src/application/auth/sign-out.ts`); expired session rows are never purged (no cleanup code found; they are only ignored by `expiresAt: { gt: now }`, `session-repository.ts:16`); there is no password-change or "sign out everywhere" feature.
- Impact: a stolen cookie stays valid for up to 7 days and cannot be revoked by the user; the sessions table grows.
- Likelihood: Baja (needs a stolen cookie; `HttpOnly` limits XSS theft).
- Risk rating: Baja.
- Recommendation: shorter idle timeout, revoke all sessions on password change, scheduled purge of expired rows, a "sign out everywhere" action.
- Status: accepted for the MVP.

### SEC-08 CSRF protection relies on the `Origin` header only

- OWASP: A01 Broken Access Control (CSRF).
- Evidence: `assertSameOrigin` compares the `Origin` header with `APP_ORIGIN` or the request origin (`src/infrastructure/http/origin-check.ts:26-31`); there is no CSRF token and the JSON endpoints do not check `Content-Type`. All state-changing routes are non-GET and checked first; GET handlers do not mutate. When the app runs behind a TLS-terminating proxy and `APP_ORIGIN` is unset, the expected origin is the internal request origin and mutating requests from the public origin are refused (fail closed; the README `.env` section describes `APP_ORIGIN` for this case).
- Impact: residual risk only with a browser that omits `Origin` on cross-site writes (none of the modern ones) or a misconfigured `APP_ORIGIN`.
- Likelihood: Baja.
- Risk rating: Baja.
- Recommendation: keep as is for the MVP; consider an additional `Sec-Fetch-Site` check or a token if third-party embedding is ever needed.
- Status: mitigated (well tested: unit and e2e, see the table).

### SEC-09 No security event logging or monitoring

- OWASP: A09 Security Logging and Monitoring Failures.
- Evidence: the only `console.*` call in `src/` is `console.error` for unexpected errors (`src/infrastructure/http/handle.ts:28`). Failed sign-ins, lockouts, 401/403 answers and refused origins leave no trace.
- Impact: brute-force or probing activity (SEC-01, SEC-02) would go unnoticed and cannot be investigated.
- Likelihood: Media.
- Risk rating: Baja.
- Recommendation: structured logs for authentication failures, lockouts, refused origins and authorization failures (without secrets), plus an alert threshold.
- Status: open.

### SEC-10 Input size not bounded for email and request bodies

- OWASP: A04 Insecure Design / A05 Security Misconfiguration.
- Evidence: `email` has no `.max()` in `src/application/validation/auth.ts:12-15`; `readJson` parses the whole body (`src/infrastructure/http/guard.ts:9-11`) with no explicit size limit in the handlers (any platform default of the Next.js server is not configured here: unknown). Other fields do have bounds (vehicle fields, plate 8, name 50, password 72 bytes).
- Impact: large payloads cost memory/CPU; very long emails reach the database and the throttle table.
- Likelihood: Baja.
- Risk rating: Baja.
- Recommendation: cap the email length (254) and the body size at the proxy.
- Status: open.

### SEC-11 Password policy is basic

- OWASP: A07 Identification and Authentication Failures.
- Evidence: sign-up requires 8 or more characters with a letter and a digit (`src/application/validation/auth.ts:17-24`); no common-password or breach check; no multi-factor authentication. The seed passwords are held to a weaker rule, only 8 to 72 bytes with no letter/digit requirement (`prisma/seed-database.ts:22-37`), for the technician account that can read every vehicle (VEH-14).
- Impact: weak but policy-compliant passwords are accepted; a weak seed password gives a privileged technician login.
- Likelihood: Media.
- Risk rating: Baja.
- Recommendation: check against a common-password list, apply the sign-up rule to the seed passwords, and add MFA for technicians if the product grows.
- Status: accepted for the MVP.

### SEC-12 Dependency vulnerabilities not assessed here

- OWASP: A06 Vulnerable and Outdated Components.
- Evidence: dependencies are pinned to exact versions in `package.json` (for example `next` 16.4.6, `react` 19.3.0, `prisma` 7.10.1, `zod` 4.6.7, `bcryptjs` 3.0.3, `vitest` 5.1.1, `@playwright/test` 1.65.1). `npm audit` was not run for this review (it is being run separately). Result: `unknown`.
- Impact and likelihood: unknown until the audit is read.
- Risk rating: unknown (to be filled from the audit output).
- Recommendation: run `npm audit` in CI and update on a schedule.
- Status: open (pending the audit).

### Items reviewed and found adequate

- Password storage: bcrypt cost 12 with salt, 72-byte guard, hash never returned.
- Session token storage: only the SHA-256 of a 256-bit random token is persisted.
- Ownership isolation and role checks: enforced in the application layer for the API and in the pages, with unit, integration (repository) and e2e tests; foreign vehicles answer 404.
- SQL injection: no raw SQL; Prisma parameterized queries (no dedicated injection test).
- XSS: no user HTML rendered; the single `dangerouslySetInnerHTML` is a constant script.
- Error leakage: generic 500, safe messages, no stack traces or hashes in responses.
- Secrets: no secret in the repository; seed and e2e passwords come from the environment.

## 3. Summary of findings

| ID | Title | OWASP 2021 | Risk | Status |
|----|-------|------------|------|--------|
| SEC-01 | No rate limiting beyond the per-email lockout | A07 / A04 | Media | accepted for the MVP |
| SEC-02 | Lockout can be abused to deny service | A04 | Media | accepted for the MVP |
| SEC-03 | Account enumeration through sign-up | A07 | Baja | accepted for the MVP |
| SEC-04 | No limit on expensive bcrypt work | A04 | Media | open |
| SEC-05 | No HTTP security headers | A05 | Baja | open |
| SEC-06 | `Secure` cookie flag depends only on `NODE_ENV` | A02 / A05 | Baja | accepted for the MVP |
| SEC-07 | Minimal session management | A07 | Baja | accepted for the MVP |
| SEC-08 | CSRF defense relies on `Origin` only | A01 | Baja | mitigated |
| SEC-09 | No security event logging | A09 | Baja | open |
| SEC-10 | Email and request-body size not bounded | A04 / A05 | Baja | open |
| SEC-11 | Basic password policy, weaker seed policy | A07 | Baja | accepted for the MVP |
| SEC-12 | Dependency vulnerabilities not assessed here | A06 | unknown | open (pending `npm audit`) |

Counts by risk: Alta 0, Media 3 (SEC-01, SEC-02, SEC-04), Baja 8 (SEC-03, SEC-05, SEC-06, SEC-07, SEC-08, SEC-09, SEC-10, SEC-11), unknown 1 (SEC-12). Counts by status: mitigated 1, accepted for the MVP 6, open 5.

Defects already fixed during development that were security-relevant (see `defects.md`): lockout race (`3cc4cd9`), password hash exposure in application results (`3cc4cd9`), bcrypt 72-byte truncation (`3cc4cd9`), pinned test date outside development/test (`371733a`), pre-locked email refused after sign-up (`936f6e2`).
