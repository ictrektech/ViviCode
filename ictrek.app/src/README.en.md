# zcode __APP_VERSION__

Open zcode from the VOS App Drawer. It uses the active VOS account.
From **Model connections**, choose **Choose a V-Scheduler model** to open the
workspace model picker, or **Add a third-party provider** to open the provider
settings and select a preset or enter a custom endpoint and model. V-Scheduler
only lists models available to your VOS account. Open **VOS Guide and API**
from the same menu to read this guide inside zcode.

Choose **Follow VOS** or a fixed language in **Settings → General → Language**.
Projects use the VOS storage selected when the app was installed. The project
menu lets you remove project data. Review the selected scope before confirming.

Imported Ollama models use the thinking controls declared by V-Scheduler. Models with a switch offer only On and Off. Models without a thinking control have no selectable depth. Chat Completions uses reasoning_effort and Responses uses reasoning.effort.

## Plugins and VOS apps

Open **Plugin Marketplace** from the workspace sidebar. PDF, Word, spreadsheets,
and presentations use the bundled document plugins. Excalidraw and the Craft
editors install through the marketplace and run inside zcode. PhotoCraft's
marketplace editor and the separate VOS PhotoCraft storage integration have
independent configuration.

Jupyter requires a reachable Jupyter Server and a Python kernel to run cells.
Typst Workbench needs the Typst executable in its runtime. The published KiCad
plugin targets macOS KiCad 10. Zotero expects a local Zotero application.
GitHub and GitLab skills require their respective CLI and service authorization.
Publishing through the ZCode Sites plugin uses the ZCode Sites service.

Type `@` in the conversation input and choose a name under **HybRAG knowledge
bases**. Type a question after the reference and send. zcode searches the selected
bases under your VOS account before sending the question to the conversation
model. Use the cited document titles to check the answer. If the lookup fails,
the question stays in the draft. Check that HybRAG is available and that your
account can read the selected bases, then try again. **VOS apps** in the same
menu inserts a skill reference for V-Office, AI Album, Image Studio, PhotoCraft,
V-Voice, or Gitea/GARM. Enter what you want the app to do after the reference.

From a conversation, ask zcode to list My Documents in V-Office, search a named
HybRAG knowledge base, list Image Studio models, browse AI Album, or list
PhotoCraft storage volumes. These integrations use the current VOS account and
require the corresponding app to be installed and available to that account.
For MCP tools, open **Settings → MCP Servers**, then choose **User** in the scope
menu to find **vos-mcphub**. The entry connects
to the MCPHub installed on this VOS and uses the tools your account can access.

Choose **Manage Bots** to pair Feishu, Lark, Telegram or Weixin and select the
workspaces a bot may use. For bots using V-Scheduler, reopen zcode from VOS if
the account session expires or the app restarts.

## Expense reimbursement

In a project conversation, ask ZCode to prepare an expense report and add
invoices and supporting documents. Review expense subjects, page counts
and advances before generating the company Excel workbook. ZCode uses the
conversation model by default, with optional local OCR through V-Lens if
your account has access. You can upload a copy to V-Office for online editing.
For commands and the full workflow, open **Model connections → VOS Guide
and API → Reimbursement and V-Lens**.

Review the policy notices for expense subjects and limits before confirming. Lodging, travel meals, overtime transportation and overtime meals use the confirmed number of person-days or meals. Split bills for the same period can be checked together. The workflow flags amounts requiring review and preserves the actual amounts. V-Office can preview workbook totals, settlement and subject summaries. Spare worksheet tabs are hidden.

Keep the current report ID throughout the conversation. After sending “All files sent,” check the preview and send “Confirm export” as a separate message. Review again after changing the amount, subject or source files. The same 20-digit electronic invoice is accepted only once across registered projects, including when its image or PDF changes. Ask the assistant to list the current account’s reimbursement ledger. To include an older project, open it and run reimbursement `status` once. If a WeChat file exceeds 10 MiB, open the app with the original VOS account and download it from the conversation or project files.


## API

The VOS entry point is `/app/com.ictrek.zcode/`. The browser obtains an
application access token with the VOS iframe OAuth2 bridge and submits JSON to
`POST /_vos/session` relative to that entry. The body takes `access_token`
(required nonempty string) and `expires_in` (optional seconds, clamped to
1–900, default 900). Success returns `same` (whether the browser kept the same
session) and `expires_in`, and sets an HttpOnly session cookie. Requests
require a same-origin Origin. HTTP 400 indicates an invalid request, 401 failed
authentication, 403 an invalid Origin or content type, 413 a request larger
than 16 KiB, and 503 a temporarily unavailable VOS or application runtime.
Errors return `{"error":"error_identifier"}`. Reopen the app from VOS to
restore authentication.

