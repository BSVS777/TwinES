# Defect log

Scope: defects harvested from the git history of `Proyecto PS` (136 commits from 2026-11-19 to 2026-11-28 plus 2 on 2026-12-04, one author account `BSVS777`), the OpenSpec task and verify reports, `docs/testing/manual-tests.md`, and the repository state on 2026-12-04 (HEAD `93724f1`). Every `fix` commit was inspected with `git show --stat` and its diff.

## Method and caveats

- `git log --format="%h %ad %an %s" --date=short | grep -E "^[0-9a-f]+ [0-9-]+ .* fix"` returned 14 lines. 13 are `fix(...)` commits: `371733a`, `3cc4cd9`, `7cc56a8`, `936f6e2`, `afcce67`, `1619cb7`, `97d0809`, `05a7014`, `75e47f6`, `0188c77`, `bffde84`, `b26287d`, `5a1eb6f`. The 14th, `9ef4fb6`, is a `test(e2e)` commit matched only because its subject contains the word `fixed` (`fixed times`).
- Commit dates are author dates (UTC-6). The repository holds no defect tracker, so the detection date equals the fix commit date unless earlier evidence is cited (tasks.md sign-off entries, apply-progress notes, manual-tests.md).
- Git shows ONE author for all commits. The names in `Responsible` follow the team roles given in the course brief (Bernal fixes code; Josué David reports functional and usability findings found by manual or end-to-end testing); they are NOT derived from git authorship. Defects caught by unit or integration tests during development are attributed as reported by Bernal.
- Priority and severity are an assessment from the diff and the commit message; they are not recorded anywhere in the repository.
- `3cc4cd9` holds three defects and `1619cb7` two; each is recorded separately and shares the fix commit.
- Not recorded as defects: `9ef4fb6` is task 16.4 hardening (replaces fixed waits); tasks.md reports three consecutive e2e runs of 103 passed with no flake, so no flaky test was fixed there. `ba4b0a6` (duplicated test removal) and `a7bfb74` (test renames) are not defects. The MVP archive warning W1 (`.env.example` missing the seed variables) was addressed by `fb41c9d` (`chore: document seed and origin env vars`, 2026-11-23); it is documentation and is not recorded here.
- Environment values: OS and Node come from the workstation of this session (Windows 11 Pro 10.0.26200, Node v24.21.0); the README states the project is developed on Node 24. Playwright 1.65.1 and Vitest 5.1.1 come from `twines/package.json`. The Playwright profile is `Desktop Chrome` (default viewport 1280x720, `twines/playwright.config.ts`). Browser name and version of the manual checks are not recorded: unknown.

## Defect records

### DEF-01 Pinned test date honored outside development/test

- **Code:** DEF-01
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200) developer workstation; Node v24.21.0; Vitest 5.1.1 (node/jsdom); no browser; resolution N/A
- **Comments:** Commit 371733a changed 2 files (+16/-12). Not tied to a spec scenario ID (it is the date source of the HLT/MNT rules).
- **Name:** Pinned test date honored outside development/test
- **Description:** `SystemClock.today()` honored the `TWINES_FIXED_TODAY` override whenever `NODE_ENV` was anything other than `production`, including unset or `staging`. A leaked variable would freeze the calendar date and make every part status and due date wrong. The fix honors it only when `NODE_ENV` is exactly `development` or `test` (`src/infrastructure/auth/clock.ts`).
- **Responsible:** Reported by Bernal Santiago Vargas Solís (found while building the clock adapter, covered by unit test); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Application running with `TWINES_FIXED_TODAY=2026-06-15` in the environment and `NODE_ENV` unset or `staging`.
- **Steps to reproduce:**
  1. Build `new SystemClock({ NODE_ENV: "staging", TWINES_FIXED_TODAY: "2026-06-15" }, now)` (or with `NODE_ENV` undefined).
  2. Call `today()`.
- **Expected result:** The real Costa Rica date is returned unless `NODE_ENV` is exactly `development` or `test`.
- **Obtained result:** The pinned date (2026-06-15) was returned for `staging` or unset `NODE_ENV` (old check: `fixed && NODE_ENV !== "production"`).
- **Priority:** Media
- **Severity:** Menor
- **Detection date:** 2026-11-19 (commit date; no earlier evidence)
- **Fix commit + date:** `371733a` 2026-11-19 22:58
- **Regression test:** `twines/tests/unit/infrastructure/auth/clock.test.ts` (`honors TWINES_FIXED_TODAY when NODE_ENV is %s`, `ignores TWINES_FIXED_TODAY unless NODE_ENV is exactly development or test`)
- **Status:** Cerrado

### DEF-02 Parallel wrong guesses could slip under the sign-in lockout limit

- **Code:** DEF-02
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; Vitest 5.1.1 integration project against SQLite (better-sqlite3 adapter); no browser; resolution N/A
- **Comments:** Security control (brute-force protection). The same commit also fixes the password hash exposure and the 72-byte limit, recorded as separate defects.
- **Name:** Parallel wrong guesses could slip under the sign-in lockout limit
- **Description:** Failed sign-ins were counted with a read-modify-write in the application layer (`previousFailures + 1`, then `throttles.save`). Concurrent attempts could read the same count and write the same increment, so a burst of guesses could stay below the 5-failure limit of AUTH-10. The fix adds `recordFailure` (transaction plus database-side increment) to the throttle store (`src/infrastructure/repositories/login-throttle-repository.ts:21-42`).
- **Responsible:** Reported by Bernal Santiago Vargas Solís (unit and integration tests while building sign-in); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** An existing account; the login throttle store is shared by concurrent requests.
- **Steps to reproduce:**
  1. Fire several wrong-password sign-ins for the same email concurrently.
  2. Read the throttle record (`failedCount`, `lockedUntil`).
- **Expected result:** Every failure is counted; the 5th locks the email for 15 minutes (AUTH-10).
- **Obtained result:** Concurrent failures could overwrite each other's count, so the count could end below the number of guesses and the lock could be missed.
- **Priority:** Alta
- **Severity:** Mayor
- **Detection date:** 2026-11-19 (commit date; the commit message describes the race; no earlier evidence)
- **Fix commit + date:** `3cc4cd9` 2026-11-19 22:58
- **Regression test:** `twines/tests/integration/identity-repositories.test.ts` (`does not lose any of 10 concurrent failures for one email`, `locks for 15 minutes when the count reaches 5 and not before`, `counts an expired lock as zero: the next failure starts a fresh count`); `twines/tests/unit/application/auth/sign-in.test.ts` (`counts every parallel failure, so a burst of guesses cannot slip under the limit`)
- **Status:** Cerrado

