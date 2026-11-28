# Test traceability

Every scenario ID of the specifications (`openspec/changes/twines-mvp/specs/*/spec.md`) mapped to the tests that prove it, layer by layer. Test titles start with the scenario ID, so any test can be found with a search for the ID, for example `grep -rn "AUTH-10" twines/tests`.

How to read it:

- Paths are relative to `twines/tests/`. After each path come the titles of the tests that carry the ID (the ID itself is dropped from the title when it is the only one).
- Unit covers the domain rules, the use cases (with in-memory fakes), validation, HTTP handlers and seed data; Integration runs the Prisma repositories against SQLite; Component renders the React components in jsdom; E2E drives the production build in Chromium (see `README.md` for the commands).
- A `-` means the layer has no test for that scenario. Manual references point to [manual-tests.md](manual-tests.md).

Status: 59 of 59 scenarios have at least one automated test, 31 also have an end-to-end test. Scenarios with neither an automated test nor a manual check (GAP): none.

## Coverage matrix

| ID | Unit | Integration | Component | E2E | Manual |
|----|:----:|:-----------:|:---------:|:---:|:------:|
| AUTH-01 | x | - | x | x | - |
| AUTH-02 | x | - | x | - | - |
| AUTH-03 | x | - | x | - | - |
| AUTH-04 | x | - | x | - | - |
| AUTH-05 | x | - | - | - | - |
| AUTH-06 | x | - | - | - | - |
| AUTH-07 | x | - | x | x | - |
| AUTH-08 | x | - | x | x | - |
| AUTH-09 | x | - | - | x | - |
| AUTH-10 | x | - | x | x | - |
| AUTH-11 | x | - | - | - | - |
| AUTH-12 | x | - | x | x | - |
| AUTH-13 | x | - | - | x | - |
| AUTH-14 | x | - | - | x | - |
| AUTH-15 | x | - | x | x | - |
| VEH-01 | x | - | x | x | - |
| VEH-02 | x | - | x | x | - |
| VEH-03 | x | - | x | x | - |
| VEH-04 | x | - | x | x | - |
| VEH-05 | x | - | - | - | - |
| VEH-06 | x | - | x | - | - |
| VEH-07 | x | - | x | - | - |
| VEH-08 | x | - | x | x | - |
| VEH-09 | x | x | x | x | - |
| VEH-10 | x | - | x | x | - |
| VEH-11 | x | - | x | x | - |
| VEH-12 | x | - | - | x | - |
| VEH-13 | x | - | - | x | - |
| VEH-14 | x | - | x | x | - |
| VEH-15 | x | - | x | x | - |
| VEH-16 | x | - | x | x | - |
| VEH-17 | x | - | x | x | - |
| HLT-01 | x | - | - | - | - |
| HLT-02 | x | - | - | - | - |
| HLT-03 | x | - | - | - | - |
| HLT-04 | x | - | - | - | - |
| HLT-05 | x | - | - | - | - |
| HLT-06 | x | - | - | - | - |
| HLT-07 | x | - | - | - | - |
| HLT-08 | x | - | - | - | - |
| HLT-09 | x | - | - | - | - |
| HLT-10 | x | - | - | - | - |
| MNT-01 | x | - | - | - | - |
| MNT-02 | x | - | - | - | - |
| MNT-03 | x | - | - | - | - |
| MNT-04 | x | - | - | - | - |
| MNT-05 | x | - | - | - | - |
| MNT-06 | x | - | - | - | - |
| MNT-07 | x | - | - | - | - |
| MNT-08 | x | - | - | - | - |
| VIEW-01 | - | - | x | x | - |
| VIEW-02 | x | - | x | x | - |
| VIEW-03 | x | - | x | x | x |
| VIEW-04 | - | - | x | x | x |
| VIEW-05 | x | - | x | x | x |
| VIEW-06 | - | - | x | x | x |
| VIEW-07 | - | - | x | x | x |
| VIEW-08 | - | - | x | x | - |
| VIEW-09 | - | - | x | x | - |
| VIEW-10 | x | - | - | - | - |
| VIEW-17 | x | - | - | x | - |
| VIEW-18 | x | - | - | - | - |
| VIEW-19 | x | - | x | x | - |
| VIEW-20 | x | - | x | x | - |
| VIEW-21 | - | - | x | x | - |
| VIEW-22 | x | - | x | - | x |
| VIEW-24 | x | - | x | x | - |
| VIEW-25 | - | - | x | x | - |
| VIEW-28 | x | - | - | x | - |
| VIEW-30 | - | - | x | x | - |
| VIEW-29 | x | - | - | - | - |
| VIEW-31 | x | - | - | x | - |
| VIEW-32 | x | - | - | - | - |
| VIEW-33 | x | - | - | x | - |
| VIEW-34 | x | - | - | x | - |
| VIEW-35 | x | - | - | x | - |
| VIEW-36 | x | - | - | x | - |
| VIEW-37 | x | - | - | x | - |
| VIEW-38 | x | - | - | x | - |
| VIEW-39 | x | - | - | x | - |
| VIEW-40 | x | - | - | - | - |
| VIEW-41 | x | - | - | - | - |
| VIEW-42 | x | - | - | - | - |
| THEME-01 | x | - | - | - | - |
| THEME-02 | x | - | - | - | - |
| THEME-03 | x | - | - | - | - |
| THEME-04 | x | - | - | - | - |
| THEME-24 | x | - | - | - | - |
| THEME-26 | x | - | - | - | - |
| THEME-27 | x | - | - | - | - |
| THEME-28 | x | - | - | - | - |
| THEME-29 | x | - | - | - | - |
| THEME-30 | x | - | x | - | - |
| THEME-31 | x | - | - | - | - |
| THEME-32 | - | - | x | x | - |
| THEME-33 | - | - | x | x | - |
| THEME-34 | - | - | x | x | - |
| THEME-35 | x | - | - | x | - |
| THEME-36 | - | - | - | x | - |
| THEME-37 | - | - | - | x | - |
| ASSET-01 | x | - | - | - | - |
| ASSET-02 | x | - | - | - | - |
| ASSET-03 | x | - | - | - | - |
| ASSET-05 | x | - | - | - | - |
| ASSET-06 | x | - | - | - | - |
| ASSET-08 | x | - | - | - | - |
| ASSET-09 | x | - | - | - | - |
| ASSET-10 | x | - | - | x | - |
| ASSET-11 | x | - | - | x | - |
| ASSET-12 | x | - | - | - | - |
| ASSET-13 | x | - | - | - | - |
| ASSET-14 | x | - | - | - | - |
| ASSET-18 | x | - | - | - | - |
| ASSET-19 | x | - | - | - | - |
| ASSET-20 | x | - | - | - | - |
| ASSET-21 | x | - | - | - | - |
| ASSET-22 | x | - | - | - | - |
| ASSET-23 | x | - | - | - | - |
| ASSET-24 | x | - | - | - | - |
| ASSET-25 | x | - | - | - | - |
| ASSET-26 | x | - | - | - | - |
| ASSET-27 | x | - | - | - | - |
| ASSET-28 | x | - | - | - | - |
| ASSET-29 | x | - | - | - | - |
| ASSET-30 | x | - | - | - | - |
| ASSET-31 | x | - | - | - | - |
| ASSET-32 | x | - | - | - | - |
| ASSET-33 | x | - | - | - | - |
| ASSET-34 | x | - | - | - | - |
| ASSET-35 | x | - | - | - | - |
| ASSET-36 | - | - | - | - | x |
| ASSET-37 | x | - | - | - | - |
| ASSET-39 | x | - | - | - | - |
| ASSET-40 | x | - | - | - | - |
| ASSET-41 | x | - | - | - | - |

