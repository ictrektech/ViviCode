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
