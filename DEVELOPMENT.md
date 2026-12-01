# GetPass — Development Status

_Last updated: 1 Dec 2026_

GetPass is a gate pass / weighbridge / quality / stores management system with three codebases sharing one backend contract:

| Part | Stack | Folder |
|---|---|---|
| Backend | FastAPI (Python) | `Backend/` |
| Web app | React + Vite | `Frontend/` |
| Mobile app | React Native CLI (not Expo) | `GetPassMobile/` |

---

## Backend (`Backend/`)

FastAPI app (`app/main.py`) with routers per domain:

- `routers/auth.py` — login, role-based access
- `routers/gate_in.py`, `routers/entries.py` — gate in/out, entry log
- `routers/weighments.py` + `weighing.py` — gross/tare weight capture
- `routers/quality.py`, `routers/quality_integration.py` — quality results
- `routers/grn.py` + `grn_posting.py`, `grn_views.py`, `goods_receipts.py` — stores/GRN
- `routers/dashboard.py` + `dashboard_summary.py` — dashboard numbers
- `routers/users.py` — user management
- `routers/projects.py` — project master data (`GET` open to any user, `POST`/`PATCH`/`DELETE` admin-only; delete blocked if the project still has machines or passes)
- `routers/weighbridge_machines.py` — weighbridge machine setup per project (`GET` open to any user, filterable by `project_id`; `POST`/`PATCH`/`DELETE` admin-only)
- `routers/uploads.py` + `photo_storage.py` — photo capture/storage
- `pass_creation.py`, `pass_queries.py`, `pass_states.py`, `pass_views.py` — gate pass lifecycle
- `audit.py`, `site_settings.py`, `integration_events.py` — audit log, site config, integration hooks
- `integrations/` — OCR, PO lookup, weighbridge indicator, mock data for external systems

Role model (security_guard, weighbridge_operator, quality, stores, admin/superadmin, etc.) is enforced here and mirrored into both frontends rather than re-invented per client.

**Gate-in machine gating (added 1 Dec 2026):** `POST /api/entries` now requires `project_id` (int) + `machine_key` (string) instead of free-text `project_name`. The server resolves the matching `WeighbridgeMachine` row by `machine_key`, checks its `project_id` matches and its `status` is `active`, and rejects with 403 (generic "Invalid project or machine key" / "This weighbridge machine is inactive") otherwise. `project_id`/`project_name` on the created `VehicleEntry` are then set from that machine's `Project`, never trusted from client input. See `pass_creation._resolve_weighbridge_machine`.

**⚠️ Not yet updated for this:** the web app's (`Frontend/`) gate-in screen still sends the old free-text `project_name` and will get a 422 until it's updated to send `project_id` + `machine_key`. The mobile app's gate-in flow was updated (see below); the web app was not — no teammate is currently scoped to GetPass's web frontend.

## Web app (`Frontend/`)

React + Vite SPA. `src/pages` for screens, `src/components/ui` for a shared design system (Input/Select/PageHeading/banners), `src/i18n/strings` for Hindi/Marathi translations, `src/offline` for offline/queue handling, `src/context` and `src/hooks` for state and data access, `src/navigation` for routing.

Recent web-side work: Weighbridge tab (pending/all queue, camera capture, weight/photo API), guard language toggle (Hindi/Marathi) and guard role restrictions (blocked from weight/photo endpoints, Weighbridge tab hidden for security_guard), UI consistency pass (shared banner/PageHeading components, disabled input states, aria-busy on login).

## Mobile app (`GetPassMobile/`)

React Native CLI project talking to the same FastAPI backend via Bearer-token auth (not a separate API).