`GET /api/server-info` and `WebSocket /ws` are used by the ZCode Web client,
relative to the app entry. Both require the session cookie. WebSocket also
requires a same-origin Origin. `GET /_vos/health` returns `{"status":"ok"}`
without authentication. The V-Scheduler model proxy and V-Office skill use an
internal account runtime credential. The gateway applies the active VOS
account's permissions. Third-party providers use the existing ZCode settings.


`DELETE /_vos/session` at the same base ends the current browser session, closes its WebSockets and clears the cookie. Send a same-origin `Origin` and the cookie when present. The endpoint takes no body. It returns HTTP 204 even when the session has already expired, or HTTP 403 with `{"error":"invalid_origin_or_content_type"}` for a foreign or missing Origin. Changing accounts or signing out in VOS triggers this operation. Projects, provider configuration and bot data belong to the VOS account that created them.

## VOS operations console

From **Model connections → VOS operations**, a VOS system administrator chooses **Authorize diagnostics**. Review app status, logs, port ownership, compute-node diagnostics and deployment issues. Preview a repair, review the target and confirm within 60 seconds. Select **End diagnostics** or close the panel to revoke access.

The browser API is relative to `/app/com.ictrek.zcode/_vos/ops`. Requests require the zcode VOS session cookie and `X-VH-Ops: 1`. After authorization send `X-VH-Ops-Grant` with each request. POST requires a matching Origin and `Content-Type: application/json`.

| Method and path | Input and output |
|---|---|
| POST /authorize | Body `{}`. Returns opaque string `grant` and `expiresIn: 900` seconds. Replaces the previous grant for the same session. |
| POST /close | Body `{}`. Revokes the grant and its pending preview. Returns `closed: true`. |
| GET /inventory | No parameters. Returns arrays `apps`, `containers`, `publishedPorts`, `unusedImages` and `unreferencedTaggedImages`. Arrays can be empty. |
| GET /status | Required query `id` is the app ID, at most 128 characters, starting with a letter or number and optionally containing dots, underscores and hyphens thereafter. Returns `appId`, `version`, `state`, `lastError` and `workflow`. |
| GET /logs | Required query `id` is the full 64-character lowercase hexadecimal container ID. Optional `since` and `until` (RFC 3339 timestamps or relative spans such as `30m`), `after` (an RFC 3339 cursor: pass the previous response's `next` to receive only later records when polling; mutually exclusive with `since`), `pattern` (a case-insensitive regular expression of at most 200 characters) and `context` (0–50 records returned around each match). The time window and cursor are passed to Docker as `since`/`until` unix epoch seconds with one second of slack (this deployment's daemon rejects RFC 3339 there); `pattern` and `context` are filtered by the gateway per record. A record starts with a timestamp, and multi-line output such as stack traces folds into one record. Returns `id`, the reassembled `text`, plus `scanned`, `returned`, `first`, `last`, `next` (the cursor for the next poll; it stays put when no later record exists) and boolean `truncated`; beyond 300 records the earliest batch is returned with `truncated` set. With any filter or cursor the Docker-side scan window widens from 150 to 1000 lines. |
| GET /app-logs | Required query `appId` is the application ID; other parameters follow /logs. Returns one timeline merging every container in that application's compose stack, interleaved by timestamp, with each record prefixed by its container name. Returns `appId`, `containers` (container names), the merged `text`, plus `scanned`, `returned`, `first`, `last`, `next` and boolean `truncated` with the /logs semantics. An application outside the inventory or a stack without visible containers returns 404. |
| GET /diagnose | Required query `id` is the full container ID. Returns `id`, `name`, `image`, `stack`, `state` and `logs`. `state` carries `status`, `running`, `restarting`, `oomKilled`, `exitCode`, `error`, `startedAt`, `finishedAt`, `restartCount` and `health` (`status`, `failingStreak` and at most three `recent` entries with `start`, `end`, `exitCode`, `output`); `health` is null when the container has no health check. `logs` carries `scanned`, `first`, `last` and collapsed `errors` (each with `count`, `first`, `last`, `sample`, at most 40 entries). An invisible container returns 404; missing Docker metadata returns 409 `target-changed`. |
| POST /preview | Required strings `action` and `id`. Actions are `restart` (app ID), `remove-container` (full container ID) , `stop-container` (full container ID), and `remove-image` (`sha256:` followed by 64 lowercase hex characters). Returns opaque `confirmation`, `expiresIn: 60` seconds, `action`, `targetId` and the matching inventory record as `target`. A new preview replaces the previous one. |
| POST /execute | Required strings `confirmation` and `targetId`. After checking the preview, send its confirmation and the complete target ID. Returns `action`, `id` and `taskId` (the VOS restart task ID, or null for cleanup). Check application status for restart progress. Confirmation is single-use. Check status and preview again after a failed attempt. |