### DEF-03 Password hash could leave the application layer in the sign-in, sign-up and current-user results

- **Code:** DEF-03
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200) developer workstation; Node v24.21.0; Vitest 5.1.1 (node/jsdom); no browser; resolution N/A
- **Comments:** Latent: caught before any endpoint existed. Severity Mayor because of what it would have exposed; priority Media because it was never reachable.
- **Name:** Password hash could leave the application layer in the sign-in, sign-up and current-user results
- **Description:** `signIn`, `signUp` and `getCurrentUser` returned the full `User`, including `passwordHash`. No HTTP handler existed yet at that commit (the auth handlers arrived in `3356ed0`), so it never reached a response, but any handler returning the object would have exposed the hash. The fix adds `PublicUser` and `toPublicUser` (id, email, role only; `src/application/auth/public-user.ts`).
- **Responsible:** Reported by Bernal Santiago Vargas Solís (unit tests while building auth); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Existing account.
- **Steps to reproduce:**
  1. Call `signIn` (or `signUp`, `getCurrentUser`) with valid input.
  2. Inspect the returned `user` object.
- **Expected result:** Only `id`, `email` and `role` are returned.
- **Obtained result:** The returned user carried `passwordHash` and `createdAt`.
- **Priority:** Media
- **Severity:** Mayor
- **Detection date:** 2026-11-19 (commit date; no earlier evidence)
- **Fix commit + date:** `3cc4cd9` 2026-11-19 22:58
- **Regression test:** `twines/tests/unit/application/auth/sign-in.test.ts` (`never exposes the password hash on the signed-in user`); `twines/tests/unit/application/auth/sign-up.test.ts` (`returns only the public fields, never the password hash`)
- **Status:** Cerrado

### DEF-04 Passwords longer than 72 bytes were truncated by bcrypt on sign-in

- **Code:** DEF-04
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200) developer workstation; Node v24.21.0; Vitest 5.1.1 (node/jsdom); no browser; resolution N/A
- **Comments:** Severity Menor: it needs a password of 72 bytes or more, so real-world exposure is small.
- **Name:** Passwords longer than 72 bytes were truncated by bcrypt on sign-in
- **Description:** bcrypt ignores everything past 72 bytes. Sign-up already rejected longer passwords, but sign-in verified them as given, so a longer password sharing the first 72 bytes of the real one could match. The fix refuses such a password as an ordinary failure, without hashing it, and counts it toward the lockout (`src/application/auth/sign-in.ts:60-61`, `exceedsPasswordLimit` in `src/application/validation/auth.ts:4-9`).
- **Responsible:** Reported by Bernal Santiago Vargas Solís; fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Account whose password is at least 72 bytes long.
- **Steps to reproduce:**
  1. Sign in with the real password followed by extra characters (total over 72 bytes).
- **Expected result:** Rejected with the generic `Invalid email or password`.
- **Obtained result:** Verification used only the first 72 bytes, so the longer password could be accepted.
- **Priority:** Media
- **Severity:** Menor
- **Detection date:** 2026-11-19 (commit date; no earlier evidence)
- **Fix commit + date:** `3cc4cd9` 2026-11-19 22:58
- **Regression test:** `twines/tests/unit/application/auth/sign-in.test.ts` (`fails as the generic Unauthorized without calling the hasher`, `counts toward the lockout like any other failure`, `measures bytes, not characters: 37 two-byte characters are over the limit`, `still checks a password of exactly 72 bytes`)
- **Status:** Cerrado

### DEF-05 Sign-out answered 500 in the production runtime

- **Code:** DEF-05
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; Chromium via Playwright 1.65.1 (Desktop Chrome profile); production build served by `next start` on port 3200; viewport 1280x720 (default of the profile)
- **Comments:** The e2e AUTH-12 case was added the next day (2026-11-20, commit 4df762f).
- **Name:** Sign-out answered 500 in the production runtime
- **Description:** `readSessionToken` wrapped the incoming request in `new NextRequest(request)`. Next.js already passes its own request class to route handlers, and constructing a `NextRequest` from it throws in the production runtime, so POST /api/auth/sign-out returned 500 and the session was not ended (AUTH-12). The fix uses the request's parsed cookies when present (`src/infrastructure/auth/session-cookie.ts:20-29`).
- **Responsible:** Reported by Josué David Solís Gamboa (found running the production runtime); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Signed-in owner; app built with `next build` and served with `next start`.
- **Steps to reproduce:**
  1. Sign in.
  2. Click Sign out (POST /api/auth/sign-out with the session cookie).
- **Expected result:** 204, cookie cleared, session deleted (AUTH-12).
- **Obtained result:** 500 Internal Server Error; the session stayed valid.
- **Priority:** Alta
- **Severity:** Mayor
- **Detection date:** 2026-11-19 (commit date; the commit message states the symptom)
- **Fix commit + date:** `7cc56a8` 2026-11-19 23:06
- **Regression test:** `twines/tests/unit/infrastructure/auth/session-cookie.test.ts` (`reads from its cookies instead of building a second request from it`); browser level: `twines/tests/e2e/auth.spec.ts` (`AUTH-12 after sign-out the old session cookie is treated as unauthenticated at page level`)
- **Status:** Cerrado

### DEF-06 A pre-locked email made sign-up fail with 429 right after the account was created

- **Code:** DEF-06
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200) developer workstation; Node v24.21.0; Vitest 5.1.1 (node/jsdom); no browser; resolution N/A
- **Comments:** Also shows that the lockout is keyed by email, not by IP (see security.md).
- **Name:** A pre-locked email made sign-up fail with 429 right after the account was created
- **Description:** Sign-up started the new account's session by calling `signIn`. Failed attempts are counted per email even when no account exists, so guesses made against an email before it was registered left a lock behind and the new user was refused with 429 immediately after sign-up. The fix adds `signUpWithSession` and `startSession`: no credential or throttle checks, and the stale throttle is reset (`src/application/auth/sign-up-with-session.ts`).
- **Responsible:** Reported by Bernal Santiago Vargas Solís (unit test); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** An email with 5 failed sign-in attempts recorded before any account exists (locked for 15 minutes).
- **Steps to reproduce:**
  1. Fail sign-in 5 times for an unregistered email.
  2. Sign up with that email and a valid password.
- **Expected result:** Account created, 201, session cookie set (AUTH-01).
- **Obtained result:** The account was created but the automatic sign-in was refused with 429 (locked).
- **Priority:** Media
- **Severity:** Menor
- **Detection date:** 2026-11-20 (commit date; no earlier evidence)
- **Fix commit + date:** `936f6e2` 2026-11-20 00:01
- **Regression test:** `twines/tests/unit/application/auth/sign-up-with-session.test.ts` (`AUTH-01 still succeeds when the email was locked by failed attempts before the account existed`); `twines/tests/unit/infrastructure/http/auth-handlers.test.ts` (`AUTH-01 signs up and sets the cookie even when the email was locked by earlier failed sign-ins`)
- **Status:** Cerrado

