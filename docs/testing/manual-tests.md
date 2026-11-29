# Manual tests

Checks that an automated assertion cannot judge: how the 3D model looks and moves. The end-to-end suite already proves the behavior (selection, rotation pause, 2D fallback, no auto-rotation under reduced motion); these checks cover what a person sees. Each check names the scenario it supports in [traceability.md](traceability.md).

## Setup

1. Start the app with demo data: `npm run db:seed` then `npm run dev` from `twines/` (see the root `README.md`).
2. Sign in as `owner.one@twines.test` (password: `SEED_OWNER_PASSWORD` from your `.env`).
3. Use a browser with WebGL (any current desktop browser) unless the check says otherwise.

The demo vehicles of this owner, by body type: `TWN-GRN` sedan, `TWN-YLW` hatchback, `TWN-ORG` SUV, `TWN-RED` pickup, `TWN-OVR` sedan.

Record for each check: date, browser and version, pass or fail, and a note when it fails.

## Checks

<a id="m-1"></a>
### M-1 Body type selects the model (VIEW-03)

1. Open the health page of `TWN-GRN`, `TWN-YLW`, `TWN-ORG` and `TWN-RED` in turn.
2. Expected: each page shows a 3D model with a different silhouette that matches its body type. The pickup is visibly longer than the hatchback and the SUV is taller than the sedan.

<a id="m-2"></a>
### M-2 The model rotates slowly (VIEW-04, precondition)

1. Open `TWN-ORG` and wait a few seconds without touching anything.
2. Expected: the model turns slowly around its vertical axis (a turn takes about a minute) and the part markers move with it, each colored by its status.

<a id="m-3"></a>
### M-3 Clicking a part zone pauses rotation and opens the details (VIEW-04)

1. While the model rotates, click a colored marker, for example the one for brake pads. A marker is a moving target: click when it passes, or press Tab until a marker is focused and press Enter.
2. Expected: the rotation eases to a stop within about a second and stays stopped. The panel shows the part name, its status as text (Green, Yellow, Orange or Red), the usage percentage, the remaining kilometers and days (or how overdue it is) and the due date.

<a id="m-4"></a>
### M-4 The list and the model stay in sync (VIEW-05)

1. With brake pads selected, pick Engine oil in the parts list.
2. Expected: the panel now shows engine oil, the engine oil marker is highlighted on the model (larger and glowing) and the brake pads marker is back to normal. Clicking a marker on the model likewise marks that part in the list.

<a id="m-5"></a>
### M-5 Reduced motion (VIEW-07)

1. Turn on the system setting that reduces motion (Windows: Settings, Accessibility, Visual effects, Animation effects off; macOS: Accessibility, Display, Reduce motion), or in the browser developer tools emulate `prefers-reduced-motion: reduce` (Rendering tab).
2. Open `TWN-ORG`.
3. Expected: the model is shown and does not rotate. Turning the preference on while the page is open also stops the rotation.

<a id="m-6"></a>
### M-6 WebGL off shows the 2D diagram (VIEW-06)

1. Disable WebGL: in Chrome or Edge turn off hardware acceleration in settings and restart, or start the browser with `--disable-3d-apis`; in Firefox set `webgl.disabled` to `true` in `about:config`.
2. Open `TWN-ORG`.
3. Expected: a 2D side view of a vehicle appears instead of the 3D model, with eight colored zones (six engine-bay parts, tires, brake pads). Each zone can be clicked or focused and activated with Enter or Space, and opens the same panel. No error appears on the page or in the browser console.

<a id="m-7"></a>
### M-7 A faded shell does not intercept clicks (VIEW-22)

Pixel-accurate canvas clicks are unreliable in a headless browser, so the rule is proven in two layers: the unit and component tests check that, while a system is focused, the shell meshes have no raycast and the shell click handlers are not attached; this check confirms it with a real mouse.

1. Open `TWN-GRN` (Toyota Corolla sedan) and click the Engine bay pill.
2. When the camera has settled, click directly on a part where the ghost of the hood overlaps it, for example the filler cap of the engine oil (the small light cylinder near the middle of the head cover) or the battery box.
3. Expected: the part receives the click: its panel opens, its hotspot shows the accent ring and the part is outlined. The faded shell does not react: nothing about the shell changes color, no other part is selected.
4. Repeat for the wheels: click the Wheels and brakes pill, then click the tire and the brake pads through the faded wheel arch.

<a id="m-8"></a>
### M-8 The fade, the transparency and the camera look right (VIEW-20, VIEW-24)

1. Open `TWN-GRN` in a normal browser window and click Engine bay, then press Escape, then click Wheels and brakes, then Back to overview.
2. Expected on entering: the shell fades to a faint ghost in well under a second, the camera turns and zooms onto the engine bay (seen from above) or the front wheel (seen from the side), and the system parts stay fully opaque and in front of the ghost.
3. Expected on leaving: the shell becomes opaque again and the camera returns to the overview position.
4. Transparency sorting: while a system is focused, turn the page with the mouse (drag) a little. The ghost shell must not flicker or draw in front of the system parts at some angles, and the glass must not show the parts of the other system. Note any angle where a part disappears behind the ghost.
5. With reduced motion turned on (see M-5), repeat step 1: the fade and the camera move complete in one step, and the model never turns by itself.

<a id="m-9"></a>
### M-9 Shell sign-off screenshot procedure

Use it for the sign-offs (11-30 and 12-03) and whenever a shell, the lighting or the theme changes.