## User authentication and authorization (AUTH)

| ID | Scenario | Unit | Integration | Component | E2E | Manual |
|----|----------|------|-------------|-----------|-----|--------|
| AUTH-01 | Successful sign-up | `unit/application/auth/sign-up-with-session.test.ts`: creates the owner and starts a session without going through sign-in; still succeeds when the email was locked by failed attempts before the account existed<br>`unit/application/auth/sign-up.test.ts`: creates an owner account with a lowercase, trimmed email<br>`unit/infrastructure/http/auth-handlers.test.ts`: creates an owner, signs them in and returns only the public user; signs up and sets the cookie even when the email was locked by earlier failed sign-ins | - | `component/forms/sign-up-form.test.tsx`: posts the new account and goes to the vehicle list on success | `e2e/auth.spec.ts`: a visitor signs up, is stored in lowercase as an owner and lands on the vehicle list | - |
| AUTH-02 | Duplicate email rejected | `unit/application/auth/sign-up.test.ts`: rejects a duplicate email regardless of letter case; reports a duplicate email lost to a concurrent sign-up with the same message<br>`unit/infrastructure/http/auth-handlers.test.ts`: answers 409 with the duplicate email message under the email field | - | `component/forms/sign-up-form.test.tsx`: shows the duplicate email message under the email field | - | - |
| AUTH-03 | Weak password rejected | `unit/application/auth/sign-up.test.ts`: rejects a password without a digit and explains the rule; rejects a password that is %s; accepts a password that is exactly 8 characters with a letter and a digit<br>`unit/infrastructure/http/auth-handlers.test.ts`: AUTH-03 and AUTH-04 answer 400 with one message per invalid field | - | `component/forms/sign-up-form.test.tsx`: explains the password rule next to the password field | - | - |
| AUTH-04 | Invalid email rejected | `unit/application/auth/sign-up.test.ts`: rejects an invalid email<br>`unit/infrastructure/http/auth-handlers.test.ts`: AUTH-03 and AUTH-04 answer 400 with one message per invalid field | - | `component/forms/sign-up-form.test.tsx`: shows the invalid email message next to the email field | - | - |
| AUTH-05 | Password is never stored in plain text | `unit/application/auth/sign-up.test.ts`: stores the hash from the password hasher and never the plain password<br>`unit/infrastructure/auth/bcrypt-hasher.test.ts`: produces a salted bcrypt hash that differs from the plain password | - | - | - | - |
| AUTH-06 | Role cannot be injected at sign-up | `unit/application/auth/sign-up.test.ts`: ignores a role supplied in the input<br>`unit/infrastructure/http/auth-handlers.test.ts`: ignores a role in the request | - | - | - | - |
| AUTH-07 | Successful sign-in | `unit/application/auth/sign-in.test.ts`: successful sign-in<br>`unit/infrastructure/http/auth-handlers.test.ts`: signs in and returns the public user with a session cookie | - | `component/forms/sign-in-form.test.tsx`: posts the credentials and goes to the vehicle list on success | `e2e/auth.spec.ts`: an owner signs in and lands on the vehicle list | - |
| AUTH-08 | Wrong password or unknown email | `unit/application/auth/sign-in.test.ts`: wrong password or unknown email<br>`unit/infrastructure/http/auth-handlers.test.ts`: answers 401 with the same generic message for a wrong password and an unknown email | - | `component/forms/sign-in-form.test.tsx`: shows the generic message and stays on the page for a failed sign-in | `e2e/auth.spec.ts`: a wrong password and an unknown email give the identical generic message | - |
| AUTH-09 | Session cookie flags | `unit/infrastructure/auth/session-cookie.test.ts`: sets an httpOnly, SameSite=Lax cookie on the whole site for 7 days (AUTH-09)<br>`unit/infrastructure/http/auth-handlers.test.ts`: sets the session cookie httpOnly and SameSite=Lax; sets the cookie httpOnly, SameSite=Lax, for 7 days, without Secure outside production | - | - | `e2e/api-security.spec.ts`: the session cookie is HttpOnly and SameSite=Lax | - |
| AUTH-10 | Lockout after repeated failures | `unit/application/auth/sign-in.test.ts`: lockout after repeated failures<br>`unit/infrastructure/http/auth-handlers.test.ts`: answers 429 once the email is locked, even for the correct password | - | `component/forms/sign-in-form.test.tsx`: shows the lockout message from a 429 response | `e2e/auth.spec.ts`: the sixth sign-in is locked out after five failures, even with the correct password | - |
| AUTH-11 | Lockout expires | `unit/application/auth/sign-in.test.ts`: lockout expiry and reset | - | - | - | - |
| AUTH-12 | Sign-out invalidates the session | `unit/application/auth/sign-in.test.ts`: sign-out and current user<br>`unit/infrastructure/http/auth-handlers.test.ts`: deletes the session, clears the cookie and leaves the old token unauthenticated | - | `component/auth/sign-out-button.test.tsx`: posts to the sign-out endpoint and returns to the sign-in page | `e2e/auth.spec.ts`: after sign-out the old session cookie is treated as unauthenticated at page level | - |
| AUTH-13 | Anonymous user is redirected | `unit/proxy.test.ts`: proxy (AUTH-13 route protection) | - | - | `e2e/auth.spec.ts`: an anonymous visitor is redirected to sign-in | - |
| AUTH-14 | Anonymous API call is rejected | `unit/infrastructure/http/technician-handlers.test.ts`: anonymous requests<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: anonymous requests | - | - | `e2e/api-security.spec.ts`: anonymous calls to the vehicle and technician APIs are answered with 401 | - |
| AUTH-15 | Owner cannot use technician features | `unit/application/technician/find-vehicle-by-plate.test.ts`: refuses an owner with Forbidden, even for a plate that exists<br>`unit/application/technician/record-service.test.ts`: refuses an owner with Forbidden, even on their own vehicle, and changes nothing<br>`unit/infrastructure/http/technician-handlers.test.ts`: owners<br>`unit/next-config.test.ts`: enables authInterrupts so wrong-role pages can answer a real 403 through forbidden() | - | `component/forbidden.test.tsx`: tells the visitor access is denied under a main landmark<br>`component/pages/role-pages.test.tsx`: forbids an owner with a real 403 | `e2e/api-security.spec.ts`: an owner gets 403 from the technician API and from the technician page | - |

## Vehicle registry and technician flow (VEH)