### DEF-07 Reading the session cookie consumed the request body

- **Code:** DEF-07
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200) developer workstation; Node v24.21.0; Vitest 5.1.1 (node/jsdom); no browser; resolution N/A
- **Comments:** Source: `openspec/changes/archive/2026-11-20-twines-mvp/apply-progress.md` line 103.
- **Name:** Reading the session cookie consumed the request body
- **Description:** After the 7cc56a8 fix, `readSessionToken` still wrapped a plain `Request` with `new NextRequest(request)`, which consumed its body. A handler that read the cookie first could no longer parse its JSON body. The fix copies only URL and headers (`session-cookie.ts:25-29`).
- **Responsible:** Reported by Bernal Santiago Vargas Solís (unit test, apply-progress notes); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Authenticated POST/PATCH with a JSON body.
- **Steps to reproduce:**
  1. Create `new Request(url, { method: "POST", headers: { cookie: "twines_session=abc123" }, body: JSON.stringify({ plate: "ABC-123" }) })`.
  2. Call `readSessionToken(request)`, then `await request.json()`.
- **Expected result:** Token `abc123` is returned and the body is still readable.
- **Obtained result:** The body was already consumed, so `request.json()` failed and every guarded mutating call would have answered 400.
- **Priority:** Alta
- **Severity:** Mayor
- **Detection date:** 2026-11-20 (apply-progress.md: an extra RED test found a real bug)
- **Fix commit + date:** `afcce67` 2026-11-20 00:12
- **Regression test:** `twines/tests/unit/infrastructure/auth/session-cookie.test.ts` (`leaves the body of a plain Request unread so the handler can still parse it`)
- **Status:** Cerrado

### DEF-08 A stale read could lower the stored odometer (lost update on mileage)

- **Code:** DEF-08
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; Vitest 5.1.1 integration project against SQLite (better-sqlite3 adapter); no browser; resolution N/A
- **Comments:** Commit changed 13 files (+378/-48).
- **Name:** A stale read could lower the stored odometer (lost update on mileage)
- **Description:** The mileage rollback check (VEH-09: the odometer never goes back) ran before the write. Two concurrent edits, or a service plus an edit, could pass the check on an old value and the last write would lower the stored mileage; a technician service also took the baseline mileage from the earlier read. The fix makes the check part of the write (`currentMileageKm: { lte: new }` in the update condition) and reads the vehicle inside the transaction (`src/infrastructure/repositories/vehicle-repository.ts`).
- **Responsible:** Reported by Bernal Santiago Vargas Solís (integration tests); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Vehicle with mileage 50,000 km; two concurrent writes (owner edit and technician service) with readings 60,000 and 55,000.
- **Steps to reproduce:**
  1. Read the vehicle in both flows.
  2. Write 60,000 km, then write 55,000 km using the older read.
- **Expected result:** The second write is refused with `Mileage cannot be lower than the current value` and the stored value stays 60,000 (VEH-09).
- **Obtained result:** The 55,000 km write could land last and lower the odometer.
- **Priority:** Alta
- **Severity:** Mayor
- **Detection date:** 2026-11-20 (commit date; the commit message describes the race; no earlier evidence)
- **Fix commit + date:** `1619cb7` 2026-11-20 01:03
- **Regression test:** `twines/tests/integration/vehicle-repository.test.ts` (`VEH-09 refuses a value below the stored one even when the caller read the old value earlier`, `never ends below the highest reading when writes race`, `never ends below the highest reading when services and edits race`); `twines/tests/unit/application/technician/record-service.test.ts`; `twines/tests/unit/application/vehicles/update-vehicle.test.ts`
- **Status:** Cerrado

### DEF-09 Technician plate search accepted input that no registered plate could have

- **Code:** DEF-09
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200) developer workstation; Node v24.21.0; Vitest 5.1.1 (node/jsdom); no browser; resolution N/A
- **Comments:** Related scenarios: VEH-14, VEH-15.
- **Name:** Technician plate search accepted input that no registered plate could have
- **Description:** `plateSearchSchema` only trimmed and uppercased, so any text, length or character reached the lookup. It now shares `plateField()` with registration (1 to 8 letters, digits or hyphens; `src/application/validation/vehicle.ts:52-61`). Prisma parameterizes the query, so this was input hygiene rather than SQL injection.
- **Responsible:** Reported by Bernal Santiago Vargas Solís; fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Signed in as technician.
- **Steps to reproduce:**
  1. Search the plate `ABC;--`, `<b>` or a string of 50 characters.
- **Expected result:** 400 with `Plate can only have letters, digits and hyphens` or the length message, and no lookup.
- **Obtained result:** The raw value reached the lookup and was answered with 404.
- **Priority:** Baja
- **Severity:** Menor
- **Detection date:** 2026-11-20 (commit date; no earlier evidence)
- **Fix commit + date:** `1619cb7` 2026-11-20 01:03
- **Regression test:** `twines/tests/unit/application/validation/vehicle.test.ts` (rejects `ABC;--`, `<b>`, `ÁBC-1`; `accepts exactly what registration accepts, so a registered plate is always searchable`); `twines/tests/unit/application/technician/find-vehicle-by-plate.test.ts` (`rejects a plate no registration could hold, before looking it up`); `twines/tests/unit/infrastructure/http/technician-handlers.test.ts` (`answers 400 for a plate no registration could hold`)
- **Status:** Cerrado

### DEF-10 Engine-bay parts cluster in the 3D view (usability observation)

- **Code:** DEF-10
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; desktop browser with WebGL (name and version not recorded in the repository: unknown); app window about 1280x900 (manual-tests.md M-9/M-12)
- **Comments:** The observation text in manual-tests.md was not updated after the drill-down; it may still hold for the primitive fallback model (flat hotspots). Status Cerrado is my reading of the code, not a recorded sign-off.
- **Name:** Engine-bay parts cluster in the 3D view (usability observation)
- **Description:** Engine oil, oil filter, air filter, spark plugs, coolant and battery sit close together under the hood in the original single-view 3D model, so their markers overlap or are hard to hit while the model turns. Workaround at the time: the parts list or the Tab key.
- **Responsible:** Reported by Josué David Solís Gamboa (manual usability observation); no fix assigned. Mitigation implemented by Bernal Santiago Vargas Solís.
- **Preconditions:** Vehicle health page with the original 3D model (MVP viewer).
- **Steps to reproduce:**
  1. Open `TWN-ORG`.
  2. Try to click the engine oil marker while the model rotates.
