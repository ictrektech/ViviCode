# Desktop control engines

Only ViviCode desktop offers Settings → MiniSkydive / Freefall. One encrypted profile
stores engine choice alongside model IDs. Older profiles default to MiniSkydive.
Each launch requires confirmation and a new isolated worker after engine changes.
Only MiniSkydive accepts external sessions. Freefall drives the host desktop, using
its own planner, safety gate and executor. Unsupported confirmations are refused.
Both resolve direct and scheduler models in the main process. Locale changes refresh
open controls and subsequent tasks. Test native builds with synthetic images and
a local streaming model, verify denial of unauthenticated console access, dry-run
isolation and shutdown, and check that the desktop setting opens in the packaged app.

### Desktop settings navigation

SettingsPage owns the requested pane and preserves the last regular section.
Only the visible destination carries aria-current. VOS hosts belongs to General.
A late desktop response must not cover another section. Leaving the page or
selecting a search result cancels the pending pane. No public API changes.

    Appearance → MiniSkydive / Freefall → Freefall → Back → Appearance
    Freefall → Appearance → General → VOS hosts → General

Check the unique active button and native view teardown in both languages.

The Mail dock publishes its open state when attached and clears it when detached.
While attached Mail alone is pressed in primary navigation. Back restores the
underlying workspace. A different destination dismisses the dock.

### Reimbursement skill

Preview and export bind the same XLSX and optional layout to the review value.
The bundled ictrek template is the default. After a verified package, ask for a
missing recipient once. Store the first answer per account, override per draft,
and replace only on explicit instruction. Sending still requires confirmation.