| ID | Scenario | Unit | Integration | Component | E2E | Manual |
|----|----------|------|-------------|-----------|-----|--------|
| VEH-01 | Successful registration | `unit/application/validation/vehicle.test.ts`: accepts the example registration and normalizes the plate<br>`unit/application/vehicles/register-vehicle.test.ts`: saves the vehicle with an uppercase plate, owned by the signed-in owner; ignores an ownerId in the input: the vehicle always belongs to the actor<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: answers 201 with the vehicle saved uppercase and owned by the signed-in owner | - | `component/forms/vehicle-form.test.tsx`: posts numbers as numbers, leaves the monthly mileage out when empty, then shows the list | `e2e/vehicles.spec.ts`: an owner registers a vehicle: the plate is stored uppercase and it appears in their list | - |
| VEH-02 | Duplicate plate rejected | `unit/application/vehicles/register-vehicle.test.ts`: rejects a plate that exists, whoever owns it and however it is cased; reports a plate taken between the lookup and the insert as the same conflict<br>`unit/application/vehicles/update-vehicle.test.ts`: plate uniqueness on edit<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: answers 409 with the duplicate plate message under the plate field | - | `component/forms/vehicle-form.test.tsx`: shows the duplicate plate message under the plate field | `e2e/vehicles.spec.ts`: a plate that is already registered is rejected, whoever owns it | - |
| VEH-03 | Field validation | `unit/application/validation/vehicle.test.ts`: gives each invalid field its own message in one pass; accepts %j as %j (1 to 8 letters, digits or hyphens); rejects 9 characters but accepts 8; requires a plate (%j); rejects %j: only letters, digits and hyphens; accepts 1990 and next year, rejects 1989 and the year after next; rejects %j; accepts 0 and 1,000,000, rejects -1 and 1,000,001; accepts today and any past day, rejects tomorrow; applies the registration length limit after normalization; applies the registration character rule to %j<br>`unit/application/vehicles/register-vehicle.test.ts`: rejects invalid fields with one message each and saves nothing; takes today from the clock: a purchase date after it is refused, on it is accepted<br>`unit/application/vehicles/update-vehicle.test.ts`: applies the registration rules to the fields it receives<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: answers 400 with one message per invalid field | - | `component/forms/vehicle-form.test.tsx`: shows each invalid field's own message next to that field | `e2e/vehicles.spec.ts`: every invalid field shows its own message and nothing is saved | - |
| VEH-04 | Default monthly mileage | `unit/application/validation/vehicle.test.ts`: defaults to 1000 when omitted<br>`unit/application/vehicles/register-vehicle.test.ts`: saves monthly mileage 1000 when it is omitted, and keeps an explicit value<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: defaults the monthly mileage to 1000 | - | `component/forms/vehicle-form.test.tsx`: tells the owner the monthly mileage is optional and defaults to 1,000 km | `e2e/vehicles.spec.ts`: an empty monthly mileage is saved as 1,000 km | - |
| VEH-05 | Default baselines on registration | `unit/application/vehicles/register-vehicle.test.ts`: creates all 8 baselines at 0 km on the purchase date | - | - | - | - |
| VEH-06 | Owner sets a baseline | `unit/application/validation/vehicle.test.ts`: accepts a part, a mileage and a date<br>`unit/application/vehicles/set-baseline.test.ts`: saves the owner's baseline for that part and returns it<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: answers 200 and saves the baseline | - | `component/forms/baseline-form.test.tsx`: puts the baseline for the chosen part, with the mileage as a number, and confirms it | - | - |
| VEH-07 | Invalid baseline rejected | `unit/application/validation/vehicle.test.ts`: accepts mileage 0, rejects negatives, fractions and text; accepts today, rejects a future date and an impossible one<br>`unit/application/vehicles/set-baseline.test.ts`: invalid baselines<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: answers 400 for a baseline above the current mileage | - | `component/forms/baseline-form.test.tsx`: shows the rejection next to the mileage field and does not confirm; shows a future date rejection next to the date field | - | - |
| VEH-08 | Owner sees only own vehicles | `unit/application/vehicles/list-vehicles.test.ts`: lists exactly the actor's own vehicles<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: lists only the signed-in owner's vehicles | - | `component/vehicles/vehicle-list.test.tsx`: shows each vehicle's plate, make, model, year and mileage | `e2e/vehicles.spec.ts`: an owner sees only their own vehicles | - |
| VEH-09 | Mileage cannot decrease | `unit/application/technician/record-service.test.ts`: rejects a mileage lower than the current one with the same message and changes nothing; rejects the stale reading with the rollback message and writes no baseline<br>`unit/application/vehicles/update-vehicle.test.ts`: odometer rollback protection; a concurrent raise between the read and the write<br>`unit/infrastructure/http/technician-handlers.test.ts`: answers 400 with the rollback message for a lower mileage and changes nothing<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: answers 400 when the mileage would go down | `integration/vehicle-repository.test.ts`: refuses a value below the stored one even when the caller read the old value earlier; refuses a stale reading, keeps the higher mileage and writes no baseline | `component/forms/vehicle-form.test.tsx`: shows the odometer rollback message under the mileage field<br>`component/vehicle-health/part-detail-panel.test.tsx`: shows the error message, keeps the form open with the typed value and allows retrying<br>`component/vehicle-health/use-service-recorder.test.tsx`: returns the field message of a 400 and does not refresh<br>`component/vehicle-health/vehicle-health-with-model.test.tsx`: shows the server's message and does not refresh when the service is refused | `e2e/vehicles.spec.ts`: mileage cannot decrease; a higher reading is saved | - |
| VEH-10 | Delete with confirmation | `unit/application/vehicles/delete-vehicle.test.ts`: removes the vehicle and its baselines, and it no longer appears in the list<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: answers 204 without a body and removes the vehicle | - | `component/vehicles/delete-vehicle-button.test.tsx`: asks for confirmation before anything is deleted; deletes the vehicle once confirmed and returns to the list | `e2e/vehicles.spec.ts`: deleting asks for confirmation, then removes the vehicle | - |
| VEH-11 | Empty list state | `unit/application/vehicles/list-vehicles.test.ts`: returns an empty list for an owner with no vehicles | - | `component/vehicles/vehicle-list.test.tsx`: shows the empty state with a Register vehicle action when there are no vehicles | `e2e/vehicles.spec.ts`: an owner without vehicles sees the empty state with a register action | - |
| VEH-12 | Cross-owner read denied | `unit/application/vehicles/get-vehicle-health.test.ts`: answers NotFound for another owner's vehicle and for an id that does not exist<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: answers 404 for another owner's vehicle exactly as for one that does not exist | - | - | `e2e/api-security.spec.ts`: VEH-12 and VEH-13 an owner cannot read, edit or delete another owner's vehicle (404) and it stays unchanged | - |
| VEH-13 | Cross-owner modification denied | `unit/application/vehicles/delete-vehicle.test.ts`: answers NotFound for another owner's vehicle and keeps it<br>`unit/application/vehicles/set-baseline.test.ts`: answers NotFound for another owner's vehicle and saves nothing<br>`unit/application/vehicles/update-vehicle.test.ts`: answers NotFound for another owner's vehicle and leaves it unchanged; checks ownership before validating, so invalid input cannot probe for existence<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: answers 404 for another owner's vehicle and leaves it unchanged; answers 404 for another owner's vehicle and keeps it; answers 404 for another owner's vehicle | - | - | `e2e/api-security.spec.ts`: VEH-12 and VEH-13 an owner cannot read, edit or delete another owner's vehicle (404) and it stays unchanged | - |
| VEH-14 | Technician finds a vehicle by plate | `unit/application/technician/find-vehicle-by-plate.test.ts`: finds the vehicle whatever the case of the typed plate; ignores spaces around the typed plate; reaches a vehicle that belongs to any owner<br>`unit/application/validation/vehicle.test.ts`: normalizes %j to %j<br>`unit/application/vehicles/get-vehicle-health.test.ts`: lets a technician read any vehicle<br>`unit/infrastructure/http/technician-handlers.test.ts`: answers 200 with the vehicle id and plate whatever the case of the typed plate | - | `component/technician/plate-search-form.test.tsx`: searches the typed plate and opens the vehicle's health page | `e2e/technician.spec.ts`: a technician lands on the search page and finds a vehicle by plate in any case | - |
| VEH-15 | Plate not found | `unit/application/technician/find-vehicle-by-plate.test.ts`: answers an unknown plate with NotFound and the message the page shows<br>`unit/infrastructure/http/technician-handlers.test.ts`: answers 404 with the not-found message for an unknown plate | - | `component/technician/plate-search-form.test.tsx`: shows the not-found message and stays on the page | `e2e/technician.spec.ts`: an unknown plate shows that no vehicle was found | - |
| VEH-16 | Technician records a serviced part | `unit/application/technician/record-service.test.ts`: technician records a serviced part<br>`unit/infrastructure/http/technician-handlers.test.ts`: answers 200 with the recomputed health: mileage updated, part green | - | `component/vehicle-health/part-detail-panel.test.tsx`: reports the selected part and the typed mileage<br>`component/vehicle-health/use-service-recorder.test.tsx`: posts the part and mileage to the vehicle's service endpoint, refreshes and reports no error<br>`component/vehicle-health/vehicle-health-with-model.test.tsx`: posts the service to the vehicle's endpoint and refreshes the page data | `e2e/technician.spec.ts`: a technician records a serviced part: mileage and baseline update and the part turns green | - |
| VEH-17 | Technician cannot edit or delete | `unit/application/vehicles/delete-vehicle.test.ts`: refuses a technician with Forbidden and keeps the vehicle<br>`unit/application/vehicles/register-vehicle.test.ts`: refuses a technician before reading the input<br>`unit/application/vehicles/update-vehicle.test.ts`: refuses a technician with Forbidden and leaves the vehicle unchanged<br>`unit/infrastructure/http/technician-handlers.test.ts`: technicians still cannot edit or delete<br>`unit/infrastructure/http/vehicle-handlers.test.ts`: answers 403 for a technician and saves nothing; answers 403 for a technician and leaves the vehicle unchanged; answers 403 for a technician and keeps the vehicle; answers 403 to a technician sending %s and leaves the baselines alone | - | `component/pages/role-pages.test.tsx`: forbids a technician on the register page with a real 403; forbids a technician on the edit page with a real 403 | `e2e/api-security.spec.ts`: a technician cannot edit or delete a vehicle or its baselines (403) and owner-only pages answer 403 | - |