- **Expected result:** Each part marker is individually clickable.
- **Obtained result:** Markers overlap; some are hard to hit.
- **Priority:** Baja
- **Severity:** Menor
- **Detection date:** 2026-11-20 (recorded in `docs/testing/manual-tests.md`, commit `edb2899`; archived as S4 in the MVP archive report)
- **Fix commit + date:** No dedicated fix commit. Mitigated by the drill-down feature: `3c36267` 2026-11-28 (the overview shows system pills instead of the six engine parts) and `bffde84` 2026-11-28 (anchors at least 15 cm apart)
- **Regression test:** `twines/tests/unit/vehicle-assets/manifest-integrity.test.ts` (`keeps the hotspots of the parts of one assembly at least 15 cm apart, so each part can be clicked with the mouse`); `twines/tests/unit/vehicle-assets/part-interaction.test.ts`
- **Status:** Cerrado

### DEF-11 Vehicle registered without baselines shows every part red (usability observation)

- **Code:** DEF-11
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; desktop browser with WebGL (name and version not recorded in the repository: unknown); app window about 1280x900 (manual-tests.md M-9/M-12)
- **Comments:** Documented design decision, not a defect against the spec; kept open as a usability finding.
- **Name:** Vehicle registered without baselines shows every part red (usability observation)
- **Description:** By VEH-05 the default baseline is mileage 0 on the purchase date, the conservative assumption that the vehicle was never serviced, so a used vehicle looks overdue until the owner enters the real last services in the Service baselines section of the edit page.
- **Responsible:** Reported by Josué David Solís Gamboa (manual usability observation); no code owner assigned.
- **Preconditions:** Owner registers a used vehicle with a high mileage and no baselines.
- **Steps to reproduce:**
  1. Register a vehicle with a high mileage and an old purchase date.
  2. Open its health page.
- **Expected result:** Statuses reflect the real service history.
- **Obtained result:** All parts are red until the baselines are edited (expected by VEH-05, but surprising to a new user).
- **Priority:** Baja
- **Severity:** Menor
- **Detection date:** 2026-11-20 (`docs/testing/manual-tests.md`, commit `edb2899`)
- **Fix commit + date:** None (by specification)
- **Regression test:** None specific. VEH-05 is guarded by `twines/tests/unit/application/vehicles/register-vehicle.test.ts` (`VEH-05 creates all 8 baselines at 0 km on the purchase date`), which would have to change if the default changes.
- **Status:** Abierto

### DEF-12 Unselected body type shows a long validation message instead of a short required message (usability observation)

- **Code:** DEF-12
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; desktop browser with WebGL (name and version not recorded in the repository: unknown); app window about 1280x900 (manual-tests.md M-9/M-12)
- **Comments:** Not re-checked in the running app on 2026-12-04; status taken from manual-tests.md and the unchanged validation code.
- **Name:** Unselected body type shows a long validation message instead of a short required message (usability observation)
- **Description:** Leaving the body type unselected on the registration form reports `Body type must be sedan, hatchback, suv or pickup` instead of a `required` message (`src/application/validation/vehicle.ts:75`). The message is correct but unfriendly.
- **Responsible:** Reported by Josué David Solís Gamboa (manual usability observation).
- **Preconditions:** Owner on `/vehicles/new`.
- **Steps to reproduce:**
  1. Fill every field except Body type.
  2. Submit.
- **Expected result:** `Body type is required`.
- **Obtained result:** `Body type must be sedan, hatchback, suv or pickup`.
- **Priority:** Baja
- **Severity:** Cosmética
- **Detection date:** 2026-11-20 (`docs/testing/manual-tests.md`, commit `edb2899`)
- **Fix commit + date:** None
- **Regression test:** None for this wording (`twines/tests/unit/application/validation/vehicle.test.ts` covers the enum rejection).
- **Status:** Abierto

### DEF-13 Access denied (403) page has no app header or sign-out button (usability observation)

- **Code:** DEF-13
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; desktop browser with WebGL (name and version not recorded in the repository: unknown); app window about 1280x900 (manual-tests.md M-9/M-12)
- **Comments:** `forbidden.tsx` has not changed since `46f204a` (git log of the file).
- **Name:** Access denied (403) page has no app header or sign-out button (usability observation)
- **Description:** The page rendered by `forbidden()` (`src/app/forbidden.tsx`) is a bare `<main>` with inline padding: no app header, no application shell and no sign-out button. The `Back to start` link leads to the user's own start page.
- **Responsible:** Reported by Josué David Solís Gamboa (manual usability observation).
- **Preconditions:** Signed in as owner.
- **Steps to reproduce:**
  1. Open `/technician`.
- **Expected result:** A 403 page inside the application shell, with a sign-out control.
- **Obtained result:** A minimal page without header or sign-out (the 403 status itself is correct).
- **Priority:** Baja
- **Severity:** Menor
- **Detection date:** 2026-11-20 (`docs/testing/manual-tests.md`, commit `edb2899`; the page was added in `46f204a`)
- **Fix commit + date:** None
- **Regression test:** `twines/tests/component/forbidden.test.tsx` and `twines/tests/e2e/api-security.spec.ts` (AUTH-15) guard the 403 and the message, not the missing header.
- **Status:** Abierto

### DEF-14 E2E suite failed with 403 when a developer .env pointed APP_ORIGIN at another port (test-suite defect)

- **Code:** DEF-14
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; Chromium via Playwright 1.65.1 (Desktop Chrome profile); production build served by `next start` on port 3200; viewport 1280x720 (default of the profile)
- **Comments:** Commit changed 1 file (+3). It also confirms that the CSRF origin check works as designed.
- **Name:** E2E suite failed with 403 when a developer .env pointed APP_ORIGIN at another port (test-suite defect)
- **Description:** A developer `.env` setting `APP_ORIGIN` to another port made the CSRF origin check refuse every mutating e2e request with 403. The Playwright web server now receives `APP_ORIGIN` equal to the origin the tests call (`twines/playwright.config.ts`).
- **Responsible:** Reported by Josué David Solís Gamboa (end-to-end run); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** `twines/.env` with `APP_ORIGIN="http://localhost:3000"` while the suite serves on port 3200.
- **Steps to reproduce:**
  1. Create `.env` with `APP_ORIGIN` on port 3000.
  2. Run `npm run test:e2e` (server on 3200).