**Screens built** (`src/screens/`):
- `LoginScreen` — auth
- `DashboardScreen` — role-aware home / summary
- `gate/EntryListScreen`, `gate/EntryDetailScreen`, `gate/NewEntryScreen` — gate in/out, entry log
- `weighbridge/WeighbridgeScreen`, `weighbridge/WeighCaptureScreen` — weighbridge queue + capture
- `weighbridge/WeighbridgeMachinesScreen` — read-only list of weighbridge machines, open to every role, filterable by project (picker, not free text)
- `weighbridge/WeighbridgeMachineSetupScreen` — admin-only create/edit/activate-deactivate/delete for machines, project picked via `ProjectSelect`
- `weighbridge/MachineAssignmentScreen` — one-time/re-assignable "pick a project + active machine for this device" screen (admin/security_guard only); the choice is persisted locally and auto-attached to every gate-in
- `quality/QualityQueueScreen`, `quality/QualityResultScreen` — quality queue + result capture
- `stores/GrnListScreen`, `stores/GrnDetailScreen` — stores/GRN + entry log
- `UsersScreen`, `AccountScreen`, `SettingsScreen` (API host config), `MoreScreen`

**Supporting layers:**
- `api/` — one file per domain (auth, entries, grn, quality, weighments, dashboard, users, projects, weighbridgeMachines), mirroring the backend routers
- `device/assignedMachine.ts` — AsyncStorage-backed read/write/clear of the device's assigned `{project_id, project_name, machine_key, machine_name}`; `queries/useAssignedMachineQueries.ts` wraps it in React Query
- `components/ProjectSelect.tsx` — shared modal picker for choosing a project by name (same pattern as the role picker in `UsersScreen`), used by the machine setup/assignment/filter screens
- `auth/AuthContext.tsx`, `auth/tokenStorage.ts` — Keychain-backed token storage/migration
- `navigation/RootNavigator.tsx`, `navigation/TabNavigator.tsx`, `navigation/roleActions.ts` — role-to-action mapping copied from the backend's own role tuples
- `components/BrandHeader.tsx`, `components/icons/TabBarIcon.tsx`, `components/ui.tsx` — shared header, tab icons (react-native-svg + Material Symbols paths), base UI kit
- `utils/formatPlate.ts`, `utils/apiError.ts` — plate formatting, API error normalization (now also recognizes the stale-machine-assignment 403s)
- App icon regenerated for all Android mipmap densities and iOS AppIcon sizes

**Gate-in now requires a device machine assignment (added 1 Dec 2026):** `NewEntryScreen` reads the assigned machine from `device/assignedMachine.ts` and includes `project_id`/`machine_key` on every create-entry call automatically — no per-entry picker. If no machine is assigned, a banner blocks "Create pass" and links to `MachineAssignmentScreen`. If the backend rejects the stored assignment (machine deactivated/deleted/reassigned elsewhere), the stale local assignment is cleared automatically and the user is prompted to reassign.

**Known gap:** there is currently no mobile screen to *create* a new project (`POST /api/projects` is admin-only and not surfaced in the app yet) — only to assign a machine to an existing one. An admin onboarding a brand-new project from the field can't do it from the mobile app yet.

## Database schema (SQLAlchemy ORM)

All tables are defined as SQLAlchemy models in `Backend/app/models.py` (`Base` from `app/database.py`). PostgreSQL backend; the app creates tables on startup but not the database itself. Every timestamp is naive UTC, set in Python. `PassWeighment`, `PassAuditLog` and `IntegrationEvent` are insert-only (no in-place updates — a correction adds a new row).

### `vehicle_entries` — the core gate pass record
| Column | Type | Notes |
|---|---|---|
| id | PK int | |
| vehicle_number | string(20) | indexed |
| project_id | int, FK → projects.id | nullable; set from the authenticated `WeighbridgeMachine` at gate-in, not trusted client text |
| project_name, subproject_name | string(100) | nullable; `project_name` is a point-in-time snapshot, kept even if the project is later renamed |
| driver_name | string(100) | required |
| driver_phone | string(20) | nullable |
| material_description | string(200) | nullable |
| material_quantity | numeric(10,2) | nullable |
| material_unit | string(20) | nullable |
| purpose | string(50) | nullable |
| reference_doc_number | string(50) | nullable |
| supplier_transporter_name | string(100) | nullable |
| entry_time | datetime | default now |
| exit_time | datetime | nullable |
| gross_weight, weight_unit, weighed_at | — | denormalized copy of the current weighment, for list screens |
| weighed_by_id | FK → users.id | nullable |
| created_at | datetime | default now |
| pass_type | string(10) | default `general` |
| pass_state | string(20) | default `GATE_IN`, indexed |
| pass_state_changed_at | datetime | nullable |
| client_ref | string(36) | nullable, unique where set |
| gate_in_method | string(10) | nullable |
| created_by_id | FK → users.id | nullable |
| po_number | string(50) | indexed |
| challan_number | string(50) | nullable |
| po_lookup_status | string(15) | nullable |
| po_lookup_snapshot | text | nullable |
| anpr_confidence, po_ocr_confidence, challan_ocr_confidence | numeric(5,2) | nullable |
| manual_override | bool | default false |
| cancelled_reason | unicode(200) | nullable |

