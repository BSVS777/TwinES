# TwinES MVP - Usability evidence

Date of the inspection: 2026-12-04.

**What this is.** An expert heuristic inspection (Nielsen's 10 usability heuristics) plus automated checks run with a script. **It is not a study with real users.** Nobody has timed a participant, no error rate or satisfaction score exists yet, and every severity rating below is the judgment of a single inspector (Nielsen recommends several evaluators). Section 5 gives the protocol for running the real sessions. Every number in sections 2 to 4 was produced by the script run of that date; nothing was estimated.

Screenshots are in `docs/qa/evidence/usability/screenshots/` (34 PNG files, desktop 1366x768 and mobile 390x844). Paths below are relative to this file.

## 1. Method

### 1.1 Approach

1. Read the root `README.md`, `docs/testing/manual-tests.md` (manual checks, "Usability observations", "Task-based usability sessions"), and the part-health and maintenance-schedule specifications to choose realistic test data.
2. Create a new owner account through the public sign-up page and register two vehicles through the UI (a sedan and an SUV). Enter the service baselines through the "Service baselines" form of the edit page so that the statuses are mixed (see 1.4).
3. Walk through every owner-facing screen at 1366x768 and 390x844, in the light and dark themes, and capture screenshots.
4. Measure with Playwright what a script can measure honestly: action counts, keyboard-only completion, focus indicators, labels, contrast ratios from computed styles, horizontal overflow, touch-target sizes and an axe-core run.
5. Evaluate each screen against Nielsen's 10 heuristics, re-verify the 4 existing observations and record new ones (section 3).

### 1.2 Tools and environment

| Item | Value |
|------|-------|
| Date | 2026-12-04 |
| Machine | Windows 11 Pro, Node 24.21.0 |
| App | TwinES MVP, Next.js 16.4.6 **dev server** (Turbopack) on port 3300, existing `dev.db`, `APP_ORIGIN` set to `http://localhost:3300` for that process only |
| Browser | Chromium 159.0.8154.6, headless, Playwright 1.65.1; WebGL through software rendering (SwiftShader) |
| Accessibility engine | axe-core 4.14.1 (the copy already in `node_modules`), tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa and best-practice |
| Desktop viewport | 1366x768 |
| Mobile viewport | 390x844, device scale factor 2, touch enabled. Only the viewport is resized (no mobile device emulation), so the layout viewport stays 390 px wide and horizontal overflow shows as `scrollWidth > clientWidth` |
| Themes | Light and Dark, set through the `twines.theme` key in `localStorage` (the Dark screenshot of the vehicle page was taken by clicking the "Dark" toggle) |
| Test account | `usability-d5a1ce0e@example.test` (owner, created through the sign-up page; password generated at random by the script and not recorded). Two other throwaway accounts exist from a first aborted run and a debugging run |
| Test vehicles | `UBV-328` Toyota Corolla 2018 (sedan) and `UYH-652` Hyundai Tucson 2020 (SUV), left in `dev.db` |

Notes on the environment: the screenshots hide the Next.js development indicator (the round "N" badge) with an injected style rule; it is not part of the product. The run used the development server, not a production build, so page-load speed was not evaluated. No file of the repository (source, tests, configuration, `.env`) was changed.

### 1.3 Scope

| In scope | Not inspected in this session |
|----------|-------------------------------|
| Sign-in, sign-up, root redirect, owner vehicle list (empty and with vehicles), register-vehicle form, vehicle page in 3D and in 2D, next-maintenance section, edit page with service baselines, delete confirmation, access-denied (403) page, light and dark themes | **Technician screens** (technician search page, technician vehicle page with the "mark serviced" action). Technician accounts are not self-service, so no account was available. The technician task of the task table is therefore **not measured**. Also not covered: screen readers, browsers other than Chromium, real touch devices, real GPUs, reduced-motion behavior (covered by the end-to-end suite), time on task, any real user |

### 1.4 Test data and resulting statuses

Today is 2026-12-04. Baselines were entered through the UI. Statuses follow `openspec/specs/part-health/spec.md` (green below 0.50, yellow 0.50 to below 0.75, orange 0.75 to below 1.00, red 1.00 or more).

| Vehicle | Mileage | Part statuses as displayed by the app | Overall | Next maintenance |
|---------|---------|----------------------------------------|---------|------------------|
| `UBV-328` sedan | 62,000 km, 1,000 km/month | Engine oil yellow (59%), Oil filter orange (90%), Air filter orange (77%), Brake pads **red** (107%), Tires green (38%), Battery yellow (57%), Coolant green (26%), Spark plugs green (31%) | Red | 2026-12-04, **Overdue**, parts Oil filter and Brake pads |
| `UYH-652` SUV | 48,000 km, 1,500 km/month | Engine oil yellow (70%), Oil filter green (30%), Air filter orange (85%), Brake pads orange (93%), Tires green (36%), Battery orange (93%), Coolant green (30%), Spark plugs green (20%) | Orange | 2027-01-03, not overdue, parts Engine oil, Air filter and Brake pads |

The three statuses of the spec that matter for the task "which part needs attention first" all appear (green, yellow, orange, red on the sedan). The model loaded as a real 3D shell for both vehicles (`data-model-source="glb"`, shell `sedan-corolla` for the sedan).

## 2. Task analysis

Counting rules: an **action** is one click, one field entry (typing the whole value counts as one) or one selection in a list; one Tab or Enter press is counted separately in the keyboard column. A **screen view** is one page state the person looks at. The "optimal path" is the shortest path the interface offers to a person who knows what to do, taken from the interface structure and confirmed by running it.

| # | Task (from `manual-tests.md`) | Start | Optimal path (actions) | Screen views | Keyboard-only (Tab, Enter) | Other measured values |
|---|-------------------------------|-------|------------------------|--------------|----------------------------|-----------------------|
| 1 | Create an account and register a first vehicle | Sign-up page | **12 actions**: email, password, "Create account" (3); "Register vehicle" link (1); plate, make, model, year, body type (select), mileage, purchase date (7 required inputs); "Register vehicle" button (1). 13 actions if the optional monthly-mileage field is filled. The run typed 93 characters in total (email 31, password 16, vehicle fields 46) | 4 (sign-up, empty list, register form, list with the vehicle); 3 distinct routes | **Yes, completed with no focus loss.** 17 Tab presses and 3 Enter presses (Enter on "Create account", Enter on the "Register vehicle" link, Enter in the last field). 2 Tabs from page load to the first sign-up field; 4 Tabs from the list to the "Register vehicle" link; 1 Tab between consecutive form fields (2 before the last optional field). The date field accepted 8 digits typed without separators in an en-US Chromium (`03012018` became `2018-03-01`) | A vehicle registered this way shows all 8 parts red (see USA-02). Entering real baselines afterwards costs 4 actions per part (select the part, mileage, date, "Save baseline"), so **32 actions per vehicle** for 8 parts |
| 2 | Find out which part needs attention first | A vehicle page (`UBV-328`) | **0 actions** to see it: the summary shows "Overall status: Red" and "Parts: Oil filter, Brake pads", and the parts list shows "Brake pads - Red - Overdue - 107% used - 2,000 km overdue". 1 click on the part (or Enter) opens the detail panel | 1 | **Yes.** 11 Tab presses from page load to the "Brake pads" button (stops: brand link, theme group, Sign out, Back link, Edit link, the two 3D system pills, then the parts in list order), then 1 Enter; the detail panel showed "Brake pads" | At 1366x768 the first red row (the 4th of 8) is fully above the fold (bottom edge at y=756 of 768); 4 of 8 rows are fully visible. At 390x844 **none** of the 8 rows is fully above the fold (first row bottom at y=1041; the red row ends at y=1363). The list is in catalog order, not sorted by severity. See USA-08 and USA-09 |
| 3 | Read the next recommended maintenance | A vehicle page | **0 actions** | 1 | Not applicable: static text, no keys needed | Section "Next maintenance" is fully above the fold at 1366x768 (block spans y=324 to 368) and at 390x844 (y=386 to 479). It states the date (ISO format, with an "Overdue" badge when due), estimated mileage and the grouped parts |
| 4 | Record a serviced part as a technician | Technician search page | **Not measured** (technician screens not inspected in this session) | - | - | - |

## 3. Heuristic findings

Severity scale (Nielsen): 0 = not a usability problem, 1 = cosmetic, 2 = minor, 3 = major (important to fix), 4 = usability catastrophe. No finding reached 4. Severities are provisional (one inspector).

### 3.1 Summary

| Severity | Count | IDs |
|----------|-------|-----|
| 4 | 0 | - |
| 3 | 2 | USA-02, USA-05 |
| 2 | 9 | USA-01, USA-06, USA-07, USA-08, USA-09, USA-10, USA-11, USA-12, USA-15 |
| 1 | 5 | USA-03, USA-04, USA-13, USA-14, USA-16 |

Re-verification of the four observations of `manual-tests.md`: USA-01 (engine-bay clustering) is **partly not reproduced** with the current 3D shells; USA-02, USA-03 and USA-04 are **reproduced** (details below).

### 3.2 Findings

| ID | Heuristic | Screen and screenshot | Description (observed) | Sev | Recommendation |
|----|-----------|-----------------------|------------------------|-----|----------------|
| USA-01 | H7 Flexibility and efficiency; H4 Consistency (re-check of observation 1) | Vehicle page, 3D: `08-vehicle-3d-overview-sedan-desktop.png`, `09b-vehicle-3d-engine-bay-focus-part-selected-desktop.png` | The original note says engine-bay markers overlap. With the current shells the overview shows only two system pills ("Engine bay", "Wheels and brakes"; no overlap in 6 samples taken while the model turned). After opening Engine bay there are 6 part markers, **0 of 15 pairs overlap** at 1366x768 and at 390x844; the closest centers are 32.8 px and 31.7 px apart. What remains: the markers are 20x20 px dots with no visible text, and the system pills move while the model turns. An automated pointer click on the "Engine bay" pill timed out at 390x844 ("element is not stable" for 30 s), while it succeeded at 1366x768; focus plus Enter worked in both. Whether a person can hit the moving pill on a phone was not tested by hand | 2 | Pause the rotation while the pointer is over the stage or a pill (the app already pauses it after a part click); consider a larger hit area for the markers. Keep the list and Tab as the equivalent path (already present). Confirm with a real touch device |
| USA-02 | H1 Visibility of system status; H10 Help and documentation (observation 2) | Vehicle page right after registration: `07b-vehicle-page-without-baselines-all-red-desktop.png` | Reproduced. A vehicle registered without baselines shows **all 8 parts Red and Overdue** with figures such as "1778% used", "57,000 km overdue", "3,020 days overdue" and due dates from 2018. Nothing on the page says that this comes from the default baseline (mileage 0 on the purchase date) or points to the "Service baselines" section. Fixing it takes 32 actions per vehicle (4 per part, measured), one part at a time | 3 | On a vehicle with no baselines, show a notice with a link to the baselines form; offer a one-step "all serviced at purchase / at current mileage" or a single form for the 8 parts; consider a neutral "Not set" status instead of red |
| USA-03 | H9 Help users recognize, diagnose and recover from errors (observation 3, extended) | `06-register-vehicle-all-errors-desktop.png`, `03-sign-up-errors-empty-desktop.png`, `01b-sign-in-empty-submit-errors-desktop.png` | Reproduced and extended. An empty body type reports "Body type must be sedan, hatchback, suv or pickup". Other empty fields say "Plate is required", but an empty email says "Enter a valid email address" and an empty purchase date says "Purchase date must be a real date written as YYYY-MM-DD" (the field is a date picker). Messages are next to the field, state what is wrong, and are readable (all pass contrast) | 1 | Use "X is required" for empty values and keep the format messages for wrong values |
| USA-04 | H3 User control and freedom; H4 Consistency (observation 4, extended) | `14-forbidden-403-owner-on-technician-page-desktop.png`, `14-forbidden-403-mobile.png` | Reproduced. The 403 page (status 403 confirmed) has no `<header>`, no sign-out button and a single link "Back to start" to `/vehicles`. New: its `<title>` is "Find a vehicle \| TwinES" (the technician page title), while the heading says "Access denied" | 1 | Render the page inside the app shell or add a sign-out control; give the page its own title ("Access denied") |
| USA-05 | H7 Flexibility and efficiency (responsive layout) | Every signed-in page at 390 px: `07-vehicle-list-mobile.png`, `08b-vehicle-page-sedan-fullpage-mobile.png`, `12-edit-vehicle-service-baselines-mobile.png` | At 390 px the header (theme group, e-mail, "Sign out") is wider than the screen: `scrollWidth` 456 against `clientWidth` 390 (**66 px of horizontal overflow**) on 8 of the 9 signed-in states measured (all except the 403 page); the "Sign out" button ends at x=456 and wraps to two lines. The elements that overflow are `div.account` and `button.signOut`. The test e-mail has 31 characters; shorter e-mails would overflow less, which was not measured. Sign-in, sign-up and the 403 page do not overflow | 3 | Let the account block wrap or move e-mail and theme toggle into a menu on narrow screens; truncate the e-mail with an ellipsis |
| USA-06 | H9 Recover from errors; H1 Visibility | Sign-in with wrong password: `02-sign-in-wrong-password-desktop.png`; register form with errors: `06-register-vehicle-all-errors-desktop.png` | When a submit **button** is activated and the server (or the validation) answers with errors, the button is disabled while the request runs and focus falls to `<body>` ("BODY (focus lost)" on the register form and after the wrong-password sign-in). Pressing Enter inside a field keeps focus in that field. Errors are exposed well (7 of 7 invalid fields have `aria-describedby` pointing to their message; messages are in `aria-live` regions; the form-level error is `role="alert"`), but focus is not moved to the first error | 2 | After a failed submit, return focus to the submit button or move it to the first invalid field |
| USA-07 | H5 Error prevention; keyboard support | `13-delete-confirmation-desktop.png` | The delete flow is good (two steps, names the plate, says "This cannot be undone", has Cancel). But activating "Delete vehicle" replaces the button with the confirmation group and focus falls to `<body>`; a keyboard or screen-reader user must Tab from the top of the page again | 2 | Move focus to the confirmation (for example to "Cancel", the safe choice) when it opens, and back to "Delete vehicle" on cancel |
| USA-08 | H1 Visibility of system status | Vehicle page: `09-vehicle-3d-part-selected-brake-pads-desktop.png` | The "Part details" panel sits under the 3D stage, away from the list used to select. At 1366x768 with the page at the top, selecting Engine oil or Brake pads from the list leaves the panel at y=741-1051 with a 768 px viewport, so only about 27 px of it is visible. At 390x844 the panel is above the list: after clicking "Brake pads" the panel is at y=-263 to 50 (off screen above), and for "Spark plugs" at y=-367 to -57. The selected row is highlighted, but the detail the person asked for is not in view | 2 | Scroll the panel into view on selection, or place the details beside/within the list item, or show the key detail in the selected row |
| USA-09 | H7 Efficiency; H6 Recognition rather than recall | Vehicle page at 390x844: `08b-vehicle-page-sedan-fullpage-mobile.png` | The parts list is in catalog order. On a phone no row is fully visible without scrolling (3D stage and detail placeholder come first); the red row is the 4th. The summary does name the parts of the next maintenance, which helps task 2, but the list itself does not surface the worst part first | 2 | Sort or group the list by severity (or add a "Needs attention" group at the top) |
| USA-10 | H2 Match with the real world; H4 Consistency | Detail panel and list row of Brake pads: `09-vehicle-3d-part-selected-brake-pads-desktop.png` | One row says "107% used", "2,000 km overdue", "18 days left" and "Due 2026-10-06" while today is 2026-12-04. The due date shown is the earlier of the km-based and the time-based dates, so it is in the past while the time dimension still has 18 days left. Read together the figures look contradictory | 2 | Label each figure with its dimension ("by distance: overdue", "by time: 18 days left") or state "Overdue by distance" and show the due date of the dimension that is overdue |
| USA-11 | H4 Consistency and standards (WCAG 2.5.3 Label in Name) | 3D system pills: `08-vehicle-3d-overview-sedan-desktop.png` | axe-core reports `label-content-name-mismatch` (impact serious, 2 nodes) in both themes: the visible text of each pill is "Engine bay Orange" while its accessible name is "Engine bay, attention: Orange". Voice-control users who say what they see may not activate it | 2 | Make the accessible name start with the visible text (for example "Engine bay Orange, attention") |
| USA-12 | H8 Aesthetic and minimalist design; H7 (legibility, touch targets) | 2D diagram: `10-vehicle-2d-diagram-desktop.png` | Zone labels render at 7.4 px (desktop) and 5.3 px (390 px viewport). The brake-pads zone is 24x24 px at desktop and 17x17 px at 390 px; six engine-bay tiles are 52x27 px (desktop) and 37x19 px (mobile). The zones are real buttons with status in their accessible name, and the same data is in the list | 2 | Enlarge the diagram text and wheel zones, or use the list as the primary view on narrow screens |
| USA-13 | H4 Consistency; accessibility of status (WCAG 1.4.1, 1.4.11) | 3D part markers: `09b-vehicle-3d-engine-bay-focus-part-selected-desktop.png` | In 3D the part markers (20x20 px dots) show status by color only; their accessible name carries the status ("Engine oil: Yellow") and the list shows it as text. The status square beside the text has a fill that is weak on its surface in places (yellow 1.43:1 and orange 2.61:1 in Light, red 2.96:1 in Dark) but a dark ring (7.59:1 Light, 13.62:1 Dark) and the word beside it | 1 | Add a shape or letter to the markers; no change needed for the list swatches |
| USA-14 | H4 Consistency and standards | Register and edit forms, vehicle page | Date inputs use the browser's locale picker (mm/dd/yyyy in the test browser) while the app displays and demands ISO `YYYY-MM-DD` (due dates, error text) | 1 | Show dates in one format everywhere, or add the expected format as hint text |
| USA-15 | H10 Help and documentation | Vehicle page | No legend or help tells what Green, Yellow, Orange and Red mean (the 50%, 75% and 100% thresholds) or how baselines work; the only help text is "Maintenance intervals are generic estimates, not manufacturer data." (a strength, but not a legend). No help page was found | 2 | Add a short legend (thresholds and what a baseline is), for example as a disclosure near the list |
| USA-16 | H8 Aesthetic and minimalist design | Vehicle page: `08-vehicle-3d-overview-sedan-desktop.png` | The 3D stage is 476x298 px at 1366 px wide and the vehicle fills a small part of it; the stage is not the dominant element of the page | 1 | Consider a taller stage or tighter camera framing (expert judgment, not measured against users) |

### 3.3 Strengths by heuristic

| Heuristic | Strengths observed (evidence) |
|-----------|-------------------------------|
| H1 Visibility of system status | Every status is a word beside a swatch; the overall status and an "Overdue" badge are on the summary; the 3D stage exposes `aria-busy` while loading and a ready state; buttons show "Signing in...", "Saving...", "Deleting..." while pending; "Baseline saved" appears as a status message; a selected part is announced inside its system pill ("Selected part inside") |
| H2 Match with the real world | Plain words ("3,500 km left", "74 days left", "Overdue"); parts have everyday names; the notice states the intervals are generic estimates |
| H3 User control and freedom | "Back to overview" button and Escape leave a focused system (verified: phase returns to idle); "Cancel" in the delete step; "Back to my vehicles" and "Edit vehicle" links; 2D fallback when WebGL is off |
| H4 Consistency and standards | Same field, error and button styles on all forms; same status vocabulary in list, panel, summary and diagram; light and dark themes use shared tokens (all pages pass contrast in both) |
| H5 Error prevention | Two-step delete that names the plate and the consequence; server-side validation of every field; the sign-in error is generic ("Invalid email or password") |
| H6 Recognition rather than recall | All 8 parts and their figures are visible in one list next to the model; no input uses a placeholder as its label (0 found) |
| H7 Flexibility and efficiency | The first task completes with the keyboard alone (17 Tab, 3 Enter); the parts list is an alternative to the 3D markers; the theme toggle offers System, Light and Dark; implicit submit with Enter works |
| H8 Aesthetic and minimalist design | Few screens per task (task 1: 4 screen views; tasks 2 and 3: 1); the first screen after sign-up has one clear action; no content competes with the list |
| H9 Error recovery | Messages are next to the field, in plain language, and exposed to assistive technology (7 of 7 invalid fields linked to their message); the empty state says "You have no vehicles yet" with a "Register vehicle" action |
| H10 Help and documentation | Persistent hint for the password rule and the monthly-mileage default ("Defaults to 1,000 km"); the generic-estimate notice on the vehicle page |

### 3.4 Observations from `manual-tests.md`: re-verification

| Observation | Result | Evidence |
|-------------|--------|----------|
| Engine-bay parts cluster in 3D | Not reproduced as written; residual issue in USA-01 | 6 markers, 0/15 overlapping pairs at both viewports after opening Engine bay |
| A vehicle without baselines shows every part red | Reproduced (USA-02) | 8 of 8 parts "Red Overdue", 222% to 1778% used |
| Unselected body type reports "must be sedan, hatchback, suv or pickup" | Reproduced (USA-03) | Text read from the page |
| The 403 page has no header or sign-out; "Back to start" leads to the user's start page | Reproduced (USA-04) | 0 `<header>` elements; single link to `/vehicles`; status 403 |

## 4. Accessibility indicators

Automated, on 13 page states (including error states, the delete confirmation and the 2D view) in each theme at 1366x768 unless noted. "Pass" means the measured value meets the target; "Fail" does not; "Partial" is stated with the reason. This is not a full WCAG audit.

| # | Metric | Measured value | Target | Result |
|---|--------|----------------|--------|--------|
| 1 | Task 1 completed with Tab/Enter only | Yes: 17 Tab, 3 Enter, 0 focus-loss events on the happy path | Completable | Pass |
| 2 | Task 2 reachable with Tab/Enter only | Yes: red part reached in 11 Tab presses, panel opened with Enter | Completable | Pass |
| 3 | Focus kept after a failed submit by button | Focus lost to `<body>` (register form, sign-in) | Focus stays in the form or moves to the error | Fail |
| 4 | Focus kept when the delete confirmation opens | Focus lost to `<body>` | Focus moves to the new content | Fail |
| 5 | Visible focus indicator on keyboard focus | 65 of 65 focus stops per theme had an outline (8 page types, dev-tools element excluded); all matched `:focus-visible` | Every stop | Pass |
| 6 | Focus indicator contrast against its surroundings | Lowest 5.69:1 (Light), 6.54:1 (Dark); the 3D-stage pills are measured against the stage's flat ancestor color, so those values are approximate | 3:1 (WCAG 1.4.11) | Pass |
| 7 | Form controls reachable with `getByLabel` | Sign-in 2/2, sign-up 2/2, register 8/8, edit 11/11 (vehicle form plus baseline form); theme radios 3/3; controls with a `label` in the DOM: all | 100% | Pass |
| 8 | Error messages linked to their field (`aria-describedby`) | 7 of 7 invalid fields on the register form | 100% | Pass |
| 9 | Status conveyed by more than color: parts list, detail panel, summary, 3D system pills | Status is also text in all (8 of 8 list rows) | Text or icon besides color | Pass |
| 10 | Status conveyed by more than color: 3D part markers and 2D wheel zones | 8 of 8 3D part markers (6 engine bay plus 2 wheel) have no visible text; the 2D tires and brake-pads zones have no label inside the shape. All have the status in their accessible name | Visible text or shape | Partial |
| 11 | Body-text contrast, Light | Lowest 5.69:1 over 456 element checks; 0 below threshold | 4.5:1 (3:1 for large text) | Pass |
| 12 | Body-text contrast, Dark | Lowest 6.32:1 over 456 element checks; 0 below threshold | 4.5:1 | Pass |
| 13 | Status text ("Yellow", "Orange"...) contrast | 16.40:1 Light, 17.87:1 Dark (same for all four statuses) | 4.5:1 | Pass |
| 14 | "Overdue" badge text contrast | 6.47:1 in both themes | 4.5:1 | Pass |
| 15 | 3D system pill text contrast | 17.61:1 Light, 16.40:1 Dark | 4.5:1 | Pass |
| 16 | Status swatch fill vs surface (non-text) | Light: green 4.78, yellow 1.43, orange 2.61, red 6.03. Dark: green 3.74, yellow 12.52, orange 6.84, red 2.96. Swatch ring: 7.59 Light, 13.62 Dark | 3:1 | Partial: fill alone fails for yellow and orange (Light) and red (Dark); ring passes and a word sits beside every swatch |
| 17 | 2D engine-bay tile label contrast | Lowest 5.13:1 (6 of 8 zones; labels of the two wheel zones were not measured). axe-core could not decide `color-contrast` for 8 SVG nodes (reported as incomplete) | 4.5:1 | Pass (measured zones) |
| 18 | 2D diagram label size as rendered | 7.4 px (1366) and 5.3 px (390) | At least 12 px is a common rule of thumb, not a WCAG criterion | Fail (informational) |
| 19 | axe-core violations, 13 states x 2 themes | 1 distinct rule: `label-content-name-mismatch` (serious, 2 nodes) on both 3D states in both themes; 0 violations on the other 22 state-theme runs | 0 | Fail (1 rule) |
| 20 | Horizontal overflow at 390 px (`scrollWidth` vs `clientWidth`) | See table below: 0 px on 4 states, 66 px on 8 states | 0 px | Fail (8 of 12 states) |
| 21 | Touch-target size at 390 px (WCAG 2.2 SC 2.5.8, minimum 24x24 CSS px) | Sign-in and sign-up: no target under 24 px. Vehicle 3D page: "Back to my vehicles" 143x22. 2D page: that link plus 7 diagram zones with a side under 24 px (37x19, 17x17). 403 page: "Back to start" 93x22. Spacing exceptions were not evaluated; inline links excluded | 24x24 | Fail |
| 22 | Document language, title, structure | `lang="en"`; a title on every page; exactly one `<h1>` and one `<main>` on each of the 13 states; viewport meta `width=device-width, initial-scale=1` (zoom not blocked) | Present | Pass |

Horizontal overflow at 390x844 (Light theme, `scrollWidth` / `clientWidth`):

| State | scrollWidth / clientWidth | Overflow |
|-------|---------------------------|----------|
| Sign-in | 390 / 390 | 0 px |
| Sign-up | 390 / 390 | 0 px |
| Sign-up with errors | 390 / 390 | 0 px |
| Vehicle list | 456 / 390 | 66 px |
| Register-vehicle form | 456 / 390 | 66 px |
| Register-vehicle form with errors | 456 / 390 | 66 px |
| Vehicle page, 3D | 456 / 390 | 66 px |
| Vehicle page, 3D, part selected | 456 / 390 | 66 px |
| Vehicle page, 2D | 456 / 390 | 66 px |
| Edit page | 456 / 390 | 66 px |
| Edit page, delete confirmation open | 456 / 390 | 66 px |
| 403 page | 390 / 390 | 0 px |

The root page `/` signed out redirected (307) to `/sign-in` (`04-root-signed-out-redirects-to-sign-in-desktop.png`), so it shares the sign-in measurements.

### 4.1 Limits of these measurements

- Contrast was computed from computed styles over the first opaque ancestor background; elements over the 3D canvas were skipped by the sweep and the 3D scene itself (paint, lighting) was judged only by eye.
- The focus-indicator and touch-target checks cover the controls reached with Tab and the controls visible on load.
- Time on task, error rate, satisfaction and comprehension were not measured: they need people (section 5).
- The Chromium build and the software WebGL renderer differ from a user's device; the 3D screenshots show the product's own render, not the quality of a particular GPU.

## 5. Protocol for real user sessions

Use this as is. It needs a facilitator and an observer (or a screen recording).

### 5.1 Participants

- Number: 5 per round is the usual rule of thumb for finding the main problems (Nielsen and Landauer); run a second round after fixing the major ones.
- Profile: adults who own or regularly drive a car and have **not** seen TwinES; mix of ages; at least one person with little experience of maintenance terms; at least one who normally uses a phone for web tasks. For task 4, a person who works as a mechanic or technician, or a team member playing that role if none is available (then mark it as a proxy in the results).
- Excluded: anyone who took part in building or testing TwinES.

### 5.2 Setup

- A clean database with a seeded technician account (`tech@twines.test`, password from the team's `.env`, not written here) and the five demo vehicles of the README; a sign-up with a new e-mail for task 1.
- Desktop browser at about 1366x768 and, for at least two participants, a phone. Record the screen and audio only with consent.
- Think-aloud: ask the participant to say what they look at and expect. The facilitator does not help, point or explain; if the participant is stuck for 3 minutes the task is stopped and marked as failed.

### 5.3 Consent line (read aloud, in Spanish; English gloss below)

> "Vamos a probar una aplicación, no a evaluarte a ti. Puedes parar en cualquier momento sin dar explicaciones. Anotaremos lo que haces y dices, y grabaremos la pantalla solo si estás de acuerdo; los datos se usan únicamente para mejorar la aplicación y no se asocian a tu nombre. ¿Estás de acuerdo en participar?"

English gloss: "We are testing an application, not evaluating you. You can stop at any time without giving a reason. We will note what you do and say, and record the screen only if you agree; the data are used only to improve the application and are not tied to your name. Do you agree to take part?"

### 5.4 Tasks and success criteria

Give each task on a card, in this order. Do not use the words of the interface in the card.

| # | Task card (what the participant reads) | Start | Success criterion (observer checks) | Optimal path (from section 2) |
|---|-----------------------------------------|-------|--------------------------------------|-------------------------------|
| 1 | "Create an account and add your car to the application." | Sign-up page | The vehicle appears in the list of vehicles | 12 actions, 4 screen views |
| 2 | "This car belongs to you. Which part needs attention first, and how do you know?" | Vehicle page of a demo vehicle with red parts (for example `TWN-RED`) | Names a part that is red or overdue **and** gives a correct reason from the screen (used percentage, overdue distance or time, or due date) | 0 actions to see it; 1 click to open the detail |
| 3 | "When should you take the car to the workshop next, and for what?" | A vehicle page | States the date shown in "Next maintenance" and the parts listed there | 0 actions |
| 4 | "You are the technician. You have just changed the engine oil of this car. Record it in the application." | Technician search page | The part shows green and the mileage on the vehicle is updated to the value given on the card | Not yet measured |

Scoring for each task: success = 1 (completed without help), partial = 0.5 (completed with a detour of 2 or more wrong screens or after one hint requested by the participant), failure = 0 (gave up, stopped at 3 minutes, or wrong answer).

### 5.5 Metrics

| Metric | How to record it | Notes |
|--------|------------------|-------|
| Task success rate | Number of successes divided by number of participants, per task; report partials separately | Report the count as well as the percentage (with 5 participants one person is 20 points) |
| Time on task | Seconds from the end of reading the card to the participant saying "done" or the criterion being met, taken from the recording | Report the median and the range; exclude failures from the median and list them |
| Errors | Count per task: wrong click or wrong field that needs undoing, validation messages triggered, wrong screens opened | Note the screen and the message |
| Hesitations and comments | Free notes with a timestamp | Quote the participant |
| Single Ease Question (SEQ) | Right after each task: "En general, esta tarea fue: 1 = muy difícil ... 7 = muy fácil." | One integer per task |
| System Usability Scale (SUS) | Once, after the last task | Items below, scored with the formula below |

**SUS items (Spanish).** Answer each from 1 (totalmente en desacuerdo) to 5 (totalmente de acuerdo).

1. Creo que me gustaría usar este sistema con frecuencia.
2. Encontré el sistema innecesariamente complejo.
3. Pensé que el sistema era fácil de usar.
4. Creo que necesitaría el apoyo de un técnico para poder usar este sistema.
5. Encontré que las diversas funciones de este sistema estaban bien integradas.
6. Pensé que había demasiada inconsistencia en este sistema.
7. Imagino que la mayoría de las personas aprenderían a usar este sistema muy rápidamente.
8. Encontré el sistema muy incómodo de usar.
9. Me sentí muy seguro(a) al usar el sistema.
10. Necesité aprender muchas cosas antes de poder empezar a usar el sistema.

**SUS scoring.** For each odd item (1, 3, 5, 7, 9) the contribution is `answer - 1`. For each even item (2, 4, 6, 8, 10) the contribution is `5 - answer`. Add the ten contributions (0 to 40) and multiply by 2.5. The result is a score from 0 to 100 per participant; report the mean across participants. A score is not a percentage. Published benchmarks (an average of about 68 across many systems) are a comparison aid only; with 5 participants treat the mean as indicative.

### 5.6 Results table (empty, for the team)

Per task and participant:

| Participant | Profile (age range, device, experience) | Task | Success (1 / 0.5 / 0) | Time (s) | Errors | SEQ (1-7) | Hesitations, comments, screen where it happened |
|-------------|-----------------------------------------|------|-----------------------|----------|--------|-----------|--------------------------------------------------|
| P1 |  | 1 |  |  |  |  |  |
| P1 |  | 2 |  |  |  |  |  |
| P1 |  | 3 |  |  |  |  |  |
| P1 |  | 4 |  |  |  |  |  |
| P2 |  | 1 |  |  |  |  |  |
| P2 |  | 2 |  |  |  |  |  |
| P2 |  | 3 |  |  |  |  |  |
| P2 |  | 4 |  |  |  |  |  |
| P3 |  | 1 |  |  |  |  |  |
| P3 |  | 2 |  |  |  |  |  |
| P3 |  | 3 |  |  |  |  |  |
| P3 |  | 4 |  |  |  |  |  |
| P4 |  | 1 |  |  |  |  |  |
| P4 |  | 2 |  |  |  |  |  |
| P4 |  | 3 |  |  |  |  |  |
| P4 |  | 4 |  |  |  |  |  |
| P5 |  | 1 |  |  |  |  |  |
| P5 |  | 2 |  |  |  |  |  |
| P5 |  | 3 |  |  |  |  |  |
| P5 |  | 4 |  |  |  |  |  |

SUS per participant (answers 1-5):

| Participant | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Q7 | Q8 | Q9 | Q10 | Sum of contributions (0-40) | SUS (x 2.5) |
|-------------|----|----|----|----|----|----|----|----|----|-----|-----------------------------|-------------|
| P1 |  |  |  |  |  |  |  |  |  |  |  |  |
| P2 |  |  |  |  |  |  |  |  |  |  |  |  |
| P3 |  |  |  |  |  |  |  |  |  |  |  |  |
| P4 |  |  |  |  |  |  |  |  |  |  |  |  |
| P5 |  |  |  |  |  |  |  |  |  |  |  |  |
| Mean |  |  |  |  |  |  |  |  |  |  |  |  |

Summary per task (fill after the sessions):

| Task | Success rate | Median time (s) | Total errors | Mean SEQ | Findings confirmed from section 3 |
|------|--------------|-----------------|--------------|----------|-----------------------------------|
| 1 |  |  |  |  |  |
| 2 |  |  |  |  |  |
| 3 |  |  |  |  |  |
| 4 |  |  |  |  |  |

After the sessions, confirm, change the severity of, or discard each of USA-01 to USA-16 using what was observed, and add new findings with the same format.