Node and deployment diagnostics use `GET /nodes`, `/nodes/apps`, `/nodes/diagnose`, `/backends`, `/backend-diagnose`, `/backend-logs`, `/deployments`, and `/issues`. In `/preview`, node, backend and deployment operations use their corresponding inventory IDs. Actions also include `node-rescan`, `node-drain`, `node-undrain`, `node-revoke`, `backend-start`, `backend-stop`, `deployment-start`, and `deployment-stop`. The browser verifies the VOS administrator role on each call and checks the target again on execution. HTTP 401 indicates sign-in is required, 403 indicates the role or grant does not permit the request, and 409 indicates a stale target or confirmation.


### HybRAG composer API

Both endpoints are under `/app/com.ictrek.zcode/_vos/hybrag/`. Send the
same-origin VOS session cookie and `X-ZCode-VOS: 1`. `GET knowledge-bases`
takes no parameters and returns JSON `{"data":[{"id":"…","name":"…"}]}` for the
current account. The list may be empty. `POST search` also requires the same-origin
`Origin` header and `Content-Type: application/json`. Send
`{"ids":["<knowledge-base-id>"],"query":"<question>"}`. Supply one to five IDs
from the list. IDs allow 1–128 ASCII letters, digits, underscores or hyphens.
Duplicate IDs count toward the request limit and are searched once. The
trimmed query must contain 1–4,000 UTF-16 code units. The body limit is 16 KiB.
The JSON response is `{"data":[{"title":"…","content":"…"}]}` with up to six
matches. A title may be empty. Titles and excerpts are capped at 200 and 1,000
UTF-16 code units. No matches returns an empty array. Retrieval is read-only.
The VOS app shortcuts use their existing skill APIs.

On error, JSON contains a string `error`. HTTP 400 `invalid_hybrag_query`
covers invalid search input or an oversized body. HTTP 401
`vos_session_required` or `hybrag_identity_unavailable` means reopen zcode
from VOS. HTTP 403 `invalid_origin_or_content_type` means check request
headers. HTTP 405 `method_not_allowed` means check the method.
`hybrag_request_failed` may return 401, 403, 404 or 429 from HybRAG. Check sign-in,
access or service availability, or retry later for 429. HTTP 502
`hybrag_request_failed` or `hybrag_unavailable` indicates an unexpected response
or unavailable upstream. The gateway allows up to 30 seconds for the
knowledge-base list and 60 seconds for a search, plus up to 25 seconds to
exchange the VOS identity. The composer waits up to 90 seconds for a search.
Responses include `Cache-Control: no-store`.

## Offline startup and storage

Offline startup requires cached images for the selected platform and the original writable storage. The app recreates its temporary runtime directory. Keep the hidden .vos-volume-id file with the data. If the log shows VOS storage not ready, restore the original mount and marker before enabling the app again. Online features still require connectivity. APIs, ports and authentication are unchanged. If the first start left only an empty .vos-volume-id in the data directory and no separate verification file, the app recovers on the next start. If other data accompanies an empty marker or the files disagree, check the original volume and keep both files intact.

## Mail

Sign in to VOS and click Mail in the left sidebar. Add your full address to read, search, compose and manage accounts. An ictrek.com address selects Alibaba enterprise IMAP at imap.qiye.aliyun.com:993 and SMTP at smtp.qiye.aliyun.com:465 over TLS. Check client access and your app password if sign-in fails. Enter credentials only in Mail. The window follows the host language in Chinese and English. Return to chat and ask “Find today’s quotes and draft a reply without sending.” Open Mail when prompted and review the revisions, recipients and body before approval. Each VOS user has isolated mail storage. Desktop accounts are not copied to VOS.

Mail uses CitrusMail. Sign in again after switching clients. Local accounts and drafts from the old client are not migrated. Configure the provider’s CalDAV and CardDAV addresses in account settings to manage events and contacts from chat. These features require provider support.

On an enabled scheduled task, choose Add to mail calendar and confirm the mailbox, calendar and time. Only the title and next run are imported as a 30-minute event. Repeating the import into the same calendar updates that event. Editing or disabling a task does not automatically update or delete calendar entries.

### Mail interface

These internal operations require the signed-in user's VOS session. GET /app/com.ictrek.zcode/_vos/mail/status returns phase. POST /app/com.ictrek.zcode/_vos/mail/vivi-review accepts same-origin JSON up to 32 KiB with name and args. calendar:accounts returns addresses, calendar:targets takes [address] and returns calendars. calendar:import takes [address,{calendarId,id,title,start,end},timezone] with a stable task ID, local date-times and an IANA time zone. It returns the saved event. Use the openmail skill in chat. Its private capability accepts action and optional args (23 MiB maximum). help lists actions. Select and confirm the sending account in Mail. Approvals expire after 180 seconds. Check the request on 400, sign in again on 401, check origin on 403, reduce size on 413. Check Sent before retrying an uncertain delivery.

POST /openmail · application/json · {"action":"calendars:list","args":[{"accountId":"me@example.com"}]} · books:list · contacts:list/search/create/update/delete · events:list/create/update/delete

VOS Mail embeds the login icon and caches fingerprinted scripts and styles in the browser. This cache excludes accounts, messages and attachments. API and sign-in behavior are unchanged.