Relationships: `photos` (→ `vehicle_entry_photos`), `challan_lines` (→ `pass_challan_lines`), `weighments` (→ `pass_weighments`, view-only), `goods_receipt` (→ `goods_receipts`, one-to-one, view-only), `quality_results` (→ `quality_results`, view-only).

### `vehicle_entry_photos`
id · entry_id (FK → vehicle_entries) · file_path · uploaded_by_id (FK → users) · uploaded_at · kind (default `vehicle`) · weighment_id (FK → pass_weighments, nullable)

### `pass_challan_lines`
id · entry_id (FK → vehicle_entries) · line_no · material · quantity · uom · ocr_confidence. Unique constraint on (entry_id, line_no).

### `pass_weighments` — insert-only
id · entry_id (FK → vehicle_entries) · kind · weight · unit · source · indicator_frame_ref · raw_frame · stable (bool) · manual_reason · supersedes_id (self-FK) · captured_by_id (FK → users) · captured_at

### `quality_results`
id · entry_id (FK → vehicle_entries) · result · source · inspected_by_name · inspected_by_id (FK → users) · inspected_at · recorded_at · remarks · is_current (bool). Has `lines` → `quality_result_lines`.

### `quality_result_lines`
id · quality_result_id (FK → quality_results) · challan_line_id (FK → pass_challan_lines) · accepted_qty · rejected_qty · remarks

### `goods_receipts`
id · entry_id (FK → vehicle_entries, unique — one GRN per entry) · status · created_by_id / created_at · approved_by_id / approved_at · erp_status (indexed) · erp_grn_number · erp_attempts · erp_last_error · erp_last_attempt_at · idempotency_key (unique) · return_pass_number (unique where set). Has `lines` → `goods_receipt_lines`.

### `goods_receipt_lines`
id · goods_receipt_id (FK → goods_receipts) · challan_line_id (FK → pass_challan_lines, nullable) · material · uom · po_qty · challan_qty · received_qty · accepted_qty · rejected_qty · qty_edited (bool) · remarks

### `pass_audit_log` — insert-only
id · entry_id (FK → vehicle_entries) · action · field · old_value · new_value · is_manual_override (bool) · actor_user_id (FK → users) · actor_service · created_at

### `integration_events` — outbox, insert-only
id · event_name · version · entry_id (FK → vehicle_entries) · payload (text) · created_at · delivered_at. (Delivery to a message bus is out of scope — this is just the outbox table.)

### `users`
id · username (unique, indexed) · password_hash · full_name · role · is_active (bool, default true) · created_at

### `projects` — master list of projects/sites (added 1 Dec 2026)
id · name (unique, indexed) · status (`active`/`inactive`, default `active`) · created_at

### `weighbridge_machines` — setup/master data for a physical weighbridge machine, scoped to a project (added 1 Dec 2026)
id · project_id (FK → projects.id) · project_name (denormalized snapshot of `projects.name`, kept in sync by the projects/weighbridge-machines routers on rename) · machine_id · machine_name · machine_key (globally unique — the device credential) · status (`active`/`inactive`, default `active`) · location (nullable) · created_at · updated_at. Unique constraint on (project_id, machine_id).

`GET /api/weighbridge-machines` is open to any authenticated user (filterable by `project_id`); setup (`POST`/`PATCH`/`DELETE`) is admin-only. See `scripts/seed_weighbridge_machines.py` for sample data.