## Part health (HLT)

| ID | Scenario | Unit | Integration | Component | E2E | Manual |
|----|----------|------|-------------|-----------|-----|--------|
| HLT-01 | Catalog content | `unit/domain/part-health/catalog.test.ts`: contains exactly the 8 parts with the spec intervals; tracks only the battery by time alone; has unique part ids | - | - | - | - |
| HLT-02 | Km dominates | `unit/domain/part-health/rule-based-estimator.test.ts`: lets km dominate: oil at 40,000 km set 30 days ago, now 44,000 | - | - | - | - |
| HLT-03 | Time dominates | `unit/domain/part-health/rule-based-estimator.test.ts`: lets time dominate: air filter at 44,000 km set 300 days ago, now 45,000 | - | - | - | - |
| HLT-04 | Time-only part | `unit/domain/part-health/rule-based-estimator.test.ts`: tracks the battery by time only: baseline 540 days ago | - | - | - | - |
| HLT-05 | Just serviced | `unit/domain/part-health/rule-based-estimator.test.ts`: reports ratio 0 and green when just serviced | - | - | - | - |
| HLT-06 | Threshold boundaries | `unit/domain/part-health/status.test.ts`: maps ratio %s to %s (lower bounds inclusive) | - | - | - | - |
| HLT-07 | Remaining values | `unit/domain/part-health/rule-based-estimator.test.ts`: reports remaining km and days: oil at 40,000 km set 30 days ago, now 44,000 | - | - | - | - |
| HLT-08 | Overdue values | `unit/domain/part-health/rule-based-estimator.test.ts`: reports overdue km as a negative value: oil at 38,000 km, now 44,000; reports overdue days as a negative value | - | - | - | - |
| HLT-09 | Worst part wins | `unit/application/vehicles/get-vehicle-health.test.ts`: reports the worst part status as the overall status<br>`unit/domain/part-health/status.test.ts`: returns orange for 6 green, 1 yellow and 1 orange parts; ranks red above orange, yellow and green regardless of order; treats an empty list as green | - | - | - | - |
| HLT-10 | Rule-based estimator is the default | `unit/application/vehicles/get-vehicle-health.test.ts`: uses the estimator it is given instead of the default<br>`unit/domain/part-health/rule-based-estimator.test.ts`: returns the rule-based estimator by default; produces results through the HealthEstimator port | - | - | - | - |

## Maintenance schedule (MNT)

| ID | Scenario | Unit | Integration | Component | E2E | Manual |
|----|----------|------|-------------|-----------|-----|--------|
| MNT-01 | Km projection is earlier | `unit/domain/maintenance/schedule.test.ts`: uses the earlier km-based date over the time-based date; time-based due date is baseline + 180 days when km is not projected | - | - | - | - |
| MNT-02 | Zero monthly mileage | `unit/domain/maintenance/schedule.test.ts`: uses only time-based dates when monthly mileage is zero | - | - | - | - |
| MNT-03 | Time-only part | `unit/domain/maintenance/schedule.test.ts`: time-only part has no due mileage and is due baseline + 1,080 days | - | - | - | - |
| MNT-04 | Overdue by mileage | `unit/domain/maintenance/schedule.test.ts`: marks a part overdue when current mileage equals its due mileage; does not mark a part overdue one km before its due mileage; marks overdue by mileage even when the due date is still in the future | - | - | - | - |
| MNT-05 | Overdue by date | `unit/domain/maintenance/schedule.test.ts`: marks a part overdue when its time-based due date was yesterday; marks a part overdue when its due date is today and not when it is tomorrow | - | - | - | - |
| MNT-06 | Earliest part sets the date | `unit/domain/maintenance/schedule.test.ts`: uses the earliest due date and groups parts within 30 days | - | - | - | - |
| MNT-07 | Overdue visit | `unit/domain/maintenance/schedule.test.ts`: flags an overdue visit for today and includes the overdue part; groups parts within 30 days of today, not of the overdue part's date | - | - | - | - |
| MNT-08 | Recalculated after service | `unit/application/technician/record-service.test.ts`: recomputes the next maintenance from the remaining parts and the new baseline; uses the clock's date as today for the new baseline<br>`unit/application/vehicles/get-vehicle-health.test.ts`: recomputes from the stored baselines after a baseline changes (MNT-08)<br>`unit/domain/maintenance/schedule.test.ts`: recomputes from the remaining parts and the new engine oil baseline | - | - | - | - |

## Vehicle health view (VIEW)