- **Expected result:** Mutating requests from the tests are accepted.
- **Obtained result:** Every POST/PUT/PATCH/DELETE answered 403 `Cross-origin request refused`.
- **Priority:** Media
- **Severity:** Menor
- **Detection date:** 2026-11-21 (commit message: found running the end-to-end suite)
- **Fix commit + date:** `97d0809` 2026-11-21 11:36
- **Regression test:** `twines/playwright.config.ts` (`env: { APP_ORIGIN: BASE_URL }`); the e2e suite itself fails if it regresses (for example `twines/tests/e2e/auth.spec.ts`, `twines/tests/e2e/vehicles.spec.ts`)
- **Status:** Cerrado

### DEF-15 Theme preference store kept a stale in-memory fallback after a successful read (caught before commit)

- **Code:** DEF-15
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200) developer workstation; Node v24.21.0; Vitest 5.1.1 (node/jsdom); no browser; resolution N/A
- **Comments:** Source: tasks.md line 221 (`A first GREEN run found one real bug through the THEME-18 test`). Which exact test case primes the stale value is not identified in the records: unknown.
- **Name:** Theme preference store kept a stale in-memory fallback after a successful read (caught before commit)
- **Description:** When storage was blocked the store used an in-memory fallback; after a later successful `localStorage` read the fallback kept its old value. `theme-store.readPreference` now records every successful read.
- **Responsible:** Reported by Bernal Santiago Vargas Solís (THEME-18 test); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Storage alternately blocked and available.
- **Steps to reproduce:**
  1. Read the preference while `localStorage` throws.
  2. Make storage available with a different stored value and read again.
- **Expected result:** The newly read value is returned and remembered.
- **Obtained result:** The earlier fallback value was returned.
- **Priority:** Media
- **Severity:** Menor
- **Detection date:** 2026-11-23 (first GREEN run of the THEME-18 test, tasks.md line 221)
- **Fix commit + date:** `c54d03d` 2026-11-23 11:54 (the bug never reached a commit; the fix is inside the feature commit)
- **Regression test:** THEME-18 cases in `twines/tests/component/brand/theme-sync.test.tsx`, `twines/tests/component/brand/theme-toggle.test.tsx` and `twines/tests/unit/brand/theme-boot-script.test.ts`
- **Status:** Cerrado

### DEF-16 E2E brand spec: THEME-33 timing flake and THEME-37 false pass (test-suite defect)

- **Code:** DEF-16
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; Chromium via Playwright 1.65.1 (Desktop Chrome profile); production build served by `next start` on port 3200; viewport 1280x720 (default of the profile)
- **Comments:** Test defects, not product defects. Detection and fix are inside the same development slice.
- **Name:** E2E brand spec: THEME-33 timing flake and THEME-37 false pass (test-suite defect)
- **Description:** THEME-33 read the logo color before the theme attribute changed (3 of 4 repeats failed); THEME-37 treated next/font's own local fallback face as a loaded web font, so it could pass without the font. The first case now polls until the color changes and the second ignores faces whose family contains `Fallback` (`loadedWebFonts`).
- **Responsible:** Reported by Josué David Solís Gamboa (e2e run with repeats); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Production build served on port 3200.
- **Steps to reproduce:**
  1. Run `npx playwright test tests/e2e/brand.spec.ts --repeat-each 4`.
- **Expected result:** Stable results that prove the behavior.
- **Obtained result:** THEME-33 failed in 3 of 4 repeats; THEME-37 could pass without the real font.
- **Priority:** Media
- **Severity:** Menor
- **Detection date:** 2026-11-23 (running `brand.spec.ts --repeat-each 4`, tasks.md line 238)
- **Fix commit + date:** `a509008` 2026-11-23 21:09 (spec corrected in the same slice)
- **Regression test:** `twines/tests/e2e/brand.spec.ts` (THEME-33 and THEME-37 cases; after the fix `brand.spec.ts --repeat-each 4`: 28 passed, per tasks.md)
- **Status:** Cerrado

### DEF-17 Logo wordmark: the T and w were too close and read as Tvvin; icon too detailed at tab size

- **Code:** DEF-17
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Blender 5.2.x for the generator, then the app in a desktop browser with WebGL (name/version unknown); window about 1280x900 (manual-tests.md M-9); Blender render resolution: unknown
- **Comments:** Cosmetic brand defect against THEME-33 and THEME-35.
- **Name:** Logo wordmark: the T and w were too close and read as Tvvin; icon too detailed at tab size
- **Description:** The wordmark's `w` touched the `T` stem so the pair read as `Tvvin`, and the small site icon (needle and hub) was cluttered at tab-icon sizes. The fix widens the T-w spacing and hides the needle and hub at small sizes with a size media query (`src/components/brand/Logo.tsx`, `src/app/icon.svg`).
- **Responsible:** Reported by Josué David Solís Gamboa (visual review); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Logo rendered at header size and as the SVG tab icon.
- **Steps to reproduce:**
  1. Open any page and read the wordmark.
  2. View the tab icon at 16 px.
- **Expected result:** `TwinES` reads cleanly; the icon stays recognizable at small sizes (THEME-33, THEME-35).
- **Obtained result:** A `Tvvin`-like reading and a cluttered small icon.
- **Priority:** Baja
- **Severity:** Cosmética
- **Detection date:** 2026-11-23 (logo approval, task 6.8)
- **Fix commit + date:** `05a7014` 2026-11-23 21:23
- **Regression test:** `twines/tests/component/brand/logo.test.tsx` (THEME-33 `keeps the w clear of the T stem, so the pair no longer reads as Tvvin`); `twines/tests/unit/brand/site-icon.test.ts` (THEME-35); `twines/tests/e2e/brand.spec.ts` (`THEME-35 the served icon drops the needle and the hub at tab-icon sizes and keeps them at larger sizes`)
- **Status:** Cerrado

### DEF-18 Corolla shell read as a retro long-hood coupe with opaque gray glass

- **Code:** DEF-18
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Blender 5.2.x for the generator, then the app in a desktop browser with WebGL (name/version unknown); window about 1280x900 (manual-tests.md M-9); Blender render resolution: unknown
- **Comments:** 3D modeling fix; the automated suite only covers anchors, the shape itself is a manual sign-off (M-1, M-12).
- **Name:** Corolla shell read as a retro long-hood coupe with opaque gray glass
- **Description:** The generated sedan shell had long-hood proportions and opaque gray glass in the viewer. The preset moved the cabin forward (cowl at 1.15 m, windshield rake 30 degrees), and the generator got an arched roof, dark pockets behind the glass and a dark tinted glass material, plus three look guards (cab-forward, roof arch, dark glass interior). The commit also fixed the boolean union that had collapsed the cabin into the body.
- **Responsible:** Reported by Josué David Solís Gamboa (visual review); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Corolla shell (`sedan-corolla`) in the health page.
- **Steps to reproduce:**
  1. Open `TWN-GRN` in the 3D view.
  2. Look at the side profile and the windows.