### Entity relationships (simplified)
```
users ──< vehicle_entries (created_by, weighed_by)
projects ──< weighbridge_machines
projects ──< vehicle_entries (project_id, snapshot project_name)
vehicle_entries ──< vehicle_entry_photos
vehicle_entries ──< pass_challan_lines ──< quality_result_lines, goods_receipt_lines
vehicle_entries ──< pass_weighments (insert-only, self-referencing supersedes_id)
vehicle_entries ──< quality_results ──< quality_result_lines
vehicle_entries ──1 goods_receipts ──< goods_receipt_lines
vehicle_entries ──< pass_audit_log (insert-only)
vehicle_entries ──< integration_events (insert-only outbox)
```

## Run the Android app on Windows

These steps use the connected Android phone and USB port forwarding. Keep the backend on port `8000` and Metro on port `8082`.

### Prerequisites

- Install Android Studio with the Android SDK and Platform Tools, and install JDK 17.
- Install Node.js `22.11` or newer (the mobile package's minimum).
- For first-time backend setup, install Python and PostgreSQL; pgAdmin is the recommended GUI for managing the local database.
- On a physical phone, enable **Developer options** and **USB debugging**, connect by USB, unlock the phone, and accept the USB debugging prompt.

### 1. Configure and start the backend

Open PowerShell in `Backend/`. On first setup, create the Python environment, install dependencies, and create `.env`:

```powershell
Set-Location 'C:\Users\Kishan Kulkarni\Desktop\GetPass\Backend'
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

In `.env`, set a random `SECRET_KEY` (at least 32 characters). Generate one with:

```powershell
.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

Also configure `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USER` / `DB_PASSWORD` for your PostgreSQL database. If the database has no users yet, set a private `DEFAULT_ADMIN_PASSWORD` (at least 8 characters; do not use the old placeholder). Do not commit `.env`.
Ensure PostgreSQL is running and the database named in `DB_NAME` exists (create it with pgAdmin or `createdb`); the backend creates tables but does not create the database itself.

For later runs, start the server in this PowerShell window using the virtual environment:

```powershell
Set-Location 'C:\Users\Kishan Kulkarni\Desktop\GetPass\Backend'
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Using the environment's Python directly avoids needing to activate a PowerShell script.

Leave this window open. Check the API from another PowerShell window:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

It should return `status : ok`.

### 2. Connect the phone and forward the ports

In a second PowerShell window:

```powershell
adb devices -l
adb reverse tcp:8082 tcp:8082
adb reverse tcp:8000 tcp:8000
adb reverse --list
```

The device status should be `device`, not `unauthorized`. The reverse list should include `8082` and `8000`. If the phone asks to authorize this computer, accept the prompt and run the commands again.

### 3. Start Metro

In a third PowerShell window:

```powershell
Set-Location 'C:\Users\Kishan Kulkarni\Desktop\GetPass\GetPassMobile'
npm ci
npm start -- --port 8082
```

Run `npm ci` on first setup (or after dependencies change). Leave Metro running. If Metro is already running on port `8082`, reuse it instead of starting another copy.

### 4. Build, install, and open the app

In a fourth PowerShell window:

```powershell
Set-Location 'C:\Users\Kishan Kulkarni\Desktop\GetPass\GetPassMobile'
npm run android -- --no-packager --port 8082
```

This builds the Android app, installs it on the connected device, and opens it. The `--no-packager` option uses the Metro server from Step 3 and avoids the prompt to choose a different port.

To confirm the app is open:

```powershell
adb shell dumpsys activity activities | Select-String 'ResumedActivity'
```

The result should contain `com.getpassmobile/.MainActivity`. Saved JavaScript changes refresh through Metro; use the Android Dev Menu's **Reload** option to reload manually.

Confirm the app process and API are available with:

```powershell
adb shell pidof com.getpassmobile
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

The API health response should report `status : ok`. Keep both the backend and Metro windows open while using the app.

### Emulator or Wi-Fi-only phone

- **Android emulator:** start an emulator in Android Studio. USB `adb reverse` commands are not needed; the Android API host is derived from the Metro URL, with `10.0.2.2` used for the emulator.
- **Phone over Wi-Fi:** keep the backend bound to `0.0.0.0`, connect the phone and computer to the same network, and set the mobile app's **More → Settings → API server address** to `http://<computer-LAN-IP>:8000`. Find the computer address with `ipconfig` and allow the backend/Metro through Windows Firewall if prompted.
- If you choose a Metro port other than `8082`, use that same port for `npm start`, `adb reverse`, and `npm run android`.

### Setup completed in this workspace (25 Nov 2026)

- Merged all 35 settings from `Backend/.env.example` into the local `Backend/.env`, preserving its existing values. The `.env` file is Git-ignored; secret values are intentionally not recorded here.
- Created `Backend/.venv` and installed the packages from `Backend/requirements.txt`.
- Built and installed the Android app on the connected phone. At verification time, Metro was available on port `8082`, the backend health endpoint on port `8000` returned `status : ok`, and the app was open.
- Updated this guide with the repeatable setup, launch, and verification commands. No application source files were changed for this setup.

### Weighbridge machine / project setup added (1 Dec 2026)

- New `projects` and `weighbridge_machines` tables, `/api/projects` and `/api/weighbridge-machines` routers (see schema and backend sections above). Migrated the live local database in place (added the tables/columns/FK constraints, backfilled `project_id` on `vehicle_entries`, which had never actually been added to the real DB by an earlier `create_all`-only change).
- Gate-in (`POST /api/entries`) now requires `project_id` + `machine_key`, validated against an active `WeighbridgeMachine`; `project_name` is no longer accepted as input.
- Mobile: machine setup/assignment screens, a project-name picker (`ProjectSelect`), and automatic `project_id`/`machine_key` attachment to gate-in from a locally-stored device assignment.
- Seed data: `Backend/scripts/seed_weighbridge_machines.py` (idempotent) creates 2 sample projects and 4 sample machines (one inactive, for testing the rejection path).
- Found and cleared stale local dev state along the way: multiple leftover `uvicorn` processes bound to ports 8000/8001/8008 from earlier sessions (killed, restarted one clean instance on 8000), and a stale VS Code Java/Gradle language-server cache referencing a deleted `Frontend/mobile/android` path (cache entry removed; the actual fix needed killing the stuck `jdt.ls`/Gradle-server processes, since a plain "Reload Window" didn't restart them).
- Not yet done: web app gate-in update (see gaps above), a project-creation UI, and live device/emulator verification.

### Mobile UX audit + fixes (1 Dec 2026)

A read-only UX audit of every `GetPassMobile/src/screens/*` screen was done (thinking as a field user: bright outdoor glare, gloved/wet hands, a truck queue at the gate, patchy network, Hindi/Marathi speakers, low-end Android). Overall: more consistent than most first builds, but not fully field-ready. Fixed:

- **Real bug — gate-out was permanently blocked for "general" (non-weighed) passes.** `gate/EntryListScreen.tsx` required both weights before "Let out" was enabled for every pass, but general passes (visitors/service vehicles) are never weighed by design. Now the weight requirement only applies to `inward` passes.
- **Offline/unreachable-backend messaging** was only handled well on Login/ForgotPassword; every other screen showed a generic "could not load" message instead of "check your Wi-Fi." Moved the check into the shared `utils/apiError.ts` helper so every screen benefits; Login/ForgotPassword now use the shared helper instead of duplicating their own.
- **Touch targets under 44px** raised to 44px on `EntryListScreen` (open button), `MoreScreen` (close button), `stores/GrnDetailScreen` (quantity inputs), `stores/GrnListScreen` (action buttons), `gate/EntryDetailScreen` (action buttons).
- **Status badge legibility in sunlight** — badge text bumped 9px→11px bold, and the `warn`/`crit` tone text colors darkened for contrast, across `EntryListScreen`, `DashboardScreen`, `QualityQueueScreen`, `GrnListScreen`, `EntryDetailScreen`.
- **Stale weighbridge-machine assignment** was only caught at gate-in submit time, after the guard filled in the whole form. `gate/NewEntryScreen.tsx` now re-checks the assignment on screen focus (`useFocusEffect`) and shows the same banner proactively, before the form is touched.

None of this was exercised on a real device/emulator (no emulator available in this environment) — verified via `tsc`/`eslint` only. See the testers' checklist noted below under known gaps.

**Flagged, not yet done:**
- `stores/GrnDetailScreen.tsx` has the identical badge-contrast issue (9px, same low-contrast tones) but wasn't in the original fix list — same treatment should be applied there too.
- The badge tone-color objects (`TONE_COLORS`/`STATUS_TONE_COLORS`/etc.) are duplicated across at least 6 screens with inconsistent key sets and one inconsistent "neutral" hex (`EntryDetailScreen`'s literal `#eef1f5` vs. the shared theme constant `#e9edf4` used elsewhere). Deliberately not consolidated in this pass to avoid silently changing colors — worth a real design-token pass with Savi if wanted.
- Other audit findings not yet actioned (medium/low impact): i18n leaks for dynamically-built strings (e.g. "3 photo(s) uploaded") falling through to plain English for Hindi/Marathi users with no warning; "Weighbridge Machines" shown in the More menu to every role regardless of relevance; list-card urgency not visually reinforced the way `DashboardScreen`'s red-tinted alert cards already do; no single documented rule for modal style (full-screen vs. centered) or date-entry pattern (typed vs. native picker); `QualityResultScreen`/`WeighCaptureScreen` use a dark header unlike the rest of the app (worth confirming with Savi it's intentional).

### Build a debug APK without launching the app

```powershell
Set-Location 'C:\Users\Kishan Kulkarni\Desktop\GetPass\GetPassMobile'
.\android\gradlew.bat assembleDebug
```

The APK is written to `android\app\build\outputs\apk\debug\app-debug.apk`. Install and open it with:

```powershell
adb install -r .\android\app\build\outputs\apk\debug\app-debug.apk
adb shell am start -n com.getpassmobile/.MainActivity
```

To stop development servers, press **Ctrl+C** in the backend and Metro windows.

**Known gaps / open items:**
- Mobile's Weighbridge screen is a simpler placeholder vs. the web Weighbridge tab — no Supplier field, no On-site/All-entries tabs, and no pagination/load-more yet. Flagged for Shikamaru to spec if parity with web is wanted (not a bug fix, a feature gap).
- No dark mode on the web app yet (tracked as a feature request, not a defect).
- Live device/emulator QA (Coco/Sakura) still catching up to the pace of new screens shipped.
- **Web app (`Frontend/`) gate-in is broken for creating entries** until it's updated to send `project_id` + `machine_key` instead of free-text `project_name` (see the backend section above). No teammate is currently scoped to GetPass's web frontend, so this hasn't been picked up yet.
- No mobile (or web) screen to *create* a new project — `POST /api/projects` is admin-only and not surfaced anywhere yet; only assigning a machine to an existing project is supported.
- The weighbridge-machine/project work above (backend + mobile) has not been exercised on a real device/emulator or against a live backend end-to-end — only `tsc`/`eslint`/translation-parity checks and manual backend DB/API checks so far.
- The UX audit fixes above also need a real-device pass (Coco/Sakura): general vs. inward pass gate-out behavior, airplane-mode error messaging on 2-3 screens, touch-target feel with gloves, badge legibility in bright/sunlit conditions, and the proactive stale-machine-assignment banner on `NewEntryScreen`.

---

## Recent commit history (most recent first)

```
cd83e7c feat: Enhance Entry and Quality screens with gate-out functionality and improved UI
01247f4 feat: add BrandHeader and TabBarIcon components; implement formatPlate utility function
3593ac9 Add new app icons for various resolutions
347c32f feat: Implement bottom tab navigation and refactor screens
8c30586 feat: enhance navigation and add SettingsScreen for API configuration
13956f0 feat: add QualityResultScreen for capturing quality results
fa824aa feat: implement authentication flow with login, logout, and role-based access control
bbea092 feat: add API host configuration and AsyncStorage integration
914fdf9 feat: initialize GetPassMobile project with package.json and TypeScript configuration
```

Earlier web-app history includes: Hindi/Marathi i18n for Entry Log and New Entry, guard language switcher, guard role restrictions on weight/photo endpoints, Weighbridge tab + camera capture + weight/photo APIs, breadcrumb navigation.

Working tree is currently clean; branch `master` is up to date with `origin/master`.