| ID | Scenario | Unit | Integration | Component | E2E | Manual |
|----|----------|------|-------------|-----------|-----|--------|
| VIEW-01 | Summary content | - | - | `component/vehicle-health/health-summary.test.tsx`: shows the vehicle details, overall status, next maintenance and the generic-intervals notice; flags overdue next maintenance explicitly<br>`component/vehicle-health/vehicle-health-view.test.tsx`: renders the summary with the generic-intervals notice | `e2e/health-view.spec.ts`: the summary shows the vehicle, its overall status, the next maintenance and the generic-intervals notice; an overdue next maintenance is flagged | - |
| VIEW-02 | All parts listed with text status | `unit/components/part-rows.test.ts`: merges health and dues into one serializable row per catalog part, in catalog order; describes km left, overdue and time-based parts; describes days left and overdue with correct singular forms<br>`unit/components/status-colors-3d.test.ts`: the %s hotspot color matches its --status CSS variable | - | `component/vehicle-health/part-list.test.tsx`: lists all 8 parts in catalog order with name, status text and usage percentage; never relies on color alone: every item pairs the status text with a color swatch; shows remaining km and days and the due date, and Time-based for the battery; flags an overdue part explicitly and only that part<br>`component/vehicle-health/status-colors.test.tsx`: text on the %s status color meets WCAG AA (4.5:1)<br>`component/vehicle-health/vehicle-health-view.test.tsx`: renders all 8 parts in the list | `e2e/health-view.spec.ts`: ${plate} lists 8 parts, each with its name, status as text and usage percentage | - |
| VIEW-03 | Body type selects the model | `unit/components/vehicle-health-models.test.ts`: maps the %s body type to its own model; gives each body type a distinct silhouette; the pickup is longer than the hatchback and the SUV is taller than the sedan | - | `component/vehicle-health/vehicle-3d.test.tsx`: shows the %s model for that body type; shows the shell of the production manifest for a %s (its own for the seeded make and model, the generic one otherwise)<br>`component/vehicle-health/vehicle-health-with-model.test.tsx`: shows the model for the vehicle's body type when WebGL is available | `e2e/vehicle-shells.spec.ts`: ASSET-10, ASSET-11 and VIEW-03 shows the shell of every seeded vehicle (TWN-GRN, TWN-YLW, TWN-ORG, TWN-RED, TWN-OVR, TWN-OTH) as a GLB model | [M-1](manual-tests.md#m-1) |
| VIEW-04 | Clicking a part zone opens details | - | - | `component/vehicle-health/part-detail-panel.test.tsx`: shows the selected part's status, usage, remaining km and days and due date; shows overdue explicitly and Time-based for a time-only part<br>`component/vehicle-health/vehicle-3d.test.tsx`: renders one real button per part, named with the part and its status text; reports the part when its button is clicked; rotates slowly while nothing is selected and pauses once a part is selected<br>`component/vehicle-health/vehicle-health-with-model.test.tsx`: clicking a model hotspot opens the part's panel and pauses the rotation | `e2e/health-view.spec.ts`: VIEW-04 and VIEW-05 selecting a part in the list shows its details, and the model highlights it; clicking a part zone on the 3D model opens its details; the rotating model pauses when a part zone is clicked | [M-2](manual-tests.md#m-2), [M-3](manual-tests.md#m-3) |
| VIEW-05 | List and model stay in sync | `unit/components/status-colors-3d.test.ts`: uses the status color and a glow for the selected part only | - | `component/vehicle-health/diagram-2d.test.tsx`: selects a part when its zone is clicked; selects a part from the keyboard with Enter and Space only; highlights only the selected zone<br>`component/vehicle-health/part-list.test.tsx`: marks the selected part with aria-pressed and no other; reports the part id when an item is chosen<br>`component/vehicle-health/vehicle-3d.test.tsx`: marks only the selected part as pressed and highlights it in the scene<br>`component/vehicle-health/vehicle-health-view.test.tsx`: keeps the list, the panel and the diagram zone in sync when selecting from the list; keeps everything in sync when selecting from the diagram<br>`component/vehicle-health/vehicle-health-with-model.test.tsx`: selecting a part in the list updates the panel and highlights its hotspot | `e2e/health-view.spec.ts`: VIEW-04 and VIEW-05 selecting a part in the list shows its details, and the model highlights it | [M-4](manual-tests.md#m-4) |
| VIEW-06 | No WebGL | - | - | `component/vehicle-health/diagram-2d.test.tsx`: shows 8 focusable zones named with the part and its status text; colors each zone by the status of its part; is an image-like group with an accessible name<br>`component/vehicle-health/vehicle-health-view.test.tsx`: shows the 2D diagram with 8 zones and no errors when WebGL is unavailable; uses the 2D diagram while WebGL support is still unknown<br>`component/vehicle-health/vehicle-health-with-model.test.tsx`: shows the 2D diagram and never loads the model when WebGL is unavailable<br>`component/vehicle-health/web-gl-support.test.tsx`: is true when a WebGL context can be created; is false when the browser gives no WebGL context; is false, not an error, when creating the context throws; reports true in a browser with WebGL; reports false in a browser without WebGL and probes only once | `e2e/health-view.spec.ts`: without WebGL a 2D diagram with 8 colored zones is shown and the page has no errors | [M-6](manual-tests.md#m-6) |
| VIEW-07 | Reduced motion | - | - | `component/vehicle-health/prefers-reduced-motion.test.tsx`: is true when the system prefers reduced motion<br>`component/vehicle-health/vehicle-3d.test.tsx`: does not auto-rotate when the system prefers reduced motion; stops rotating if the preference turns on while the page is open<br>`component/vehicle-health/vehicle-health-with-model.test.tsx`: renders the model without auto-rotation when reduced motion is preferred | `e2e/health-view.spec.ts`: with reduced motion the model is shown without auto-rotation | [M-5](manual-tests.md#m-5) |
| VIEW-08 | Technician sees the service action | - | - | `component/vehicle-health/part-detail-panel.test.tsx`: service action<br>`component/vehicle-health/vehicle-health-view.test.tsx`: offers Mark as serviced to a technician, prefilled with the vehicle's mileage, and reports the selected part | `e2e/technician.spec.ts`: a technician sees Mark as serviced for the selected part | - |
| VIEW-09 | Owner does not see the service action | - | - | `component/vehicle-health/part-detail-panel.test.tsx`: never shows Mark as serviced to an owner, even when a callback is given<br>`component/vehicle-health/vehicle-health-view.test.tsx`: never shows Mark as serviced to an owner<br>`component/vehicle-health/vehicle-health-with-model.test.tsx`: offers no action without a service vehicle | `e2e/technician.spec.ts`: an owner does not see Mark as serviced | - |
| VIEW-10 | Part that belongs to no system | `unit/vehicle-assets/scene-layout.test.ts`: puts a part's hotspot at the assembly placement applied to the part's local anchor; reports the owning system of each part; gives a part that belongs to no system a direct zone on instance 0; makes every part loose when the manifest has no system | - | - | - | - |
| VIEW-17 | Reduced motion makes drill-down instant | `unit/drill-down/focus-machine.test.ts`: aims the shell at the ghost opacity while focusing or focused and at opaque otherwise<br>`unit/drill-down/fade.test.ts`: uses the design's ghost opacity; moves toward a lower and a higher target without reaching it in one step; converges on the target and stops there; reaches the same opacity after a quarter second at 24 and at 120 frames per second; snaps to the target when it is within 0.01; keeps the current value when no time has passed or the time is not valid (the snap under reduced motion is VIEW-18) | - | - | - | - |
| VIEW-18 | Preference changes during a transition | `unit/drill-down/focus-machine.test.ts`: resets from every phase to idle; an arrival tagged with another phase or another system returns the same object<br>`unit/drill-down/fade.test.ts`: snaps straight to the target under reduced motion | - | - | - | - |
| VIEW-22 | Faded shell does not intercept clicks | `unit/drill-down/fade.test.ts`: is opaque and writes depth at full opacity; is transparent without depth writes below full opacity; is interactive only in idle (logic half; the raycast rule arrives with the viewer) | - | - | - | - |
| VIEW-28 | Rotation pauses while focused and resumes after leaving | `unit/drill-down/focus-machine.test.ts`: pauses in every phase except idle and resumes after leaving only with nothing selected | - | - | - | - |
| VIEW-29 | Repeated activation is idempotent | `unit/drill-down/focus-machine.test.ts`: closes during the focusing phase and ignores the late arrival of the interrupted camera move; walks the whole cycle: open, arrive, close, arrive back; keeps the same object when a reset hits idle; a repeated open is idempotent in focusing and in focused; an open during exiting is ignored | - | - | - | - |
| VIEW-31 | Worst child status is shown | `unit/drill-down/system-status.test.ts`: returns the worst child status; ignores statuses of parts outside the system | - | - | - | - |
| VIEW-32 | Yellow is enough | `unit/drill-down/system-status.test.ts`: one yellow part is enough | - | - | - | - |
| VIEW-33 | No indicator when all parts are Green | `unit/drill-down/system-status.test.ts`: returns null when every part is green; returns null for a system with no parts or whose parts have no row | - | - | - | - |
| VIEW-34 | Indicator updates after a service | `unit/drill-down/system-status.test.ts`: is recomputed from the rows it is given: after the only orange part is serviced it is null (logic half) | - | - | - | - |
| VIEW-35 | Indicator is not color only | `unit/drill-down/system-status.test.ts`: names the attention status as text | - | - | - | - |
| VIEW-36 | Overall status is unchanged | `unit/drill-down/system-status.test.ts`: does not change the rows it reads | - | - | - | - |
| VIEW-37 | Marker shown for a selected part in a closed system | `unit/drill-down/system-status.test.ts`: finds the system that holds the selected part; states that the system contains the selected part | - | - | - | - |
| VIEW-38 | No marker without a relevant selection | `unit/drill-down/system-status.test.ts`: returns null when nothing is selected; returns null for a part no system holds and when there are no systems | - | - | - | - |
| VIEW-39 | Marker follows the selection | `unit/drill-down/system-status.test.ts`: follows the selection from one system to the other | - | - | - | - |
| VIEW-40 | Marker and attention indicator coexist | `unit/drill-down/system-status.test.ts`: carries the attention status and the selected part together | - | - | - | - |
| VIEW-41 | Focused system shows the highlighted part instead | `unit/drill-down/focus-machine.test.ts`: offers no system hotspot, and so no contains-selected-part marker, for the focused system (logic half) | - | - | - | - |
| VIEW-42 | Hotspots are real named buttons | `unit/drill-down/system-status.test.ts`: is only the label when there is nothing to report (the accessible name of a system hotspot; the buttons arrive with the viewer) | - | - | - | - |

## Brand and theme (THEME)

Scenario IDs of `openspec/changes/visual-polish-3d-brand/specs/brand-theme/spec.md`. The token tests parse `twines/src/app/globals.css` with the resolver in `twines/tests/support/css-tokens.ts` (it follows `var()` chains and picks the `light-dark()` branch of each theme), so they check the shipped values, not a copy. THEME-01 scans every style sheet and component under `twines/src/` for color literals. The remaining THEME scenarios are added as their changes land.

| ID | Scenario | Unit | Integration | Component | E2E | Manual |
|----|----------|------|-------------|-----------|-----|--------|
| THEME-01 | No hard-coded color literals | `unit/brand/no-color-literals.test.ts`: scans the style sheets and components; allows color literals only in the token files, the 3D mirrors and the site icon; the allow-list names files that exist, or that arrive with a later change; plus the scanner's own cases (hex of every valid length, color functions, named colors in declaration values only, named colors only where a TypeScript color prop takes them, comments) | - | - | - | - |
| THEME-02 | Token set is complete in both themes | `unit/brand/design-tokens.test.ts`: holds every required token; declares each semantic token once, with a light and a dark value; resolves every semantic token to a non-empty color in the %s theme; light and dark define exactly the same semantic token names; palette primitives are plain hex values | - | - | - | - |
| THEME-03 | 3D mirror matches the CSS tokens | `unit/components/status-colors-3d.test.ts`: every SCENE_TOKENS entry equals the CSS token it names in the %s theme; finds no problem between the real mirror and the real CSS; every mirrored CSS token has a mirror entry; detects drift (fixtures): accepts a mirror that equals the CSS, fails a mirror entry whose CSS token does not exist, fails a CSS token marked as mirrored without a mirror entry, fails a value that differs from the CSS in one theme | - | - | - | - |
| THEME-04 | Accent does not overlap the status hues | `unit/brand/design-tokens.test.ts`: the %s accent differs from every status hue by at least 30 degrees; the %s accent keeps the design target of %s degrees from the status hues | - | - | - | - |
| THEME-24 | Status color values do not change with the theme | `unit/brand/design-tokens.test.ts`: are plain hex declarations, never inside light-dark(); the %s status color is identical in both themes and equals the 3D mirror; keeps the status values the product owner approved | - | - | - | - |
| THEME-26 | Text pairs meet AA in light | `unit/brand/design-tokens.test.ts`: %s on %s is at least 4.5:1; large text %s on %s is at least 3:1 (light theme) | - | - | - | - |
| THEME-27 | Text pairs meet AA in dark | `unit/brand/design-tokens.test.ts`: %s on %s is at least 4.5:1; large text %s on %s is at least 3:1 (dark theme) | - | - | - | - |
| THEME-28 | UI component and focus contrast in both themes | `unit/brand/design-tokens.test.ts`: the input border and button boundary are at least 3:1 on their surface in %s; the focus indicator is at least 3:1 on the page and surface colors in %s | - | - | - | - |
| THEME-29 | Status text pairs keep AA | `unit/brand/design-tokens.test.ts`: text on each status color is at least 4.5:1 in %s | - | - | - | - |
| THEME-30 | Dark mode status swatches have a compliant ring | `unit/brand/design-tokens.test.ts`: premise: the Red swatch is below 3:1 against the dark surface, so a ring is required; the ring token is at least 3:1 against the dark surface; the ring token is also at least 3:1 against the light surface, because the ring is used in both themes; a compliant ring exists for the %s surface<br>`unit/brand/status-swatch-ring.test.ts`: covers every status-colored element in the style sheets, so a new swatch cannot skip the ring; the %s swatch is drawn with the status swatch ring (the .swatch, .overdue and .zone .shape rules: StatusBadge, PartList, HealthSummary, PartDetailPanel and the diagram zone); no status variant replaces the ring; the ring token is at least 3:1 against the %s surface the swatches sit on | - | `component/brand/status-swatch-text.test.tsx`: the %s swatch keeps its status text beside it; every part row pairs a swatch with its status text | - | - |
| THEME-31 | Ring cannot reach the threshold | `unit/brand/design-tokens.test.ts`: finds no ring on a surface where no candidate reaches 3:1; reports that situation as a failure that leaves the status colors to the product owner; returns the first compliant candidate when one exists; never lets a failing ring change the status colors | - | - | - | - |
| THEME-32 | Logo in the shell | - | - | `component/brand/logo-placement.test.tsx`: the shell header holds the logo; the sign-in and sign-up layout holds the logo | `e2e/brand.spec.ts`: the logo is in the shell header when signed in; the logo is on /sign-in and /sign-up | - |
| THEME-33 | Logo adapts to the theme | - | - | `component/brand/logo.test.tsx`: every shape of the logo and of the mark is filled with currentColor and the markup holds no color literal; the wordmark is drawn as paths, not text; the text color the logo inherits keeps at least 3:1 on the page background in the %s theme; the w stays at least 4.5 units clear of the T stem, the other letter gaps keep their size and the wordmark stays inside the view box; the simplified mark (and the simplified logo) drops the needle and the hub and keeps the brackets and the arc | `e2e/brand.spec.ts`: the logo takes the text color of the active theme (differs between light and dark, equals the body text color) | - |
| THEME-34 | Logo accessible name | - | - | `component/brand/logo.test.tsx`: announced as TwinES when given a title; hidden from assistive technology (aria-hidden, not focusable) without a title<br>`component/brand/logo-placement.test.tsx`: the shell logo is hidden because the link text already names the product; the sign-in and sign-up logo is announced once as TwinES because no adjacent text names the product | `e2e/brand.spec.ts`: the logo on /sign-in and /sign-up is announced as TwinES | - |
| THEME-35 | Site icon | `unit/brand/site-icon.test.ts`: the needle and the hub carry the `detail` class and a max-width media rule of at most 24 px hides it; the dark color scheme rule stays | - | - | `e2e/brand.spec.ts`: the SVG icon is served (200, image/svg+xml), every icon link in the head points to /icon.svg, and no request for /favicon.ico is made; the served icon renders without the needle and the hub at 16 and 24 px and with them at 32 px (pixel comparison against the icon with those shapes removed) | - |
| THEME-36 | No third-party font requests | - | - | - | `e2e/brand.spec.ts`: every font file is requested from the application's own origin, at least one web font really loads, and no request of the page goes to another origin | - |
| THEME-37 | Fallback text while loading | - | - | - | `e2e/brand.spec.ts`: with every font file blocked by `page.route`, the heading, the form fields and the button stay visible, the computed font stack ends in system fallbacks, no web font is loaded and the page does not overflow horizontally | - |

## Vehicle 3D assets (ASSET)

Scenario IDs of `openspec/changes/visual-polish-3d-brand/specs/vehicle-3d-assets/spec.md`. The manifest rules run as pure functions in `twines/tests/support/manifest-integrity.ts`, on fixture manifests built to break each rule and on the production manifest; the fixtures live in `twines/tests/support/asset-fixtures.ts`. The Corolla shell landed in PR 9, so the manifest rules and the real-repository contract run over the three committed optimized GLBs in `twines/public/models` (written from the raw Blender exports by `npm run assets:optimize`, tested by `unit/vehicle-assets/optimize.test.ts`: it keeps every part and anchor node, compresses with meshopt and quantization only, and names a missing raw export). The contract rules run in `twines/scripts/assets/contract.ts` over in-memory GLBs built by `twines/tests/support/glb-fixtures.ts`, so no binary file is committed. Rows for ASSET-01, 04, 07, 15, 16, 17, 36 and 38 are added with the tests that prove them.

| ID | Scenario | Unit | Integration | Component | E2E | Manual |
|----|----------|------|-------------|-----------|-----|--------|
| ASSET-01 | Manifest declares 8 shells | `unit/vehicle-assets/manifest-integrity.test.ts`: declares 8 shells; gives the %s body type exactly one specific shell and exactly one generic shell; makes the specific shells the Corolla, the Fit, the Tucson and the Hilux<br>`unit/vehicle-assets/presets.test.ts`: ships exactly the eight shell presets: one specific and one generic per body type | - | - | - | - |
| ASSET-02 | Every part is mapped exactly once | `unit/vehicle-assets/manifest-integrity.test.ts`: maps each of the 8 catalog parts to exactly one node and none outside the catalog; names every part node as part-<partId> and every assembly root as asm-<assemblyId>; reports a part that no assembly maps, a part mapped by two assemblies, a node that maps outside the catalog and one node name used for two parts | - | - | - | - |
| ASSET-03 | Systems reference only catalog parts | `unit/vehicle-assets/manifest-integrity.test.ts`: declares systems that reference only catalog parts of their own assembly; reports a member that is not a catalog part, a member its assembly does not map, a part in two systems and a system without an existing assembly, a label or a focus anchor | - | - | - | - |
| ASSET-05 | Every shell has a transform for every system | `unit/vehicle-assets/manifest-integrity.test.ts`: gives every shell a valid placement for every assembly; reports a shell without a placement, a transform that is not made of finite 3-vectors and a focusInstance outside the placement count; does not require a placement for an assembly that maps no part | - | - | - | - |
| ASSET-06 | Manifest points to existing files | `unit/vehicle-assets/asset-contract.test.ts`: reports a file the manifest names that is not in the served models folder; expects the assembly files once the manifest has a shell, and not before; the committed repository finds every file the manifest names (the eight shells and both assemblies)<br>`unit/vehicle-assets/manifest-integrity.test.ts`: names a file in the served models folder for every shell and assembly, and each shell file is named after its id | - | - | - | - |
| ASSET-08 | Specific shell for an exact match | `unit/vehicle-assets/resolve-shell.test.ts`: selects the specific shell for an exact match; compares the manifest's own text with the same normalization | - | - | - | - |
| ASSET-09 | Matching ignores case and whitespace | `unit/vehicle-assets/resolve-shell.test.ts`: ignores case, outer whitespace and repeated inner whitespace; turns %j into %j (`normalizeName`) | - | - | - | - |
| ASSET-10 | Seeded vehicles with a specific shell | `unit/vehicle-assets/resolve-shell.test.ts`: gives the seeded vehicle %s its own specific shell (TWN-GRN, TWN-YLW, TWN-ORG, TWN-RED, read from `prisma/seed-data.ts`)<br>`unit/vehicle-assets/manifest-integrity.test.ts`: resolves the seeded vehicle %s to the shell %s on the production manifest | - | - | `e2e/vehicle-shells.spec.ts`: the stage `data-shell` of TWN-GRN, TWN-YLW, TWN-ORG and TWN-RED is the Corolla, Fit, Tucson and Hilux shell | - |
| ASSET-11 | Seeded vehicles without a specific shell | `unit/vehicle-assets/resolve-shell.test.ts`: gives Sentra the generic sedan shell and Rio the generic hatchback shell<br>`unit/vehicle-assets/manifest-integrity.test.ts`: resolves TWN-OVR to `sedan-generic` and TWN-OTH to `hatchback-generic` on the production manifest | - | - | `e2e/vehicle-shells.spec.ts`: TWN-OVR shows the generic sedan shell and TWN-OTH the generic hatchback shell | - |
| ASSET-12 | Same make, different model | `unit/vehicle-assets/resolve-shell.test.ts`: uses the generic shell for the same make with another model; does not use a specific shell for a vehicle that matches only the model | - | - | - | - |
| ASSET-13 | Same model text, different body type | `unit/vehicle-assets/resolve-shell.test.ts`: uses the generic shell of the vehicle's body type when only make and model match | - | - | - | - |
| ASSET-14 | Unknown vehicle by body type | `unit/vehicle-assets/resolve-shell.test.ts`: falls back to the generic %s shell for an unknown vehicle | - | - | - | - |
| ASSET-18 | Emptied manifest | `unit/vehicle-assets/resolve-shell.test.ts`: returns null for an emptied manifest; returns null when the manifest has no shell for the body type; still resolves a specific shell when no generic shell of its body type exists (the component half arrives with the viewer container) | - | - | - | - |
| ASSET-19 | Engine-bay assembly nodes | `unit/vehicle-assets/asset-contract.test.ts`: accepts the engine-bay assembly with exactly the 6 part nodes; reports a seventh part node; accepts detail nodes next to the parts and reports a part that holds two primitives, no mesh or a child node | - | - | - | - |
| ASSET-20 | Wheel and brake assembly nodes | `unit/vehicle-assets/asset-contract.test.ts`: accepts the wheel-brake assembly with the tires and brake pads nodes; reports an assembly that lost the brake pads; labels the part geometry rule of the wheel-brake assembly with its own scenario | - | - | - | - |
| ASSET-21 | Shell nodes | `unit/vehicle-assets/asset-contract.test.ts`: accepts a shell with one fadeable root and the anchors the manifest declares; reports geometry outside the shell root, a root that is not at the top of the scene and an anchor whose position, rotation or scale differs from the manifest placement; accepts the opposite quaternion | - | - | - | - |
| ASSET-22 | Missing node fails the check | `unit/vehicle-assets/asset-contract.test.ts`: names the file and the missing node (an anchor, a part, the shell root, an assembly root) | - | - | - | - |
| ASSET-23 | Unexpected or renamed node fails the check | `unit/vehicle-assets/asset-contract.test.ts`: names an unexpected node, a duplicated node name and a node carrying a .001 style suffix | - | - | - | - |
| ASSET-24 | Shell within budget | `unit/vehicle-assets/asset-contract.test.ts`: passes a shell with 80,000 triangles and 2.0 MB and a shell exactly at both limits; the committed-repository case holds the real Corolla shell (74,840 bytes, 11,532 triangles) to both limits | - | - | - | - |
| ASSET-25 | Shell over the triangle budget | `unit/vehicle-assets/asset-contract.test.ts`: reports 100,001 triangles with the limit; counts triangles from the index count divided by 3, ignores other primitive modes and counts the vertices of a primitive with no index buffer | - | - | - | - |
| ASSET-26 | Shell over the size budget | `unit/vehicle-assets/asset-contract.test.ts`: reports a shell over 2.5 MB with the size and the limit | - | - | - | - |
| ASSET-27 | Assembly over the size budget | `unit/vehicle-assets/asset-contract.test.ts`: reports an assembly over 1 MB with the size and the limit; does not apply the triangle budget to an assembly | - | - | - | - |
| ASSET-28 | Unsupported extension | `unit/vehicle-assets/asset-contract.test.ts`: names an unsupported extension; rejects Draco and says why | - | - | - | - |
| ASSET-29 | Names contain no brand | `unit/vehicle-assets/asset-contract.test.ts`: names the file and the node, mesh, material or texture name that contains a brand; finds make and model names of the manifest and of the manufacturer list, and nothing inside another word | - | - | - | - |
| ASSET-30 | No embedded images | `unit/vehicle-assets/asset-contract.test.ts`: reports a texture that the provenance record does not list; accepts a texture listed with its source and licence; reports a listed texture without a source or a licence | - | - | - | - |
| ASSET-31 | Declaration present | `unit/vehicle-assets/asset-contract.test.ts`: reports a record without the no-logos declaration | - | - | - | - |
| ASSET-32 | Every GLB has a complete record | `unit/vehicle-assets/asset-contract.test.ts`: accepts a complete record and names every missing field of an incomplete one; checks the origin of a third-party record; the committed-repository case checks the real `public/models/provenance.json` (three generator records) | - | - | - | - |
| ASSET-33 | Orphan record or missing record | `unit/vehicle-assets/asset-contract.test.ts`: names a GLB that has no entry; names an entry whose GLB does not exist; reports two entries for one GLB | - | - | - | - |
| ASSET-34 | Licence is permissive and free | `unit/vehicle-assets/asset-contract.test.ts`: reports a licence outside the allow-list; accepts a third-party entry under CC0; reports an entry that comes from a paid service | - | - | - | - |
| ASSET-35 | One preset per shell | `unit/vehicle-assets/manifest-integrity.test.ts`: gives every shell exactly one preset (the preset-to-shell direction is enforced from the first shell on); reports a shell without a preset file, two presets for one shell and a preset for a shell that is not in the manifest<br>`unit/vehicle-assets/asset-contract.test.ts`: reports a generated asset whose preset has no file<br>`unit/vehicle-assets/presets.test.ts`: every preset parses and its id equals the file name; declares the cargo feature its body type needs (trunk, hatch or bed); gives a pickup bed positive finite bed parameters and any other cargo none<br>`unit/vehicle-assets/manifest-integrity.test.ts`: gives each of the 8 shells exactly one preset and leaves no preset without a shell | - | - | - | - |
| ASSET-36 | Regeneration satisfies the contract | - | - | - | - | [M-10](manual-tests.md#m-10) |
| ASSET-37 | Raw exports are not committed | `unit/vehicle-assets/asset-contract.test.ts`: accepts a rule for the raw export folder in any of the usual spellings; reports a repository that does not ignore it (no rule, a comment, a later negation, another folder); the repository `.gitignore` holds the rule | - | - | - | - |
| ASSET-39 | Clean repository passes | `unit/vehicle-assets/asset-contract.test.ts`: a conforming fixture repository passes with no violation; the committed repository passes and reports the files it checked; loads the manifest, the GLBs (meshopt-compressed), the record, the presets and the `.gitignore` from a repository folder<br>`unit/vehicle-assets/asset-check.test.ts`: prints the files it checked and exits 0 | - | - | - | - |
| ASSET-40 | All violations reported together | `unit/vehicle-assets/asset-contract.test.ts`: reports an oversized GLB and a GLB with a missing node together, each with its file and rule; formats every violation with its file, rule and detail<br>`unit/vehicle-assets/asset-check.test.ts`: prints every violation with its file and rule and exits 1 | - | - | - | - |
| ASSET-41 | Runs in the standard test run | `unit/vehicle-assets/asset-contract.test.ts`: runs inside the standard test run (the unit project of `npm test`), with no Blender, no browser and no graphics context | - | - | - | - |

## Notes

- No end-to-end test, by design: the part health and maintenance rules (HLT, MNT) are pure domain logic proven at the unit layer; AUTH-02, AUTH-03, AUTH-04, AUTH-05, AUTH-06, AUTH-11, VEH-05, VEH-06, VEH-07, VIEW-03 are proven below the browser (the unit, integration or component layer, as the matrix shows) and by the manual checks where listed.
- AUTH-11 (lockout expiry) needs 15 minutes of clock time, so it is proven with a controlled clock at the unit layer only.
- VIEW-03 and the visual side of VIEW-04, VIEW-05, VIEW-06 and VIEW-07 (what the model looks like and how it moves) cannot be judged by an assertion; the end-to-end tests check the behavior (selection, pause, fallback, no auto-rotation) and the manual checks cover the appearance.

## Checks that are not tied to a scenario ID

| Check | Test |
|-------|------|
| A foreign or missing `Origin` header on a mutating call is refused with 403 and changes nothing (CSRF defense) | E2E: `e2e/api-security.spec.ts` (origin check); unit: `unit/infrastructure/http/origin-check.test.ts`, `unit/infrastructure/http/handle.test.ts` |
| Wrong-role pages answer a real HTTP 403 (`forbidden()`) | E2E: `e2e/api-security.spec.ts` (AUTH-15, VEH-17); component: `component/forbidden.test.tsx`, `component/pages/role-pages.test.tsx` |