- **Expected result:** A compact cab-forward sedan with dark tinted glass.
- **Obtained result:** Long hood, retro coupe look and opaque gray glass.
- **Priority:** Media
- **Severity:** Cosmética
- **Detection date:** 2026-11-24 (commit message; in-app review before the Phase 11 sign-off)
- **Fix commit + date:** `75e47f6` 2026-11-24 09:12
- **Regression test:** Blender look guards run by the generator (`twines/tools/blender/twines_gen/looks.py`, exercised by manual check M-10); `twines/tests/unit/vehicle-assets/scene-layout.test.ts` (anchors updated)
- **Status:** Cerrado

### DEF-19 Vehicle too small in the overview stage

- **Code:** DEF-19
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; desktop browser with WebGL (name and version not recorded in the repository: unknown); app window about 1280x900 (manual-tests.md M-9/M-12)
- **Comments:** Refined later by the overview framing fix (commit 5a1eb6f).
- **Name:** Vehicle too small in the overview stage
- **Description:** The overview camera did not fill the stage. It now stands where the car fills about 70 percent of the stage width and refits when the stage is resized until the user moves the camera, bounded by the dolly limits (`three/overview-framing.ts`, `three/CameraRig.tsx`).
- **Responsible:** Reported by Josué David Solís Gamboa (visual review); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Health page of any seeded vehicle with a GLB shell.
- **Steps to reproduce:**
  1. Open `TWN-GRN`.
  2. Compare the car size with the stage; resize the window.
- **Expected result:** The car fills about 70 percent of the stage width and refits on resize.
- **Obtained result:** Car small in the stage; no refit.
- **Priority:** Media
- **Severity:** Cosmética
- **Detection date:** 2026-11-24 (commit date; in-app review in Phase 11)
- **Fix commit + date:** `0188c77` 2026-11-24 09:12
- **Regression test:** `twines/tests/component/vehicle-health/camera-rig.test.tsx` (`frames the vehicle to fill about 70 percent of a desktop stage and keeps it inside a narrow one`, `refits the distance, not the direction, when the stage is resized before the user touches the camera`)
- **Status:** Cerrado

### DEF-20 Facet fold under the headlamp, jagged A-pillar base, no mirrors or door handles

- **Code:** DEF-20
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Blender 5.2.x for the generator, then the app in a desktop browser with WebGL (name/version unknown); window about 1280x900 (manual-tests.md M-9); Blender render resolution: unknown
- **Comments:** Binary GLB changes in the commit; triangle and size budgets stay enforced by the contract check.
- **Name:** Facet fold under the headlamp, jagged A-pillar base, no mirrors or door handles
- **Description:** All shells showed a fold under the front headlamp, jags at the A-pillar base and lacked wing mirrors and door handles; the generic sedan looked like the Corolla. The generator now sweeps the nose and tail in one quarter-ellipse, adds body and cabin stations, mirrors and door handle decals; all eight GLBs were regenerated and re-optimized, and the generic sedan is a boxier three-box.
- **Responsible:** Reported by Josué David Solís Gamboa (visual sign-off); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Any of the eight shells.
- **Steps to reproduce:**
  1. Open the vehicle and look at the lower front corner, the A-pillar base and the sides.
- **Expected result:** Rounded corners, a clean pillar base, mirrors and door handles; the generic sedan distinct from the Corolla.
- **Obtained result:** Fold under the headlamp, jags at the A-pillar, no mirrors or handles.
- **Priority:** Baja
- **Severity:** Cosmética
- **Detection date:** 2026-11-24 (task 15.10 was added by the 2026-11-24 sign-off)
- **Fix commit + date:** `b26287d` 2026-11-28 17:44
- **Regression test:** No dedicated automated test (generator look guards; contract via `npm run assets:check` and `twines/tests/unit/vehicle-assets/asset-contract.test.ts`; manual M-9 and M-12)
- **Status:** Cerrado

### DEF-21 Dark theme: shell paint washed out and the faded ghost shell almost invisible

- **Code:** DEF-21
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; desktop browser with WebGL (name and version not recorded in the repository: unknown); app window about 1280x900 (manual-tests.md M-9/M-12)
- **Comments:** Included although the subject is `feat`, because tasks.md records it as a defect found at sign-off.
- **Name:** Dark theme: shell paint washed out and the faded ghost shell almost invisible
- **Description:** In the dark theme the scene was lit too strongly so the paint looked flat pale gray, and while a system was focused the faded ghost shell nearly vanished. The fix lights the dark scene less and adds a theme-aware ghost opacity in `SCENE_LOOK` without letting the ghost take clicks (VIEW-22 kept).
- **Responsible:** Reported by Josué David Solís Gamboa (visual sign-off); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Dark theme selected; any seeded vehicle.
- **Steps to reproduce:**
  1. Switch to Dark.
  2. Open `TWN-GRN` and click Engine bay.
- **Expected result:** The paint keeps its blue-gray color and the ghost shell outline stays legible (manual M-12).
- **Obtained result:** Flat pale paint and a ghost shell that nearly disappears.
- **Priority:** Media
- **Severity:** Cosmética
- **Detection date:** 2026-11-24 (task 16.9 added by the 2026-11-24 sign-off); 2026-11-28 (task 16.11, sign-off critique)
- **Fix commit + date:** `cae87a0` 2026-11-28 18:15 (a `feat` commit that resolves tasks 16.9 and 16.11)
- **Regression test:** `twines/tests/unit/components/scene-look.test.ts`; `twines/tests/component/vehicle-health/glb-vehicle.test.tsx`; `twines/tests/component/vehicle-health/scene-lighting.test.tsx`
- **Status:** Cerrado

### DEF-22 Engine oil and spark plugs hotspots 4 cm apart: the part underneath could not be clicked

- **Code:** DEF-22
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Blender 5.2.x for the generator, then the app in a desktop browser with WebGL (name/version unknown); window about 1280x900 (manual-tests.md M-9); Blender render resolution: unknown
- **Comments:** Keyboard access (Tab) was not affected; the mouse path was.
- **Name:** Engine oil and spark plugs hotspots 4 cm apart: the part underneath could not be clicked
- **Description:** In the top-down engine-bay focus view the engine-oil and spark-plugs hotspot anchors were about 4 cm apart (the oil part spanned the whole block), so the mouse could not reach the one underneath. The fix moves the filler cap and the dipstick to the side of the bay, regenerates `engine-bay.glb`, and adds a guard: any two part anchors of one assembly must be at least 15 cm apart (generator `looks.assert_assembly_look` and the asset contract `assets:check`).
- **Responsible:** Reported by Josué David Solís Gamboa (visual and manual check); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Vehicle with the engine-bay system (any of the 8 shells).
- **Steps to reproduce:**
  1. Open `TWN-GRN` and click Engine bay.
  2. Try to click the spark plugs hotspot (or the engine oil one).