1. Generator renders (no app needed): from `twines/` run `"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python tools/blender/generate.py -- --target <preset id> --out tools/blender/out --screenshots <absolute folder>`. The folder must be an absolute path. Look at the four views (front three-quarter, side, top, rear): proportions, glass, wheel arches and the nose and tail.
2. App screenshots, light and dark: open the vehicle in a window of about 1280 by 900, switch the theme with the toggle in the header (or emulate the OS scheme), and capture the overview, the engine bay focused, the wheels focused and a keyboard-focused control (press Tab until a pill or the Back to overview button shows its focus ring).
3. Vehicles to cover, one per shell: `TWN-GRN` (Corolla), `TWN-OVR` (generic sedan), `TWN-YLW` (Fit), `TWN-OTH` (generic hatchback, owner two), `TWN-ORG` (Tucson) and `TWN-RED` (Hilux); the generic SUV and the generic pickup have no seeded vehicle (register a vehicle with an unknown SUV or pickup make and model to see them). Each body type must read as itself in the overview: the hatchback is short with a near-vertical tailgate, the SUV is taller with more ground clearance, the pickup has a cab and an open bed; a generic shell must look different from the specific one of its type.
4. For each screenshot record the vehicle, the theme, the system and the date, and compare it with the previous sign-off: the car must be centered and fully visible, the system pills readable (text and badge), the hotspots clear of each other and the focus ring visible in both themes.

<a id="m-10"></a>
### M-10 Regenerating every shell satisfies the contract (ASSET-36)

Needs Blender 5.2.x, so it is a manual check and not part of `npm test`. From `twines/`:

1. `"C:/Program Files/Blender Foundation/Blender 5.2/blender.exe" --background --factory-startup --python tools/blender/generate.py -- --target all --out tools/blender/out`. Expected: one `contract OK` line for each of the 8 shells and for `engine-bay` and `wheel-brake`, and no look-rule error.
2. `npm run assets:optimize` (rewrites `public/models/*.glb`), then `npm run assets:check`. Expected: `10 files checked, no violations`.
3. `git status`: only the GLBs of the shells whose preset or generator changed show as modified; an unchanged shell comes back byte for byte the same.

<a id="m-11"></a>
### M-11 The theme looks right on every page (THEME-05, THEME-06, THEME-07, THEME-08)

The tests prove that the tokens resolve, that the contrast ratios hold and that the scene reads the same values; this check is the human look.

1. In the header theme control choose Light, then Dark, then System (with the operating system set to each in turn). Visit the sign-in and sign-up pages, the vehicle list, a registration form, the technician page and the health page of `TWN-GRN`.
2. Expected in both themes: text is readable on every surface, nothing keeps a light panel on a dark page or the other way round, the status swatches (green, yellow, orange, red) are visible on their surfaces and always sit beside their status text, focus rings are visible on buttons, links, inputs and the viewer controls, and the 3D stage background matches the page.
3. Open the health page with the 2D fallback (see M-6) in both themes: the eight zones keep their status colors.
4. Reload with a manual choice stored: the page must not flash the other theme.

<a id="m-12"></a>
### M-12 The shells read well in both themes and fit the stage (task 16.9, 16.11, 16.12)

1. Open each of the six seeded vehicles (see M-9 for the owners) in a window of about 1280 by 900, in Light and in Dark, with motion allowed so the model turns.
2. Overview, whole turn: the whole vehicle stays inside the stage at every angle, with a margin on every side (no headlamp, bumper or tail touching the edge), for the hatchbacks, the sedans, the SUV and above all the pickup, which is the longest. The system pills may sit over the body.
3. Paint: in Dark the paint keeps its blue-gray color and the shape reads from the shading; it is not a flat pale gray against the dark stage. Windshield and side glass read as dark tinted glass in both themes.
4. Focused system: click Engine bay, then Wheels and brakes. The faded shell must stay readable as a ghost in both themes (its outline and wheel arches visible against the stage), the system parts must stay clear in front of it, and the ghost must still not take clicks (M-7).
5. Record the vehicle, the theme and the result of each check.

## Usability observations

Observed while building and testing the MVP; none is a defect against the specifications.

- Engine-bay parts cluster in the 3D view. Engine oil, oil filter, air filter, spark plugs, coolant and battery sit close together under the hood, so their markers overlap or are hard to hit individually while the model turns. Use the parts list or the Tab key to reach them; the 2D diagram lays them out as separate tiles.
- A vehicle registered without baselines shows every part red. By specification the default baseline is mileage 0 on the purchase date (the conservative assumption that it was never serviced), so a used vehicle looks overdue until the owner enters the real last services in the Service baselines section of the edit page.
- Leaving the body type unselected on the registration form reports "Body type must be sedan, hatchback, suv or pickup" instead of a "required" message; the message is correct but could be friendlier.
- The access denied page (HTTP 403 for a wrong-role page) has no app header, so there is no sign-out button on it; the "Back to start" link leads to the user's own start page.

## Task-based usability sessions

Ask a person who has not seen the app to do each task without help, and note the time taken, the errors made and any hesitation.

| Task | Start | Done when |
|------|-------|-----------|
| Create an account and register a first vehicle | Sign-up page | The vehicle appears in the list |
| Find out which part needs attention first | A vehicle page (for example `TWN-RED`) | The person names the part and says why |
| Read the next recommended maintenance | A vehicle page | The person states the date and the parts |
| Record a serviced part as a technician | Technician search page | The part shows green and the mileage is updated |