- **Expected result:** Each of the six engine-bay parts has its own reachable hotspot.
- **Obtained result:** Two hotspots coincided; one could not be clicked with the mouse.
- **Priority:** Alta
- **Severity:** Mayor
- **Detection date:** 2026-11-28 (Phase 13 in-app screenshots, task 16.10)
- **Fix commit + date:** `bffde84` 2026-11-28 16:07
- **Regression test:** `twines/tests/unit/vehicle-assets/manifest-integrity.test.ts` (`keeps the hotspots of the parts of one assembly at least 15 cm apart`, `reports two parts whose hotspots nearly coincide`); `twines/tests/unit/vehicle-assets/asset-contract.test.ts` (`reports two parts whose measured anchors are closer than the hotspot separation`)
- **Status:** Cerrado

### DEF-23 Accessibility: stage not marked busy while loading and the opened system not announced

- **Code:** DEF-23
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; Chromium via Playwright 1.65.1 (Desktop Chrome profile); production build served by `next start` on port 3200; viewport 1280x720 (default of the profile)
- **Comments:** Source: tasks.md, Phase 16 evidence. Included although the subject is `feat`.
- **Name:** Accessibility: stage not marked busy while loading and the opened system not announced
- **Description:** The probe found the stage had no `aria-busy` while loading, and that entering a system moved focus to the back control but nothing told a screen reader which system had opened or how to leave. The fix adds `aria-busy`, a visually hidden polite live region with `focusAnnouncement`, and a focus ring drawn with the focus token on the viewer controls.
- **Responsible:** Reported by Josué David Solís Gamboa (accessibility pass); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** `TWN-GRN` with reduced motion; a screen reader or DOM inspection.
- **Steps to reproduce:**
  1. Load the health page and read the stage attributes while the model loads.
  2. Click Engine bay and read the live region.
- **Expected result:** `aria-busy=true` while loading; a polite announcement naming the opened system and how to leave.
- **Obtained result:** `aria-busy` was null; no announcement.
- **Priority:** Media
- **Severity:** Menor
- **Detection date:** 2026-11-28 (keyboard and screen-reader pass, tasks 16.1 and 16.2, Playwright probe on the production build)
- **Fix commit + date:** `6c75e7b` 2026-11-28 18:08 (a `feat` commit that resolves the findings)
- **Regression test:** `twines/tests/component/vehicle-health/vehicle-3d.test.tsx` (`aria-busy`); `twines/tests/component/vehicle-health/vehicle-3d-drill-down.test.tsx` (live region); `twines/tests/unit/drill-down/system-status.test.ts` (announcement text); `twines/tests/unit/components/viewer-focus-ring.test.ts`; `twines/tests/e2e/drill-down.spec.ts`, `twines/tests/e2e/health-view.spec.ts`
- **Status:** Cerrado

### DEF-24 Overview framing: the car was pushed right and its front clipped by the stage edge

- **Code:** DEF-24
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; desktop browser with WebGL (name and version not recorded in the repository: unknown); app window about 1280x900 (manual-tests.md M-9/M-12)
- **Comments:** The tests were titled VIEW-45 in the fix commit and renamed to the task number in `a7bfb74`; manual check M-12 remains for the look.
- **Name:** Overview framing: the car was pushed right and its front clipped by the stage edge
- **Description:** In the overview of every seeded vehicle the car sat to the right and its front was clipped by the right edge of the stage (SUV and pickup most). The fix measures the real shell box (`three/shell-box.ts`) and fits the whole box inside the stage with a margin at every turn through `overviewDistance(aspect, box)`; all eight shells are checked over a whole turn.
- **Responsible:** Reported by Josué David Solís Gamboa (visual review); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** Any seeded vehicle, desktop stage, the model rotating.
- **Steps to reproduce:**
  1. Open `TWN-RED` (pickup).
  2. Watch the whole turn of the model.
- **Expected result:** The whole vehicle stays inside the stage with a margin on every side at every angle.
- **Obtained result:** The front was clipped by the right edge.
- **Priority:** Alta
- **Severity:** Menor
- **Detection date:** 2026-11-28 (review of the PR 15 screenshots, task 16.12)
- **Fix commit + date:** `5a1eb6f` 2026-11-28 18:11
- **Regression test:** `twines/tests/unit/vehicle-assets/overview-framing.test.ts` (`16.12 keeps every one of the eight shells inside %s with a margin at every angle`); `twines/tests/unit/vehicle-assets/shell-box.test.ts`; `twines/tests/component/vehicle-health/camera-rig.test.tsx`; `twines/tests/component/vehicle-health/vehicle-3d-drill-down.test.tsx`
- **Status:** Cerrado

### DEF-25 Overview system pills ("Engine bay", "Wheels and brakes") overlap the body and bumper of every vehicle shell

- **Code:** DEF-25
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; desktop browser with WebGL (name and version not recorded in the repository: unknown); app window about 1280x900 (manual-tests.md M-9/M-12)
- **Comments:** manual-tests.md M-12 step 2 says the system pills may sit over the body, while M-9 step 4 asks for readable, clear pills: the two checks disagree.
- **Name:** Overview system pills ("Engine bay", "Wheels and brakes") overlap the body and bumper of every vehicle shell
- **Description:** In the overview the two system pill buttons sit on top of the body and bumper of every shell. Cause recorded at freeze: hotspot anchor and size design, not framing (`SystemHotspots` in `src/components/vehicle-health/three/Hotspots.tsx:105-126`, the `.system` pill in `Vehicle3D.module.css:96-111`). Still open: no commit after the freeze touches those files for this issue (`git log` of `Vehicle3D.module.css` and `Hotspots.tsx` ends at `6c75e7b`, 2026-11-28; the only later commits are docs) and the working tree changes only `src/app/page.tsx`.
- **Responsible:** Reported by Josué David Solís Gamboa (feature-freeze review); no fix assigned.
- **Preconditions:** Overview of any of the eight shells, light or dark theme.
- **Steps to reproduce:**
  1. Open `TWN-GRN` (or any seeded vehicle).
  2. Look at the overview without focusing a system.
- **Expected result:** The pills are readable and clear of the body and bumper (manual M-9 step 4).
- **Obtained result:** The pills overlap the body and bumper.
- **Priority:** Media
- **Severity:** Menor
- **Detection date:** 2026-11-28 (feature-freeze sign-off, task 16.8, logged for the QA report instead of being fixed)
- **Fix commit + date:** None
- **Regression test:** None (the overlap is not asserted by any automated test). Pill operation by click and keyboard is covered by `twines/tests/e2e/drill-down.spec.ts`.
- **Status:** Abierto

### DEF-26 Root page `/` showed an unstyled placeholder instead of the styled sign-in page

- **Code:** DEF-26
- **Hardware y software / OS / Browser / Resolution:** Windows 11 Pro (10.0.26200); Node v24.21.0; desktop browser with WebGL (name and version not recorded in the repository: unknown); app window about 1280x900 (manual-tests.md M-9/M-12)
- **Comments:** No e2e test covers the redirect (component test only).
- **Name:** Root page `/` showed an unstyled placeholder instead of the styled sign-in page
- **Description:** `/` rendered a placeholder (`<main style={{ padding: "2rem" }}>` with the app name, one sentence and two bare links to /sign-in and /sign-up) outside the design system. The page now has no screen of its own: it redirects a visitor without a session to `/sign-in` and a signed-in user to `/vehicles`, which forwards technicians to their start page.
- **Responsible:** Reported by Josué David Solís Gamboa (QA exploration); fixed by Bernal Santiago Vargas Solís.
- **Preconditions:** App running; no session cookie.
- **Steps to reproduce:**
  1. Open `/` without signing in.
- **Expected result:** The styled sign-in page (redirect to `/sign-in`).
- **Obtained result:** A plain unstyled page with two links.
- **Priority:** Media
- **Severity:** Menor
- **Detection date:** 2026-12-04 (QA cycle, exploration of the running app)
- **Fix commit + date:** `1682b68` 2026-12-04 23:04 (`fix(app): send the root page to the styled sign-in or the user's start page`; it was an uncommitted change when this review started)
- **Regression test:** `twines/tests/component/pages/home-page.test.tsx` (`sends a visitor without a session straight to the styled sign-in page`, `sends a signed-in user to their start page`), added by `1682b68`
- **Status:** Cerrado

## Summary

| Code | Name | Severity | Priority | Status | Fix commit |
|------|------|----------|----------|--------|------------|
| DEF-01 | Pinned test date honored outside development/test | Menor | Media | Cerrado | 371733a |
| DEF-02 | Parallel wrong guesses could slip under the sign-in lockout limit | Mayor | Alta | Cerrado | 3cc4cd9 |
| DEF-03 | Password hash could leave the application layer in the sign-in, sign-up and current-user results | Mayor | Media | Cerrado | 3cc4cd9 |
| DEF-04 | Passwords longer than 72 bytes were truncated by bcrypt on sign-in | Menor | Media | Cerrado | 3cc4cd9 |
| DEF-05 | Sign-out answered 500 in the production runtime | Mayor | Alta | Cerrado | 7cc56a8 |
| DEF-06 | A pre-locked email made sign-up fail with 429 right after the account was created | Menor | Media | Cerrado | 936f6e2 |
| DEF-07 | Reading the session cookie consumed the request body | Mayor | Alta | Cerrado | afcce67 |
| DEF-08 | A stale read could lower the stored odometer (lost update on mileage) | Mayor | Alta | Cerrado | 1619cb7 |
| DEF-09 | Technician plate search accepted input that no registered plate could have | Menor | Baja | Cerrado | 1619cb7 |
| DEF-10 | Engine-bay parts cluster in the 3D view (usability observation) | Menor | Baja | Cerrado | 3c36267, bffde84 |
| DEF-11 | Vehicle registered without baselines shows every part red (usability observation) | Menor | Baja | Abierto | none |
| DEF-12 | Unselected body type shows a long validation message instead of a short required message (usability observation) | Cosmética | Baja | Abierto | none |
| DEF-13 | Access denied (403) page has no app header or sign-out button (usability observation) | Menor | Baja | Abierto | none |
| DEF-14 | E2E suite failed with 403 when a developer .env pointed APP_ORIGIN at another port (test-suite defect) | Menor | Media | Cerrado | 97d0809 |
| DEF-15 | Theme preference store kept a stale in-memory fallback after a successful read (caught before commit) | Menor | Media | Cerrado | c54d03d |
| DEF-16 | E2E brand spec: THEME-33 timing flake and THEME-37 false pass (test-suite defect) | Menor | Media | Cerrado | a509008 |
| DEF-17 | Logo wordmark: the T and w were too close and read as Tvvin; icon too detailed at tab size | Cosmética | Baja | Cerrado | 05a7014 |
| DEF-18 | Corolla shell read as a retro long-hood coupe with opaque gray glass | Cosmética | Media | Cerrado | 75e47f6 |
| DEF-19 | Vehicle too small in the overview stage | Cosmética | Media | Cerrado | 0188c77 |
| DEF-20 | Facet fold under the headlamp, jagged A-pillar base, no mirrors or door handles | Cosmética | Baja | Cerrado | b26287d |
| DEF-21 | Dark theme: shell paint washed out and the faded ghost shell almost invisible | Cosmética | Media | Cerrado | cae87a0 |
| DEF-22 | Engine oil and spark plugs hotspots 4 cm apart: the part underneath could not be clicked | Mayor | Alta | Cerrado | bffde84 |
| DEF-23 | Accessibility: stage not marked busy while loading and the opened system not announced | Menor | Media | Cerrado | 6c75e7b |
| DEF-24 | Overview framing: the car was pushed right and its front clipped by the stage edge | Menor | Alta | Cerrado | 5a1eb6f |
| DEF-25 | Overview system pills ("Engine bay", "Wheels and brakes") overlap the body and bumper of every vehicle shell | Menor | Media | Abierto | none |
| DEF-26 | Root page `/` showed an unstyled placeholder instead of the styled sign-in page | Menor | Media | Cerrado | 1682b68 |

Total defects: 26.

| Severity | Count |
|----------|------:|
| Crítica | 0 |
| Mayor | 6 |
| Menor | 14 |
| Cosmética | 6 |

| Status | Count |
|--------|------:|
| Cerrado | 22 |
| Abierto | 4 |

| Priority | Count |
|----------|------:|
| Alta | 6 |
| Media | 13 |
| Baja | 7 |

Open items: DEF-11 Vehicle registered without baselines shows every part red (usability o; DEF-12 Unselected body type shows a long validation message instead of a shor; DEF-13 Access denied (403) page has no app header or sign-out button (usabili; DEF-25 Overview system pills ("Engine bay", "Wheels and brakes") overlap the .

Note on DEF-10: the first usability observation is marked Cerrado on the evidence of the code (drill-down plus hotspot separation guard), not on a recorded re-test.
